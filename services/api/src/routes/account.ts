import { z } from 'zod';
import { env, one, pool, rows, tx } from '@navuka/config';
import { conflict, notFound } from '../lib/errors.ts';
import { idParams, pageQuery, Paged, route } from '../lib/route.ts';

const phone = z.string().transform((v) => v.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Use the international format, such as +91 98765 43210.'));

route({ method: 'get', path: '/me', tag: 'Account', auth: 'any', summary: 'Your profile' }, async ({ user }) =>
  one(pool, `SELECT u.id, u.phone, u.email, u.full_name, u.avatar_url, u.locale, u.country_code, u.is_demo, co.currency, co.emergency_number, a.role_code AS role, p.credit_minor,
      CASE WHEN p.rating_count > 0 THEN round(p.rating_sum::numeric / p.rating_count, 1) END AS rating
    FROM users u JOIN countries co ON co.code = u.country_code LEFT JOIN admins a ON a.user_id = u.id AND $2 = 'admin' LEFT JOIN passengers p ON p.user_id = u.id WHERE u.id = $1`, [user.id, user.audience])
    .then((me) => ({ ...me, permissions: [...user.permissions], demo_mode: env.DEMO_MODE })));

route({
  method: 'patch', path: '/me', tag: 'Account', auth: 'any', summary: 'Update your name or language',
  body: z.object({ full_name: z.string().trim().min(1).max(80).optional(), locale: z.enum(['en', 'hi', 'fr', 'de']).optional() }),
}, async ({ user, body }) => {
  await pool.query('UPDATE users SET full_name = coalesce($2, full_name), locale = coalesce($3, locale) WHERE id = $1', [user.id, body.full_name ?? null, body.locale ?? null]);
  return { updated: true };
});

route({
  method: 'delete', path: '/me', tag: 'Account', auth: 'any', summary: 'Delete your account',
  description: 'Removes personal details and signs out every device. Ride and payment records stay, without your name, for the period the law requires.',
}, async ({ user }) => tx(`user:${user.id}`, async (db) => {
  if (user.audience === 'admin') throw conflict('ADMIN_ACCOUNT', 'A super administrator must remove this account.');
  const open = await one(db, `SELECT 1 AS x FROM rides WHERE (passenger_id = $1 OR driver_id = $1) AND status NOT IN ('payment_completed','cancelled','refunded') LIMIT 1`, [user.id]);
  if (open) throw conflict('RIDE_OPEN', 'Finish or cancel your open rides and payments first.');
  await db.query('UPDATE drivers SET is_online = false WHERE user_id = $1', [user.id]);
  await db.query("UPDATE users SET phone = NULL, email = NULL, full_name = 'Deleted user', avatar_url = NULL, status = 'deleted', deleted_at = now() WHERE id = $1", [user.id]);
  await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [user.id]);
  for (const t of ['saved_places', 'emergency_contacts', 'notifications']) await db.query(`DELETE FROM ${t} WHERE user_id = $1`, [user.id]);
  return { deleted: true };
}));

route({ method: 'get', path: '/me/export', tag: 'Account', auth: 'any', summary: 'Download the data held about you' }, async ({ user }) => ({
  profile: await one(pool, 'SELECT phone, email, full_name, locale, country_code, created_at FROM users WHERE id = $1', [user.id]),
  saved_places: await rows(pool, 'SELECT label, address FROM saved_places WHERE user_id = $1', [user.id]),
  emergency_contacts: await rows(pool, 'SELECT full_name, phone FROM emergency_contacts WHERE user_id = $1', [user.id]),
  rides: await rows(pool, 'SELECT code, status, pickup_address, dropoff_address, total_minor, currency, created_at FROM rides WHERE passenger_id = $1 OR driver_id = $1 ORDER BY created_at', [user.id]),
  support_tickets: await rows(pool, 'SELECT kind, subject, body, status, created_at FROM support_tickets WHERE user_id = $1', [user.id]),
}));

// ---------- Saved places and emergency contacts ----------
route({ method: 'get', path: '/me/places', tag: 'Account', auth: 'passenger', summary: 'Saved places' }, async ({ user }) =>
  rows(pool, 'SELECT id, label, address, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng FROM saved_places WHERE user_id = $1 ORDER BY label', [user.id]));
