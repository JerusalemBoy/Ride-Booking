import { z } from 'zod';
import { env, isUniqueViolation, one, pool, publish, rows, tx, type Db, type Tx } from '@navuka/config';
import { EVENTS, RIDE_STATUSES, rooms } from '@navuka/shared';
import { conflict, notFound } from '../lib/errors.ts';
import { filePath } from '../lib/files.ts';
import { idParams, pageQuery, Paged, route, type Ctx } from '../lib/route.ts';
import { announce, cancelRide, listRides, lockRide, rideView } from '../domain/rides.ts';
import { notify } from '../domain/notify.ts';
import { announceAnswer } from './public.ts';

type AnyCtx = Pick<Ctx<unknown, unknown, unknown>, 'user' | 'req'>;
const audit = (db: Db, ctx: AnyCtx, action: string, type: string, id: string, details: unknown = {}) =>
  db.query('INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, ip) VALUES ($1,$2,$3,$4,$5,$6)', [ctx.user.id, action, type, id, JSON.stringify(details), ctx.req.ip ?? null]);
const changed = (db: Tx, topic: string) => db.after(() => publish([rooms.admin], EVENTS.adminChanged, { topic }));
const offset = (q: { page: number; per_page: number }) => [q.per_page, (q.page - 1) * q.per_page] as const;
const search = z.string().trim().max(80).optional();
const like = (s?: string) => (s ? `%${s.replace(/[\\%_]/g, '\\$&')}%` : null);
const reason = z.string().trim().min(3).max(500);

/** Support staff see enough of a phone number to confirm it, not to copy it. */
const maskPhone = (p: string | null, full: boolean) => (!p || full ? p : `${p.slice(0, 3)}••••••${p.slice(-3)}`);

// ---------- Analytics ----------
route({ method: 'get', path: '/admin/overview', tag: 'Analytics', auth: 'admin', permission: 'analytics.read', summary: 'Headline numbers, daily history and demand', query: z.object({ days: z.coerce.number().int().min(7).max(90).default(30) }) }, async ({ query, user }) => {
  const totals = (await one(pool, `SELECT
    (SELECT count(*) FROM passengers p JOIN users u ON u.id = p.user_id WHERE u.status <> 'deleted') AS passengers,
    (SELECT count(*) FROM drivers d JOIN users u ON u.id = d.user_id WHERE u.status <> 'deleted') AS drivers,
    (SELECT count(*) FROM drivers WHERE is_online) AS drivers_online,
    (SELECT count(*) FROM drivers WHERE verification_status = 'pending') AS approvals_pending,
    (SELECT count(*) FROM rides) AS bookings,
    (SELECT count(*) FROM rides WHERE status IN ('searching','driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress')) AS rides_active,
    (SELECT count(*) FROM rides WHERE completed_at IS NOT NULL) AS rides_completed,
    (SELECT count(*) FROM rides WHERE status = 'cancelled') AS rides_cancelled,
    (SELECT count(*) FROM emergency_incidents WHERE status <> 'resolved') AS incidents_open,
    (SELECT count(*) FROM support_tickets WHERE status = 'open') + (SELECT count(*) FROM enquiries WHERE status = 'open') AS tickets_open,
    (SELECT round(avg(stars), 2) FROM ratings r JOIN rides x ON x.id = r.ride_id AND x.passenger_id = r.rater_id) AS driver_rating`))!;
  const money = !user.permissions.has('finance.read') ? null : await rows(pool, `SELECT r.currency, coalesce(sum(p.amount_minor),0) AS transaction_minor,
      coalesce(sum((r.fare->>'commission_minor')::bigint + (r.fare->>'booking_fee_minor')::bigint - (r.fare->>'discount_minor')::bigint),0) AS platform_revenue_minor,
      (SELECT coalesce(sum(amount_minor),0) FROM driver_payouts x WHERE x.status = 'paid' AND x.currency = r.currency) AS payouts_minor
    FROM payments p JOIN rides r ON r.id = p.ride_id WHERE p.status = 'succeeded' GROUP BY r.currency`);
  const daily = await rows(pool, `SELECT to_char(g, 'YYYY-MM-DD') AS day, count(r.id) AS booked, count(r.id) FILTER (WHERE r.completed_at IS NOT NULL) AS completed, count(r.id) FILTER (WHERE r.status = 'cancelled') AS cancelled
    FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - ($1::int - 1), (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') g
    LEFT JOIN rides r ON (r.created_at AT TIME ZONE 'Asia/Kolkata')::date = g::date GROUP BY g ORDER BY g`, [query.days]);
  const categories = await rows(pool, `SELECT vc.name, count(*) AS rides FROM rides r JOIN vehicle_categories vc ON vc.code = r.category_code WHERE r.created_at > now() - make_interval(days => $1) GROUP BY 1 ORDER BY 2 DESC`, [query.days]);
  const demand = await rows(pool, `SELECT round(ST_Y(pickup::geometry)::numeric, 2) AS lat, round(ST_X(pickup::geometry)::numeric, 2) AS lng, count(*) AS rides FROM rides WHERE created_at > now() - make_interval(days => $1) GROUP BY 1,2 ORDER BY 3 DESC LIMIT 200`, [query.days]);
  return { totals, money, daily, categories, demand, demo_mode: env.DEMO_MODE };
});

