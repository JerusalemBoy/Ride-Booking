import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { env } from './env.ts';

export const sha256 = (v: string): string => createHash('sha256').update(v).digest('hex');
export const hmac = (secret: string, v: string | Buffer): string => createHmac('sha256', secret).update(v).digest('hex');
export const randomToken = (): string => randomBytes(32).toString('base64url');
export const randomDigits = (n: number): string => String(randomInt(0, 10 ** n)).padStart(n, '0');

export function safeEqual(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Trip codes are derived, not stored, so a database leak alone does not reveal them. */
export const rideOtp = (rideId: string): string =>
  String(parseInt(hmac(env.OTP_SECRET, `ride:${rideId}`).slice(0, 12), 16) % 10_000).padStart(4, '0');

const scryptAsync = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':');
  return safeEqual((await scryptAsync(password, Buffer.from(salt, 'hex'))).toString('hex'), hash);
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', Buffer.from(env.DATA_KEY, 'hex'), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function decrypt(sealed: string): string {
  const b = Buffer.from(sealed, 'base64');
  const d = createDecipheriv('aes-256-gcm', Buffer.from(env.DATA_KEY, 'hex'), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

// ---------- TOTP (RFC 6238, SHA-1, 30 seconds, 6 digits). The secret is hex. ----------
export const totpStep = (now = Date.now()): number => Math.floor(now / 30_000);
export function totpCode(secretHex: string, step = totpStep()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(secretHex, 'hex')).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0xf;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** Returns the matched time step, allowing one step of clock drift, or null. */
export function verifyTotp(secretHex: string, code: string): number | null {
  const now = totpStep();
  for (const step of [now, now - 1, now + 1]) if (safeEqual(totpCode(secretHex, step), code)) return step;
  return null;
}
