import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ACCESS_SECONDS, decrypt, env, hmac, one, pool, randomDigits, randomToken, safeEqual, sha256, signAccess, totpCode, tx, verifyPassword, verifyTotp, type Audience, type Db } from '@navuka/config';
import { ApiError, badRequest, conflict } from '../lib/errors.ts';
import { route } from '../lib/route.ts';
import { sendMessage } from '../domain/notify.ts';

const OTP_MINUTES = 5;
const OTP_ATTEMPTS = 5;
const REFRESH_DAYS: Record<Audience, number> = { passenger: 60, driver: 60, admin: 1 };
const phone = z.string().transform((v) => v.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Use the international format, such as +91 98765 43210.'));

async function issueTokens(db: Db, userId: string, audience: Audience, family: string = randomUUID()) {
  const refresh = randomToken();
  await db.query(`INSERT INTO refresh_tokens (family_id, user_id, audience, token_hash, expires_at)
    VALUES ($1,$2,$3,$4, now() + make_interval(days => $5))`, [family, userId, audience, sha256(refresh), REFRESH_DAYS[audience]]);
  return { access_token: await signAccess({ userId, audience, family }), refresh_token: refresh, expires_in: ACCESS_SECONDS };
}

route({
  method: 'post', path: '/auth/otp/request', tag: 'Authentication', auth: null, status: 201,
  summary: 'Send a sign-in code by SMS or email',
  description: 'In demo mode no message is sent and the response carries `demo_code`.',
  body: z.object({ phone: phone.optional(), email: z.email().toLowerCase().optional() }).refine((b) => Boolean(b.phone) !== Boolean(b.email), 'Give a phone number or an email address.'),
}, async ({ body }) => {
  const destination = (body.phone ?? body.email)!;
  if (body.phone) {
    const country = await one(pool, 'SELECT 1 AS ok FROM countries WHERE is_active AND $1 ~ phone_pattern', [body.phone]);
    if (!country) throw badRequest('PHONE_NOT_SUPPORTED', 'We do not support this phone number yet.');
  }
  const recent = (await one(pool, "SELECT count(*) AS n, max(created_at) > now() - interval '30 seconds' AS hot FROM otp_challenges WHERE destination = $1 AND created_at > now() - interval '1 hour'", [destination]))!;
  if (!env.DEMO_MODE && (recent.hot || recent.n >= 5)) throw new ApiError(429, 'OTP_TOO_MANY', 'Too many codes requested. Wait a little and try again.');

  const code = randomDigits(6);
  const id = randomUUID();
  await sendMessage(pool, body.phone ? 'sms' : 'email', destination, env.DEMO_MODE ? `Navuka code: ${code}` : 'Navuka sign-in code');
  await pool.query(`INSERT INTO otp_challenges (id, destination, code_hash, expires_at) VALUES ($1,$2,$3, now() + make_interval(mins => $4))`, [id, destination, hmac(env.OTP_SECRET, `${id}:${code}`), OTP_MINUTES]);
  return { challenge_id: id, expires_in: OTP_MINUTES * 60, ...(env.DEMO_MODE ? { demo_code: code } : {}) };
});

route({
  method: 'post', path: '/auth/otp/verify', tag: 'Authentication', auth: null,
  summary: 'Exchange a code for tokens, creating the account on first use',
  body: z.object({ challenge_id: z.uuid(), code: z.string().regex(/^\d{6}$/), audience: z.enum(['passenger', 'driver']) }),
}, async ({ body }) => {
  const wrong = badRequest('OTP_INVALID', 'That code is wrong or has expired.');
  // Counted in its own statement, so parallel guesses cannot share an attempt.
  const c = await one(pool, `UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1 AND consumed_at IS NULL AND expires_at > now() AND attempts < $2 RETURNING *`, [body.challenge_id, OTP_ATTEMPTS]);
  if (!c || !safeEqual(c.code_hash, hmac(env.OTP_SECRET, `${c.id}:${body.code}`))) throw wrong;

  return tx('auth', async (db) => {
    if (!(await one(db, 'UPDATE otp_challenges SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL RETURNING id', [c.id]))) throw wrong;
    const isPhone = c.destination.startsWith('+');
    const column = isPhone ? 'phone' : 'email';
    let user = await one(db, `SELECT * FROM users WHERE ${column} = $1`, [c.destination]);
    const isNew = !user;
    if (!user) {
      const country = isPhone ? (await one(db, 'SELECT code FROM countries WHERE is_active AND $1 ~ phone_pattern LIMIT 1', [c.destination]))!.code : 'IN';
      user = (await one(db, `INSERT INTO users (${column}, country_code, is_demo) VALUES ($1,$2,$3) RETURNING *`, [c.destination, country, env.DEMO_MODE]))!;
      await db.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [user.id]);
    }
    if (user.status === 'suspended') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Contact support.');
    if (body.audience === 'passenger') await db.query('INSERT INTO passengers (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);
    return { is_new: isNew, user_id: user.id, ...(await issueTokens(db, user.id, body.audience)) };
  });
});

route({
  method: 'post', path: '/auth/refresh', tag: 'Authentication', auth: null,
  summary: 'Rotate a refresh token', description: 'Each refresh token works once. Using an old one again signs out that device.',
  body: z.object({ refresh_token: z.string().min(20).max(200) }),
}, async ({ body }) => {
  const invalid = new ApiError(401, 'SESSION_ENDED', 'Sign in again to continue.');
  const result = await tx('auth', async (db) => {
    const t = await one(db, `SELECT t.*, t.expires_at < now() AS expired, u.status FROM refresh_tokens t JOIN users u ON u.id = t.user_id WHERE token_hash = $1 FOR UPDATE OF t`, [sha256(body.refresh_token)]);
    if (!t || t.revoked_at || t.expired || t.status !== 'active') return null;
    if (t.rotated_at) {
      await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [t.family_id]);
      return null;
    }
    await db.query('UPDATE refresh_tokens SET rotated_at = now() WHERE id = $1', [t.id]);
    return issueTokens(db, t.user_id, t.audience, t.family_id);
  });
  if (!result) throw invalid;
  return result;
});