// ---------- Rides ----------
route({
  method: 'get', path: '/admin/rides', tag: 'Administration', auth: 'admin', permission: 'rides.read', summary: 'Search rides',
  query: pageQuery.extend({ status: z.enum(RIDE_STATUSES).optional(), live: z.enum(['true']).optional(), q: search }),
}, async ({ query }) => {
  const { items, total } = await listRides(pool, 'admin', `($1::ride_status IS NULL OR r.status = $1) AND ($2::text IS NULL OR r.code ILIKE $2 OR pu.full_name ILIKE $2 OR du.full_name ILIKE $2)
    AND (NOT $3::boolean OR r.status IN ('searching','driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress'))`,
    [query.status ?? null, like(query.q), query.live === 'true'], ...offset(query));
  return new Paged(items, { page: query.page, per_page: query.per_page, total });
});
route({ method: 'get', path: '/admin/rides/:id', tag: 'Administration', auth: 'admin', permission: 'rides.read', summary: 'One ride with its full history', params: idParams }, async ({ params }) => rideView(pool, params.id, 'admin'));
route({ method: 'post', path: '/admin/rides/:id/cancel', tag: 'Administration', auth: 'admin', permission: 'rides.manage', summary: 'Cancel a ride without a fee', params: idParams, body: z.object({ reason }) }, async (ctx) => {
  await tx(`admin:${ctx.user.id}`, async (db) => {
    const ride = await lockRide(db, ctx.params.id);
    if (!ride) throw notFound('Ride');
    if (!['requested', 'searching', 'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified'].includes(ride.status)) throw conflict('WRONG_RIDE_STATE', 'Only a ride that has not started can be cancelled.');
    await cancelRide(db, ride, 'admin', ctx.body.reason);
    await audit(db, ctx, 'ride.cancel', 'ride', ride.id, { reason: ctx.body.reason });
  });
  return rideView(pool, ctx.params.id, 'admin');
});
route({ method: 'get', path: '/admin/live-map', tag: 'Administration', auth: 'admin', permission: 'rides.read', summary: 'Online drivers and live rides for the map' }, async () => ({
  drivers: await rows(pool, `SELECT d.user_id AS id, u.full_name AS name, ST_Y(l.position::geometry) AS lat, ST_X(l.position::geometry) AS lng, l.is_simulated AS simulated, l.updated_at, v.registration_no, r.code AS ride_code
    FROM drivers d JOIN users u ON u.id = d.user_id JOIN driver_locations l ON l.driver_id = d.user_id LEFT JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active
    LEFT JOIN rides r ON r.driver_id = d.user_id AND r.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress') WHERE d.is_online LIMIT 1000`),
  areas: await rows(pool, 'SELECT name, ST_AsGeoJSON(boundary)::jsonb AS boundary FROM service_areas WHERE is_active'),
}));