route({
  method: 'put', path: '/me/places', tag: 'Account', auth: 'passenger', summary: 'Save or replace a place by its label',
  body: z.object({ label: z.string().trim().min(1).max(40), address: z.string().trim().min(1).max(300), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
}, async ({ user, body }) => one(pool, `INSERT INTO saved_places (user_id, label, address, location) VALUES ($1,$2,$3,ST_MakePoint($5,$4)::geography)
  ON CONFLICT (user_id, label) DO UPDATE SET address = EXCLUDED.address, location = EXCLUDED.location RETURNING id`, [user.id, body.label, body.address, body.lat, body.lng]));
route({ method: 'delete', path: '/me/places/:id', tag: 'Account', auth: 'passenger', summary: 'Remove a saved place', params: idParams }, async ({ user, params }) => {
  if (!(await one(pool, 'DELETE FROM saved_places WHERE id = $1 AND user_id = $2 RETURNING id', [params.id, user.id]))) throw notFound('Place');
});

route({ method: 'get', path: '/me/emergency-contacts', tag: 'Safety', auth: 'passenger', summary: 'Emergency contacts' }, async ({ user }) =>
  rows(pool, 'SELECT id, full_name, phone FROM emergency_contacts WHERE user_id = $1 ORDER BY full_name', [user.id]));
route({
  method: 'post', path: '/me/emergency-contacts', tag: 'Safety', auth: 'passenger', status: 201, summary: 'Add an emergency contact, up to three',
  body: z.object({ full_name: z.string().trim().min(1).max(80), phone }),
}, async ({ user, body }) => tx('user', async (db) => {
  await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [user.id]);
  if ((await rows(db, 'SELECT id FROM emergency_contacts WHERE user_id = $1', [user.id])).length >= 3) throw conflict('CONTACT_LIMIT', 'You can add up to three contacts.');
  return one(db, 'INSERT INTO emergency_contacts (user_id, full_name, phone) VALUES ($1,$2,$3) ON CONFLICT (user_id, phone) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id', [user.id, body.full_name, body.phone]);
}));
route({ method: 'delete', path: '/me/emergency-contacts/:id', tag: 'Safety', auth: 'passenger', summary: 'Remove an emergency contact', params: idParams }, async ({ user, params }) => {
  if (!(await one(pool, 'DELETE FROM emergency_contacts WHERE id = $1 AND user_id = $2 RETURNING id', [params.id, user.id]))) throw notFound('Contact');
});

// ---------- Notifications ----------
route({ method: 'get', path: '/me/notifications', tag: 'Notifications', auth: 'any', summary: 'Your notifications, newest first', query: pageQuery }, async ({ user, query }) => {
  const items = await rows(pool, 'SELECT id, type, params, ride_id, read_at, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT $2 OFFSET $3', [user.id, query.per_page, (query.page - 1) * query.per_page]);
  const total = (await one(pool, 'SELECT count(*) AS n FROM notifications WHERE user_id = $1', [user.id]))!.n;
  return new Paged(items, { ...query, total });
});
route({ method: 'post', path: '/me/notifications/read', tag: 'Notifications', auth: 'any', summary: 'Mark all notifications as read' }, async ({ user }) => {
  await pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [user.id]);
});
route({ method: 'get', path: '/me/notification-preferences', tag: 'Notifications', auth: 'any', summary: 'Notification preferences' }, async ({ user }) =>
  (await one(pool, 'SELECT push, sms, email, marketing FROM notification_preferences WHERE user_id = $1', [user.id])) ?? { push: true, sms: true, email: true, marketing: false });
route({
  method: 'put', path: '/me/notification-preferences', tag: 'Notifications', auth: 'any', summary: 'Change notification preferences', description: 'Marketing is off until the person turns it on.',
  body: z.object({ push: z.boolean(), sms: z.boolean(), email: z.boolean(), marketing: z.boolean() }),
}, async ({ user, body }) => one(pool, `INSERT INTO notification_preferences (user_id, push, sms, email, marketing) VALUES ($1,$2,$3,$4,$5)
  ON CONFLICT (user_id) DO UPDATE SET push = EXCLUDED.push, sms = EXCLUDED.sms, email = EXCLUDED.email, marketing = EXCLUDED.marketing RETURNING push, sms, email, marketing`, [user.id, body.push, body.sms, body.email, body.marketing]));

// ---------- Support ----------
route({ method: 'get', path: '/support/tickets', tag: 'Support', auth: 'any', summary: 'Your support requests' }, async ({ user }) =>
  rows(pool, 'SELECT id, ride_id, kind, subject, body, status, resolution, created_at, resolved_at FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [user.id]));
route({
  method: 'post', path: '/support/tickets', tag: 'Support', auth: 'any', status: 201, summary: 'Ask support a question or make a complaint',
  body: z.object({ kind: z.enum(['question', 'complaint']), subject: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000), ride_id: z.uuid().optional() }),
}, async ({ user, body }) => {
  if (body.ride_id && !(await one(pool, 'SELECT id FROM rides WHERE id = $1 AND (passenger_id = $2 OR driver_id = $2)', [body.ride_id, user.id]))) throw notFound('Ride');
  return one(pool, 'INSERT INTO support_tickets (user_id, ride_id, kind, subject, body) VALUES ($1,$2,$3,$4,$5) RETURNING id', [user.id, body.ride_id ?? null, body.kind, body.subject, body.body]);
});