route({ method: 'post', path: '/auth/logout', tag: 'Authentication', auth: 'any', summary: 'Sign out this device' }, async ({ user }) => {
  await pool.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [user.family]);
  if (user.audience === 'driver') await pool.query('UPDATE drivers SET is_online = false WHERE user_id = $1', [user.id]);
});

// ---------- Administrators: password, then a time-based code ----------
const adminLogin = z.object({ email: z.email().toLowerCase(), password: z.string().min(1).max(200), code: z.string().regex(/^\d{6}$/).optional() });
const DUMMY = `${'00'.repeat(16)}:${'00'.repeat(64)}`;

route({
  method: 'post', path: '/auth/admin/login', tag: 'Authentication', auth: null, summary: 'Administrator sign-in with password and authenticator code',
  description: 'Without `code`, a correct password returns `mfa_required`. Five failures lock the account for 15 minutes. In demo mode the response carries `demo_code`.',
  body: adminLogin,
}, async ({ body, req }) => {
  const wrong = new ApiError(401, 'LOGIN_FAILED', 'The email, password or code is not right.');
  const a = await one(pool, 'SELECT a.*, u.status, a.locked_until > now() AS locked FROM admins a JOIN users u ON u.id = a.user_id WHERE u.email = $1', [body.email]);
  const passwordOk = await verifyPassword(body.password, a?.password_hash ?? DUMMY);
  if (a?.locked) throw new ApiError(429, 'ACCOUNT_LOCKED', 'Too many failed attempts. Try again in 15 minutes.');
  const fail = async () => {
    if (a) await pool.query(`UPDATE admins SET failed_logins = CASE WHEN failed_logins >= 4 THEN 0 ELSE failed_logins + 1 END,
      locked_until = CASE WHEN failed_logins >= 4 THEN now() + interval '15 minutes' END WHERE user_id = $1`, [a.user_id]);
    return wrong;
  };
  if (!a || a.status !== 'active' || !passwordOk) throw await fail();
  const secret = decrypt(a.totp_secret);
  if (!body.code) return { mfa_required: true, ...(env.DEMO_MODE ? { demo_code: totpCode(secret) } : {}) };
  const step = verifyTotp(secret, body.code);
  if (step === null) throw await fail();
  return tx('auth', async (db) => {
    // Demo accounts are shared and their code is shown, so the same code may be used again there.
    const fresh = await one(db, 'UPDATE admins SET last_totp_step = $2, failed_logins = 0, locked_until = NULL WHERE user_id = $1 AND (last_totp_step < $2 OR $3) RETURNING user_id', [a.user_id, step, env.DEMO_MODE]);
    if (!fresh) throw conflict('CODE_ALREADY_USED', 'Wait for the next code from your authenticator app.');
    await db.query("INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, ip) VALUES ($1,'admin.login','admin',$2,$3)", [a.user_id, a.user_id, req.ip ?? null]);
    return { mfa_required: false, ...(await issueTokens(db, a.user_id, 'admin')) };
  });
});