// ---------- Drivers ----------
route({
  method: 'get', path: '/admin/drivers', tag: 'Driver management', auth: 'admin', permission: 'drivers.read', summary: 'Search drivers',
  query: pageQuery.extend({ status: z.enum(['incomplete', 'pending', 'approved', 'rejected', 'suspended']).optional(), q: search }),
}, async ({ query, user }) => {
  const where = '($1::verification_status IS NULL OR d.verification_status = $1) AND ($2::text IS NULL OR u.full_name ILIKE $2 OR u.phone ILIKE $2 OR v.registration_no ILIKE $2)';
  const from = 'FROM drivers d JOIN users u ON u.id = d.user_id JOIN cities c ON c.id = d.city_id LEFT JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active';
  const values = [query.status ?? null, like(query.q)];
  const items = await rows(pool, `SELECT d.user_id AS id, u.full_name AS name, u.phone, c.name AS city, d.verification_status, d.is_online, v.registration_no, v.make, v.model, d.created_at,
      CASE WHEN d.rating_count > 0 THEN round(d.rating_sum::numeric / d.rating_count, 1) END AS rating, (SELECT count(*) FROM rides r WHERE r.driver_id = d.user_id AND r.completed_at IS NOT NULL) AS trips,
      (SELECT min(x.expires_on) FROM driver_documents x WHERE x.driver_id = d.user_id AND x.is_current AND x.status = 'approved') AS next_expiry
    ${from} WHERE ${where} ORDER BY (d.verification_status = 'pending') DESC, d.created_at DESC LIMIT $3 OFFSET $4`, [...values, ...offset(query)]);
  const total = (await one(pool, `SELECT count(*) AS n ${from} WHERE ${where}`, values))!.n;
  return new Paged(items.map((d) => ({ ...d, phone: maskPhone(d.phone, user.permissions.has('pii.read')) })), { page: query.page, per_page: query.per_page, total });
});
route({ method: 'get', path: '/admin/drivers/:id', tag: 'Driver management', auth: 'admin', permission: 'drivers.read', summary: 'A driver with documents, vehicle and performance', params: idParams }, async ({ params, user }) => {
  const d = await one(pool, `SELECT d.user_id AS id, u.full_name AS name, u.phone, u.email, u.is_demo, c.name AS city, d.verification_status, d.status_note, d.is_online, d.created_at, d.approved_at, driver_missing_requirements(d.user_id) AS missing,
      CASE WHEN d.rating_count > 0 THEN round(d.rating_sum::numeric / d.rating_count, 1) END AS rating, d.rating_count,
      (SELECT count(*) FROM rides r WHERE r.driver_id = d.user_id AND r.completed_at IS NOT NULL) AS trips,
      (SELECT count(*) FILTER (WHERE o.status = 'accepted')::float / nullif(count(*) FILTER (WHERE o.status IN ('accepted','rejected','expired')), 0) FROM ride_offers o WHERE o.driver_id = d.user_id) AS acceptance_rate,
      (SELECT to_jsonb(v) || jsonb_build_object('categories', (SELECT jsonb_agg(l.category_code) FROM vehicle_category_links l WHERE l.vehicle_id = v.id)) FROM vehicles v WHERE v.driver_id = d.user_id AND v.is_active) AS vehicle
    FROM drivers d JOIN users u ON u.id = d.user_id JOIN cities c ON c.id = d.city_id WHERE d.user_id = $1`, [params.id]);
  if (!d) throw notFound('Driver');
  const documents = await rows(pool, `SELECT t.code, t.name, t.is_mandatory, x.id, x.status, x.review_note, x.expires_on, x.number_last4, x.mime_type, x.created_at, x.reviewed_at
    FROM drivers d JOIN cities c ON c.id = d.city_id JOIN document_types t ON t.country_code = c.country_code LEFT JOIN driver_documents x ON x.driver_id = d.user_id AND x.type_code = t.code AND x.is_current
    WHERE d.user_id = $1 ORDER BY t.is_mandatory DESC, t.name`, [params.id]);
  return { ...d, phone: maskPhone(d.phone, user.permissions.has('pii.read')), documents };
});
route({ method: 'get', path: '/admin/documents/:id/file', tag: 'Driver management', auth: 'admin', permission: 'drivers.verify', summary: 'Open a driver document. Each view is recorded.', params: idParams }, async (ctx) => {
  const x = await one(pool, 'SELECT storage_key, mime_type, driver_id FROM driver_documents WHERE id = $1', [ctx.params.id]);
  if (!x) throw notFound('Document');
  await audit(pool, ctx, 'document.view', 'driver', x.driver_id, { document_id: ctx.params.id });
  ctx.res.setHeader('Content-Type', x.mime_type);
  ctx.res.setHeader('Cache-Control', 'private, no-store');
  await new Promise<void>((resolve, reject) => ctx.res.sendFile(filePath(x.storage_key), (err) => (err ? reject(notFound('Document file')) : resolve())));
});
route({
  method: 'post', path: '/admin/documents/:id/review', tag: 'Driver management', auth: 'admin', permission: 'drivers.verify', summary: 'Approve or reject a document', params: idParams,
  body: z.object({ decision: z.enum(['approved', 'rejected']), note: z.string().trim().max(500).default('') }).refine((b) => b.decision === 'approved' || b.note.length >= 3, { path: ['note'], message: 'Tell the driver what to fix.' }),
}, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const x = await one(db, 'UPDATE driver_documents SET status = $2, review_note = $3, reviewed_by = $4, reviewed_at = now() WHERE id = $1 AND is_current RETURNING driver_id, type_code', [ctx.params.id, ctx.body.decision, ctx.body.note, ctx.user.id]);
  if (!x) throw notFound('Document');
  if (ctx.body.decision === 'rejected') {
    await db.query("UPDATE drivers SET is_online = false, verification_status = CASE WHEN verification_status IN ('approved','pending') THEN 'incomplete'::verification_status ELSE verification_status END WHERE user_id = $1", [x.driver_id]);
    await notify(db, x.driver_id, 'document_rejected', { document: x.type_code, note: ctx.body.note });
  }
  await audit(db, ctx, `document.${ctx.body.decision}`, 'driver', x.driver_id, { type: x.type_code, note: ctx.body.note });
  changed(db, 'drivers');
  return { status: ctx.body.decision };
}));
route({
  method: 'post', path: '/admin/drivers/:id/decision', tag: 'Driver management', auth: 'admin', permission: 'drivers.verify', summary: 'Approve, reject, suspend or reinstate a driver', params: idParams,
  description: 'Approval also approves the vehicle. It is refused while a mandatory document is missing, unapproved or expired.',
  body: z.object({ decision: z.enum(['approve', 'reject', 'suspend', 'reinstate']), note: z.string().trim().max(500).default('') }).refine((b) => ['approve', 'reinstate'].includes(b.decision) || b.note.length >= 3, { path: ['note'], message: 'Give the driver a reason.' }),
}, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const { decision, note } = ctx.body;
  const d = await one(db, 'SELECT * FROM drivers WHERE user_id = $1 FOR UPDATE', [ctx.params.id]);
  if (!d) throw notFound('Driver');
  if (decision === 'approve' || decision === 'reinstate') {
    if (decision === 'approve' && d.verification_status !== 'pending') throw conflict('NOT_PENDING', 'This driver is not waiting for approval.');
    if (decision === 'reinstate' && d.verification_status !== 'suspended') throw conflict('NOT_SUSPENDED', 'This driver is not suspended.');
    if (decision === 'approve') await db.query("UPDATE vehicles SET status = 'approved' WHERE driver_id = $1 AND is_active", [d.user_id]);
    const missing = (await one(db, 'SELECT driver_missing_requirements($1) AS m', [d.user_id]))!.m as string[];
    if (missing.length) throw conflict('REQUIREMENTS_MISSING', 'Some required documents are missing, not approved or expired.', { missing });
    await db.query("UPDATE drivers SET verification_status = 'approved', status_note = '', approved_at = coalesce(approved_at, now()) WHERE user_id = $1", [d.user_id]);
    await notify(db, d.user_id, 'driver_approved');
  } else {
    await db.query('UPDATE drivers SET verification_status = $2, status_note = $3, is_online = false WHERE user_id = $1', [d.user_id, decision === 'reject' ? 'rejected' : 'suspended', note]);
    await notify(db, d.user_id, decision === 'reject' ? 'driver_rejected' : 'driver_suspended', { note });
  }
  await audit(db, ctx, `driver.${decision}`, 'driver', d.user_id, { note });
  changed(db, 'drivers');
  return { decision };
}));

// ---------- Passengers ----------
route({ method: 'get', path: '/admin/passengers', tag: 'User management', auth: 'admin', permission: 'users.read', summary: 'Search passengers', query: pageQuery.extend({ status: z.enum(['active', 'suspended']).optional(), q: search }) }, async ({ query, user }) => {
  const where = "u.status <> 'deleted' AND ($1::user_status IS NULL OR u.status = $1) AND ($2::text IS NULL OR u.full_name ILIKE $2 OR u.phone ILIKE $2 OR u.email::text ILIKE $2)";
  const values = [query.status ?? null, like(query.q)];
  const items = await rows(pool, `SELECT u.id, u.full_name AS name, u.phone, u.email, u.status, u.created_at, u.is_demo, count(r.id) FILTER (WHERE r.completed_at IS NOT NULL) AS trips, count(r.id) FILTER (WHERE r.status = 'cancelled') AS cancelled
    FROM passengers p JOIN users u ON u.id = p.user_id LEFT JOIN rides r ON r.passenger_id = u.id WHERE ${where} GROUP BY u.id ORDER BY u.created_at DESC LIMIT $3 OFFSET $4`, [...values, ...offset(query)]);
  const total = (await one(pool, `SELECT count(*) AS n FROM passengers p JOIN users u ON u.id = p.user_id WHERE ${where}`, values))!.n;
  const full = user.permissions.has('pii.read');
  return new Paged(items.map((u) => ({ ...u, phone: maskPhone(u.phone, full), email: full ? u.email : null })), { page: query.page, per_page: query.per_page, total });
});
route({ method: 'post', path: '/admin/passengers/:id/status', tag: 'User management', auth: 'admin', permission: 'users.manage', summary: 'Suspend or reactivate a passenger', params: idParams, body: z.object({ status: z.enum(['active', 'suspended']), reason }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const u = await one(db, "UPDATE users SET status = $2 WHERE id = $1 AND status <> 'deleted' AND EXISTS (SELECT 1 FROM passengers WHERE user_id = $1) AND NOT EXISTS (SELECT 1 FROM admins WHERE user_id = $1) RETURNING id", [ctx.params.id, ctx.body.status]);
  if (!u) throw notFound('Passenger');
  if (ctx.body.status === 'suspended') await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [u.id]);
  await audit(db, ctx, `passenger.${ctx.body.status}`, 'user', u.id, { reason: ctx.body.reason });
  return { status: ctx.body.status };
}));

// ---------- Pricing and lawful categories ----------
const money = z.number().int().min(0).max(10_000_000);
const ruleBody = z.object({
  base_minor: money, included_metres: z.number().int().min(0).max(100_000), per_km_minor: money, per_minute_minor: money, minimum_minor: money,
  free_waiting_seconds: z.number().int().min(0).max(3600), waiting_minute_minor: money, booking_fee_minor: money,
  cancel_grace_seconds: z.number().int().min(0).max(3600), cancel_bps: z.number().int().min(0).max(10_000), cancel_max_minor: money,
  tax_bps: z.number().int().min(0).max(10_000), commission_bps: z.number().int().min(0).max(10_000), max_surge: z.number().min(1).max(5),
});
route({ method: 'get', path: '/admin/pricing', tag: 'Administration', auth: 'admin', permission: 'pricing.read', summary: 'Prices, availability, legal notes and peak hours by city' }, async () => ({
  cities: await rows(pool, `SELECT c.id, c.name, co.currency, co.max_surge, co.max_commission_bps,
      (SELECT jsonb_agg(jsonb_build_object('category', v.code, 'name', v.name, 'is_enabled', cc.is_enabled, 'legal_note', cc.legal_note, 'rule', to_jsonb(p)) ORDER BY v.sort_order)
        FROM city_categories cc JOIN vehicle_categories v ON v.code = cc.category_code LEFT JOIN pricing_rules p ON p.city_id = c.id AND p.category_code = v.code AND p.is_current WHERE cc.city_id = c.id) AS categories,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'label', w.label, 'days_of_week', w.days_of_week, 'starts_at', w.starts_at, 'ends_at', w.ends_at, 'multiplier', w.multiplier, 'is_active', w.is_active) ORDER BY w.starts_at), '[]') FROM peak_windows w WHERE w.city_id = c.id) AS peak_windows
    FROM cities c JOIN countries co ON co.code = c.country_code ORDER BY c.name`),
}));
const cityCategory = z.object({ city: z.uuid(), category: z.string().max(40) });
route({
  method: 'put', path: '/admin/pricing/:city/:category', tag: 'Administration', auth: 'admin', permission: 'pricing.manage', summary: 'Set a price', params: cityCategory, body: ruleBody,
  description: 'Creates a new version. Quotes and rides already made keep the old one. Limits for the country on surge and commission are enforced by the database.',
}, async (ctx) => {
  try {
    return await tx(`admin:${ctx.user.id}`, async (db) => {
      const { city, category } = ctx.params;
      const old = await one(db, 'UPDATE pricing_rules SET is_current = false WHERE city_id = $1 AND category_code = $2 AND is_current RETURNING *', [city, category]);
      const keys = Object.keys(ruleBody.shape) as (keyof z.infer<typeof ruleBody>)[];
      const created = await one(db, `INSERT INTO pricing_rules (city_id, category_code, created_by, ${keys.join(', ')}) VALUES ($1,$2,$3,${keys.map((_, i) => `$${i + 4}`).join(',')}) RETURNING *`, [city, category, ctx.user.id, ...keys.map((k) => ctx.body[k])]);
      const diff = Object.fromEntries(keys.filter((k) => old?.[k] !== ctx.body[k]).map((k) => [k, { from: old?.[k] ?? null, to: ctx.body[k] }]));
      await audit(db, ctx, 'pricing.update', 'pricing_rule', created!.id, { city, category, changes: diff });
      return created;
    });
  } catch (err) {
    const e = err as { code?: string; message: string };
    if (e.code === '23514') throw conflict('ABOVE_COUNTRY_LIMIT', `Not saved: ${e.message}.`);
    if (e.code === '23503') throw notFound('City or vehicle type');
    throw err;
  }
});
route({ method: 'put', path: '/admin/availability/:city/:category', tag: 'Administration', auth: 'admin', permission: 'pricing.manage', summary: 'Open or close a vehicle type in a city', params: cityCategory, body: z.object({ is_enabled: z.boolean(), legal_note: z.string().trim().min(3, 'Record the legal basis or the reason.').max(500) }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const r = await one(db, 'UPDATE city_categories SET is_enabled = $3, legal_note = $4 WHERE city_id = $1 AND category_code = $2 RETURNING is_enabled, legal_note', [ctx.params.city, ctx.params.category, ctx.body.is_enabled, ctx.body.legal_note]);
  if (!r) throw notFound('City or vehicle type');
  await audit(db, ctx, ctx.body.is_enabled ? 'category.open' : 'category.close', 'city', ctx.params.city, { category: ctx.params.category, note: ctx.body.legal_note });
  return r;
}));
route({ method: 'patch', path: '/admin/peak-windows/:id', tag: 'Administration', auth: 'admin', permission: 'pricing.manage', summary: 'Change a peak-hour multiplier or switch it off', params: idParams, body: z.object({ multiplier: z.number().min(1).max(5), is_active: z.boolean() }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const w = await one(db, 'UPDATE peak_windows SET multiplier = $2, is_active = $3 WHERE id = $1 RETURNING id', [ctx.params.id, ctx.body.multiplier, ctx.body.is_active]);
  if (!w) throw notFound('Peak window');
  await audit(db, ctx, 'peak.update', 'peak_window', w.id, ctx.body);
  return w;
}));

// ---------- Promotions ----------
route({ method: 'get', path: '/admin/promotions', tag: 'Promotions', auth: 'admin', permission: 'marketing.manage', summary: 'All promotional codes' }, async () =>
  rows(pool, `SELECT p.*, co.currency, (SELECT count(*) FROM rides r WHERE r.promotion_id = p.id AND r.status <> 'cancelled') AS used FROM promotions p JOIN countries co ON co.code = p.country_code ORDER BY p.is_active DESC, p.ends_at DESC`));
route({
  method: 'post', path: '/admin/promotions', tag: 'Promotions', auth: 'admin', permission: 'marketing.manage', status: 201, summary: 'Create a promotional code',
  body: z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters and numbers.'), title: z.string().trim().min(3).max(100), country_code: z.string().length(2).default('IN'),
    percent_bps: z.number().int().min(0).max(10_000), flat_minor: money, max_discount_minor: money.min(1), min_fare_minor: money.default(0), first_ride_only: z.boolean().default(false),
    per_user_limit: z.number().int().min(1).max(1000).default(1), total_limit: z.number().int().min(1).nullable().default(null), ends_at: z.iso.datetime(),
  }).refine((b) => (b.percent_bps > 0) !== (b.flat_minor > 0), { path: ['percent_bps'], message: 'Give either a percentage or a fixed amount.' }),
}, async (ctx) => {
  try {
    return await tx(`admin:${ctx.user.id}`, async (db) => {
      const b = ctx.body;
      const p = await one(db, `INSERT INTO promotions (code, title, country_code, percent_bps, flat_minor, max_discount_minor, min_fare_minor, first_ride_only, per_user_limit, total_limit, ends_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, code`,
        [b.code, b.title, b.country_code, b.percent_bps, b.flat_minor, b.max_discount_minor, b.min_fare_minor, b.first_ride_only, b.per_user_limit, b.total_limit, b.ends_at]);
      await audit(db, ctx, 'promotion.create', 'promotion', p!.id, b);
      return p;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('CODE_EXISTS', 'This code already exists.');
    throw err;
  }
});
route({ method: 'patch', path: '/admin/promotions/:id', tag: 'Promotions', auth: 'admin', permission: 'marketing.manage', summary: 'Switch a code on or off', params: idParams, body: z.object({ is_active: z.boolean() }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const p = await one(db, 'UPDATE promotions SET is_active = $2 WHERE id = $1 RETURNING id', [ctx.params.id, ctx.body.is_active]);
  if (!p) throw notFound('Promotion');
  await audit(db, ctx, ctx.body.is_active ? 'promotion.enable' : 'promotion.disable', 'promotion', p.id);
  return p;
}));

// ---------- Support, disputes, refunds and incidents ----------
route({ method: 'get', path: '/admin/tickets', tag: 'Support', auth: 'admin', permission: 'support.manage', summary: 'Support requests and disputes', query: pageQuery.extend({ status: z.enum(['open', 'resolved']).default('open') }) }, async ({ query }) => {
  const items = await rows(pool, `SELECT t.*, u.full_name AS user_name, r.code AS ride_code, r.status AS ride_status, r.currency, p.amount_minor AS paid_minor, p.status AS payment_status, p.method AS payment_method
    FROM support_tickets t JOIN users u ON u.id = t.user_id LEFT JOIN rides r ON r.id = t.ride_id LEFT JOIN payments p ON p.ride_id = r.id WHERE t.status = $1 ORDER BY (t.kind = 'dispute') DESC, t.created_at LIMIT $2 OFFSET $3`, [query.status, ...offset(query)]);
  return new Paged(items, { page: query.page, per_page: query.per_page, total: (await one(pool, 'SELECT count(*) AS n FROM support_tickets WHERE status = $1', [query.status]))!.n });
});
route({
  method: 'post', path: '/admin/tickets/:id/resolve', tag: 'Refunds', auth: 'admin', permission: 'support.manage', summary: 'Answer a request, or settle a dispute with or without a refund', params: idParams,
  description: '`refund_minor` applies to disputes only and needs the `refunds.manage` permission. Cash rides are refunded as Navuka credit.',
  body: z.object({ resolution: z.string().trim().min(3).max(2000), refund_minor: z.number().int().min(0).default(0) }),
}, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const t = await one(db, "SELECT * FROM support_tickets WHERE id = $1 AND status = 'open' FOR UPDATE", [ctx.params.id]);
  if (!t) throw notFound('Open request');
  const refund = ctx.body.refund_minor;
  if (refund && !ctx.user.permissions.has('refunds.manage')) throw conflict('REFUND_NOT_ALLOWED', 'Your role cannot issue refunds. Ask a finance manager.');
  if (refund && t.kind !== 'dispute') throw conflict('NOT_A_DISPUTE', 'Refunds are given on disputes only.');
  if (t.kind === 'dispute') {
    const ride = (await lockRide(db, t.ride_id))!;
    const p = (await one(db, 'SELECT * FROM payments WHERE ride_id = $1 FOR UPDATE', [ride.id]))!;
    if (refund) {
      if (p.status !== 'succeeded') throw conflict('NOT_PAID', 'This ride has not been paid, so there is nothing to refund.');
      if (refund > p.amount_minor) throw conflict('REFUND_TOO_HIGH', 'The refund is more than the passenger paid.');
      const paid = await one(db, "SELECT gateway FROM payment_transactions WHERE payment_id = $1 AND status = 'succeeded'", [p.id]);
      const toCredit = !paid || paid.gateway === 'cash';
      await db.query('INSERT INTO refunds (payment_id, amount_minor, reason, destination, is_simulated, approved_by) VALUES ($1,$2,$3,$4,$5,$6)', [p.id, refund, ctx.body.resolution, toCredit ? 'credit' : 'gateway', !toCredit, ctx.user.id]);
      if (toCredit) await db.query('UPDATE passengers SET credit_minor = credit_minor + $2 WHERE user_id = $1', [ride.passenger_id, refund]);
      await db.query("UPDATE payments SET status = 'refunded' WHERE id = $1", [p.id]);
      await db.query("UPDATE rides SET status = 'refunded' WHERE id = $1", [ride.id]);
      await notify(db, ride.passenger_id, 'refund_issued', { amount_minor: refund, currency: ride.currency, destination: toCredit ? 'credit' : 'gateway' }, ride.id);
      announce(db, ride, 'refunded');
    } else {
      const back = p.status === 'succeeded' ? 'payment_completed' : 'payment_pending';
      await db.query('UPDATE rides SET status = $2 WHERE id = $1', [ride.id, back]);
      await notify(db, ride.passenger_id, 'dispute_resolved', { note: ctx.body.resolution }, ride.id);
      announce(db, ride, back);
    }
  }
  await db.query("UPDATE support_tickets SET status = 'resolved', resolution = $2, handled_by = $3, resolved_at = now() WHERE id = $1", [t.id, ctx.body.resolution, ctx.user.id]);
  await audit(db, ctx, 'ticket.resolve', 'support_ticket', t.id, { refund_minor: refund });
  changed(db, 'tickets');
  return { resolved: true, refund_minor: refund };
}));

route({ method: 'get', path: '/admin/enquiries', tag: 'Website', auth: 'admin', permission: 'support.manage', summary: 'Messages from the website, grievances first', query: pageQuery.extend({ status: z.enum(['open', 'resolved']).default('open') }) }, async ({ query }) => {
  const items = await rows(pool, `SELECT id, reference, kind, full_name, email, phone, ride_code, body, status, resolution, created_at, resolved_at FROM enquiries WHERE status = $1
    ORDER BY (kind = 'grievance') DESC, created_at LIMIT $2 OFFSET $3`, [query.status, ...offset(query)]);
  return new Paged(items, { page: query.page, per_page: query.per_page, total: (await one(pool, 'SELECT count(*) AS n FROM enquiries WHERE status = $1', [query.status]))!.n });
});
route({
  method: 'post', path: '/admin/enquiries/:id/resolve', tag: 'Website', auth: 'admin', permission: 'support.manage', summary: 'Answer a message from the website', params: idParams,
  description: '`emailed` is false when no email provider is set up. The sender can still read the answer on the website.',
  body: z.object({ resolution: z.string().trim().min(3).max(4000) }),
}, async (ctx) => {
  const e = await tx(`admin:${ctx.user.id}`, async (db) => {
    const done = await one(db, "UPDATE enquiries SET status = 'resolved', resolution = $2, handled_by = $3, resolved_at = now() WHERE id = $1 AND status = 'open' RETURNING id, reference, email", [ctx.params.id, ctx.body.resolution, ctx.user.id]);
    if (!done) throw notFound('Open message');
    await audit(db, ctx, 'enquiry.resolve', 'enquiry', done.id);
    changed(db, 'tickets');
    return done;
  });
  const recorded = await announceAnswer(e.email, e.reference);
  return { resolved: true, emailed: recorded && !env.DEMO_MODE, email_simulated: recorded && env.DEMO_MODE };
});

route({ method: 'get', path: '/admin/incidents', tag: 'Emergency reporting', auth: 'admin', permission: 'incidents.manage', summary: 'Open and recent incidents' }, async ({ user }) =>
  (await rows(pool, `SELECT i.id, i.kind, i.note, i.status, i.created_at, i.resolved_at, ST_Y(i.position::geometry) AS lat, ST_X(i.position::geometry) AS lng, r.id AS ride_id, r.code AS ride_code, r.status AS ride_status, u.full_name AS reporter, u.phone AS reporter_phone, (i.reporter_id = r.driver_id) AS by_driver
    FROM emergency_incidents i JOIN rides r ON r.id = i.ride_id JOIN users u ON u.id = i.reporter_id ORDER BY (i.status = 'resolved'), (i.kind = 'sos') DESC, i.created_at DESC LIMIT 100`))
    .map((i) => ({ ...i, reporter_phone: maskPhone(i.reporter_phone, user.permissions.has('pii.read') || i.status !== 'resolved') })));
route({ method: 'post', path: '/admin/incidents/:id/status', tag: 'Emergency reporting', auth: 'admin', permission: 'incidents.manage', summary: 'Acknowledge or resolve an incident', params: idParams, body: z.object({ status: z.enum(['acknowledged', 'resolved']), note: z.string().trim().max(500).default('') }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  const i = await one(db, "UPDATE emergency_incidents SET status = $2, handled_by = $3, resolved_at = CASE WHEN $2 = 'resolved' THEN now() END WHERE id = $1 AND status <> 'resolved' RETURNING id", [ctx.params.id, ctx.body.status, ctx.user.id]);
  if (!i) throw notFound('Open incident');
  await audit(db, ctx, `incident.${ctx.body.status}`, 'incident', i.id, { note: ctx.body.note });
  changed(db, 'incidents');
  return { status: ctx.body.status };
}));

// ---------- Payouts ----------
route({ method: 'get', path: '/admin/payouts', tag: 'Driver payouts', auth: 'admin', permission: 'finance.read', summary: 'Driver withdrawals' }, async () =>
  rows(pool, `SELECT p.*, u.full_name AS driver_name FROM driver_payouts p JOIN users u ON u.id = p.driver_id ORDER BY (p.status = 'requested') DESC, p.created_at DESC LIMIT 200`));
route({ method: 'post', path: '/admin/payouts/:id/decision', tag: 'Driver payouts', auth: 'admin', permission: 'payouts.manage', summary: 'Pay or reject a withdrawal', description: 'Demo mode marks the payout as simulated. No money moves.', params: idParams, body: z.object({ decision: z.enum(['paid', 'rejected']) }) }, async (ctx) => tx(`admin:${ctx.user.id}`, async (db) => {
  if (!env.DEMO_MODE && env.NODE_ENV !== 'test' && ctx.body.decision === 'paid') throw conflict('PAYOUTS_NOT_CONFIGURED', 'No payout provider is set up for this environment.');
  const p = await one(db, "UPDATE driver_payouts SET status = $2, handled_by = $3, settled_at = now() WHERE id = $1 AND status = 'requested' RETURNING *", [ctx.params.id, ctx.body.decision, ctx.user.id]);
  if (!p) throw notFound('Open withdrawal');
  if (ctx.body.decision === 'rejected') await db.query("INSERT INTO driver_earnings (driver_id, payout_id, kind, amount_minor, currency) VALUES ($1,$2,'adjustment',$3,$4)", [p.driver_id, p.id, p.amount_minor, p.currency]);
  await notify(db, p.driver_id, ctx.body.decision === 'paid' ? 'payout_paid' : 'payout_rejected', { amount_minor: p.amount_minor, currency: p.currency });
  await audit(db, ctx, `payout.${ctx.body.decision}`, 'driver_payout', p.id, { amount_minor: p.amount_minor });
  return { status: ctx.body.decision };
}));

// ---------- Audit ----------
route({ method: 'get', path: '/admin/audit', tag: 'Administration', auth: 'admin', permission: 'audit.read', summary: 'Who did what, and when', query: pageQuery }, async ({ query }) => {
  const items = await rows(pool, 'SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, host(a.ip) AS ip, a.created_at, u.full_name AS actor FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT $1 OFFSET $2', [...offset(query)]);
  return new Paged(items, { ...query, total: (await one(pool, 'SELECT count(*) AS n FROM audit_logs'))!.n });
});
