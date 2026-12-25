import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { env, isUniqueViolation, locationSchema, one, pool, recordLocation, rows, tx, type Db } from '@navuka/config';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { saveFile, upload } from '../lib/files.ts';
import { idParams, pageQuery, Paged, route } from '../lib/route.ts';
import { acceptOffer, cancelByDriver, completeRide, confirmCash, listRides, markArrived, rejectOffer, rideView, startRide, verifyRideOtp } from '../domain/rides.ts';

const LIVE = "('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress')";

// ---------- Registration ----------
route({ method: 'get', path: '/driver/registration-options', tag: 'Driver onboarding', auth: 'driver', summary: 'Cities, vehicle types and documents to choose from' }, async ({ user }) => {
  const country = (await one(pool, 'SELECT country_code FROM users WHERE id = $1', [user.id]))!.country_code;
  return {
    cities: await rows(pool, `SELECT c.id, c.name, (SELECT jsonb_agg(jsonb_build_object('code', v.code, 'name', v.name) ORDER BY v.sort_order)
      FROM city_categories cc JOIN vehicle_categories v ON v.code = cc.category_code WHERE cc.city_id = c.id AND cc.is_enabled) AS categories FROM cities c WHERE c.is_active AND c.country_code = $1 ORDER BY c.name`, [country]),
    documents: await rows(pool, 'SELECT code, name, is_mandatory, requires_expiry FROM document_types WHERE country_code = $1 ORDER BY is_mandatory DESC, name', [country]),
  };
});

route({
  method: 'put', path: '/driver/registration', tag: 'Driver onboarding', auth: 'driver', summary: 'Submit your details and vehicle',
  description: 'Changing the vehicle sends the driver back for approval.',
  body: z.object({
    full_name: z.string().trim().min(2).max(80), city_id: z.uuid(),
    vehicle: z.object({
      registration_no: z.string().trim().toUpperCase().transform((v) => v.replace(/[\s-]/g, '')).pipe(z.string().regex(/^[A-Z0-9]{5,12}$/, 'Enter the number on the registration plate.')),
      make: z.string().trim().min(1).max(40), model: z.string().trim().min(1).max(40), colour: z.string().trim().min(1).max(30),
      is_electric: z.boolean().default(false), categories: z.array(z.string()).min(1).max(5), permit_expires_on: z.iso.date().optional(),
    }),
  }),
}, async ({ user, body }) => {
  try {
    return await tx(`driver:${user.id}`, async (db) => {
      if (await one(db, `SELECT 1 AS x FROM rides WHERE driver_id = $1 AND status IN ${LIVE}`, [user.id])) throw conflict('RIDE_OPEN', 'Finish your ride before changing your details.');
      const allowed = await rows(db, 'SELECT category_code FROM city_categories WHERE city_id = $1 AND is_enabled AND category_code = ANY($2)', [body.city_id, body.vehicle.categories]);
      if (allowed.length !== new Set(body.vehicle.categories).size) throw badRequest('CATEGORY_CLOSED', 'One of these vehicle types is not available in this city.');
      await db.query('UPDATE users SET full_name = $2 WHERE id = $1', [user.id, body.full_name]);
      await db.query(`INSERT INTO drivers (user_id, city_id) VALUES ($1,$2)
        ON CONFLICT (user_id) DO UPDATE SET city_id = EXCLUDED.city_id, is_online = false,
          verification_status = CASE WHEN drivers.verification_status = 'suspended' THEN 'suspended'::verification_status ELSE 'incomplete' END`, [user.id, body.city_id]);
      const v = body.vehicle;
      await db.query('UPDATE vehicles SET is_active = false WHERE driver_id = $1 AND registration_no <> $2', [user.id, v.registration_no]);
      const saved = await one(db, `INSERT INTO vehicles (driver_id, registration_no, make, model, colour, is_electric, permit_expires_on) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (registration_no) DO UPDATE SET make = EXCLUDED.make, model = EXCLUDED.model, colour = EXCLUDED.colour, is_electric = EXCLUDED.is_electric,
          permit_expires_on = EXCLUDED.permit_expires_on, status = 'pending', is_active = true WHERE vehicles.driver_id = EXCLUDED.driver_id RETURNING id`,
        [user.id, v.registration_no, v.make, v.model, v.colour, v.is_electric, v.permit_expires_on ?? null]);
      if (!saved) throw conflict('VEHICLE_REGISTERED', 'This vehicle is already registered to another driver.');
      await db.query('DELETE FROM vehicle_category_links WHERE vehicle_id = $1', [saved.id]);
      for (const c of new Set(v.categories)) await db.query('INSERT INTO vehicle_category_links VALUES ($1,$2)', [saved.id, c]);
      await submitIfComplete(db, user.id);
      return { saved: true };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('VEHICLE_REGISTERED', 'This vehicle is already registered.');
    throw err;
  }
});

/** The application goes to the review queue once every mandatory document has been uploaded. */
async function submitIfComplete(db: Db, driverId: string): Promise<void> {
  await db.query(`UPDATE drivers d SET verification_status = 'pending' WHERE d.user_id = $1 AND d.verification_status IN ('incomplete','rejected')
    AND EXISTS (SELECT 1 FROM vehicles v WHERE v.driver_id = d.user_id AND v.is_active)
    AND NOT EXISTS (SELECT 1 FROM cities c JOIN document_types t ON t.country_code = c.country_code AND t.is_mandatory
      WHERE c.id = d.city_id AND NOT EXISTS (SELECT 1 FROM driver_documents x WHERE x.driver_id = d.user_id AND x.type_code = t.code AND x.is_current AND x.status <> 'rejected'))`, [driverId]);
}

route({
  method: 'post', path: '/driver/documents', tag: 'Driver onboarding', auth: 'driver', status: 201, summary: 'Upload a document as JPG, PNG or PDF, up to 5 MB', upload: 'file', before: [upload.single('file')],
  description: 'Only the last four characters of the document number are kept.',
  body: z.object({ type: z.string().max(40), number: z.string().trim().max(40).optional(), expires_on: z.iso.date().optional() }),
}, async ({ user, body, req }) => {
  const file = req.file;
  if (!file) throw badRequest('FILE_MISSING', 'Choose a file to upload.');
  const type = await one(pool, `SELECT t.* FROM drivers d JOIN cities c ON c.id = d.city_id JOIN document_types t ON t.country_code = c.country_code AND t.code = $2 WHERE d.user_id = $1`, [user.id, body.type]);
  if (!type) throw badRequest('DOCUMENT_TYPE', 'Save your details first, then choose a listed document.');
  if (type.requires_expiry && !body.expires_on) throw badRequest('EXPIRY_NEEDED', 'Enter the expiry date.');
  if (body.expires_on && body.expires_on < new Date().toISOString().slice(0, 10)) throw badRequest('DOCUMENT_EXPIRED', 'This document has expired.');
  const saved = await saveFile(file.buffer);
  return tx(`driver:${user.id}`, async (db) => {
    await db.query('SELECT 1 FROM drivers WHERE user_id = $1 FOR UPDATE', [user.id]);
    // A renewal waits as pending and takes the driver offline only if the old document was needed and is now replaced.
    await db.query('UPDATE driver_documents SET is_current = false WHERE driver_id = $1 AND type_code = $2 AND is_current', [user.id, body.type]);
    const d = await one(db, `INSERT INTO driver_documents (driver_id, country_code, type_code, storage_key, mime_type, number_last4, expires_on) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, status`,
      [user.id, type.country_code, body.type, saved.key, saved.mime, body.number?.slice(-4) ?? null, body.expires_on ?? null]);
    await submitIfComplete(db, user.id);
    return d;
  });
});

route({
  method: 'put', path: '/driver/payout-account', tag: 'Driver earnings', auth: 'driver', summary: 'Link a payout account',
  description: 'Bank details belong with the payout provider and never reach this API. Demo mode links a simulated account.',
}, async ({ user }) => {
  if (!env.DEMO_MODE && env.NODE_ENV !== 'test') throw conflict('PAYOUTS_NOT_CONFIGURED', 'No payout provider is set up for this environment.');
  const d = await one(pool, 'UPDATE drivers SET payout_account_ref = coalesce(payout_account_ref, $2) WHERE user_id = $1 RETURNING payout_account_ref', [user.id, `sim_acct_${randomUUID().slice(0, 8)}`]);
  if (!d) throw notFound('Driver');
  return { linked: true, simulated: true };
});

// ---------- Dashboard ----------
route({ method: 'get', path: '/driver/me', tag: 'Driver', auth: 'driver', summary: 'Status, vehicle, documents, live ride and today at a glance' }, async ({ user }) => {
  const d = await one(pool, `SELECT u.full_name, u.phone, d.verification_status, d.status_note, d.is_online, c.id AS city_id, c.name AS city, co.currency, co.emergency_number, (d.payout_account_ref IS NOT NULL) AS payout_linked,
      CASE WHEN d.rating_count > 0 THEN round(d.rating_sum::numeric / d.rating_count, 1) END AS rating, driver_missing_requirements(d.user_id) AS missing,
      (SELECT jsonb_build_object('registration_no', v.registration_no, 'make', v.make, 'model', v.model, 'colour', v.colour, 'is_electric', v.is_electric, 'status', v.status, 'permit_expires_on', v.permit_expires_on,
        'categories', (SELECT jsonb_agg(l.category_code) FROM vehicle_category_links l WHERE l.vehicle_id = v.id)) FROM vehicles v WHERE v.driver_id = d.user_id AND v.is_active) AS vehicle,
      (SELECT jsonb_build_object('lat', ST_Y(l.position::geometry), 'lng', ST_X(l.position::geometry)) FROM driver_locations l WHERE l.driver_id = d.user_id) AS location,
      jsonb_build_object('lat', ST_Y(c.center::geometry), 'lng', ST_X(c.center::geometry)) AS city_center
    FROM users u LEFT JOIN drivers d ON d.user_id = u.id LEFT JOIN cities c ON c.id = d.city_id LEFT JOIN countries co ON co.code = c.country_code WHERE u.id = $1`, [user.id]);
  if (!d!.verification_status) return { registered: false, full_name: d!.full_name, phone: d!.phone, demo_mode: env.DEMO_MODE };
  const documents = await rows(pool, `SELECT t.code, t.name, t.is_mandatory, t.requires_expiry, x.status, x.review_note, x.expires_on, x.number_last4
    FROM document_types t JOIN cities c ON c.country_code = t.country_code LEFT JOIN driver_documents x ON x.driver_id = $1 AND x.type_code = t.code AND x.is_current
    WHERE c.id = $2 ORDER BY t.is_mandatory DESC, t.name`, [user.id, d!.city_id]);
  const live = await one(pool, `SELECT id FROM rides WHERE driver_id = $1 AND (status IN ${LIVE} OR (status = 'payment_pending' AND payment_method = 'cash')) ORDER BY (status <> 'payment_pending') DESC, created_at DESC LIMIT 1`, [user.id]);
  return { registered: true, ...d, documents, live_ride: live ? await rideView(pool, live.id, 'driver', user.id) : null, demo_mode: env.DEMO_MODE };
});

route({
  method: 'put', path: '/driver/online', tag: 'Driver', auth: 'driver', summary: 'Go online or offline',
  body: z.object({ online: z.boolean(), location: locationSchema.optional() }),
}, async ({ user, body }) => {
  if (!body.online) {
    if (await one(pool, `SELECT 1 AS x FROM rides WHERE driver_id = $1 AND status IN ${LIVE}`, [user.id])) throw conflict('RIDE_OPEN', 'Finish your ride before going offline.');
    await tx(`driver:${user.id}`, async (db) => {
      await db.query('UPDATE drivers SET is_online = false WHERE user_id = $1', [user.id]);
      await db.query("UPDATE ride_offers SET status = 'rejected', responded_at = now() WHERE driver_id = $1 AND status = 'pending'", [user.id]);
    });
    return { online: false };
  }
  const d = await one(pool, 'SELECT verification_status, driver_missing_requirements(user_id) AS missing FROM drivers WHERE user_id = $1', [user.id]);
  if (!d || d.verification_status !== 'approved' || d.missing.length) {
    throw conflict('NOT_VERIFIED', 'Your account needs approval and current documents before you can go online.', { verification_status: d?.verification_status ?? 'incomplete', missing: d?.missing ?? [] });
  }
  if (!body.location) throw badRequest('LOCATION_NEEDED', 'Turn on location to go online.');
  await pool.query('UPDATE drivers SET is_online = true WHERE user_id = $1', [user.id]);
  await recordLocation(user.id, body.location);
  return { online: true };
});

route({
  method: 'post', path: '/driver/location', tag: 'Ride tracking', auth: 'driver', summary: 'Send a position when the live connection is down', body: locationSchema,
}, async ({ user, body }) => ({ accepted: await recordLocation(user.id, body) }));

// ---------- Requests and trips ----------
route({ method: 'get', path: '/driver/offers', tag: 'Ride matching', auth: 'driver', summary: 'Ride requests waiting for your answer' }, async ({ user }) =>
  rows(pool, `SELECT o.id, o.ride_id, o.distance_metres AS pickup_distance_metres, o.eta_seconds AS pickup_eta_seconds, o.expires_at, extract(epoch FROM o.expires_at - now())::float AS seconds_left,
      r.category_code, vc.name AS category_name, r.pickup_address, ST_Y(r.pickup::geometry) AS pickup_lat, ST_X(r.pickup::geometry) AS pickup_lng, r.dropoff_address, r.distance_metres, r.duration_seconds, r.currency,
      r.payment_method, (r.fare->>'driver_gross_minor')::int - (r.fare->>'commission_minor')::int AS net_minor, (r.parcel IS NOT NULL) AS is_parcel, r.is_demo
    FROM ride_offers o JOIN rides r ON r.id = o.ride_id JOIN vehicle_categories vc ON vc.code = r.category_code
    WHERE o.driver_id = $1 AND o.status = 'pending' AND o.expires_at > now() AND r.status = 'searching'`, [user.id]));
route({ method: 'post', path: '/driver/offers/:id/accept', tag: 'Ride matching', auth: 'driver', summary: 'Accept a request. Exactly one driver can succeed.', params: idParams }, async ({ user, params }) =>
  rideView(pool, await acceptOffer(params.id, user.id), 'driver', user.id));
route({ method: 'post', path: '/driver/offers/:id/reject', tag: 'Ride matching', auth: 'driver', summary: 'Decline a request', params: idParams }, async ({ user, params }) => { await rejectOffer(params.id, user.id); });

route({ method: 'get', path: '/driver/rides', tag: 'Driver', auth: 'driver', summary: 'Your trips', query: pageQuery }, async ({ user, query }) => {
  const { items, total } = await listRides(pool, 'driver', 'r.driver_id = $1', [user.id], query.per_page, (query.page - 1) * query.per_page);
  return new Paged(items, { ...query, total });
});
route({ method: 'get', path: '/driver/rides/:id', tag: 'Driver', auth: 'driver', summary: 'One of your trips', params: idParams }, async ({ user, params }) => rideView(pool, params.id, 'driver', user.id));

const step = (path: string, summary: string, act: (rideId: string, driverId: string) => Promise<unknown>) =>
  route({ method: 'post', path: `/driver/rides/:id/${path}`, tag: 'Ride tracking', auth: 'driver', summary, params: idParams }, async ({ user, params }) => {
    await act(params.id, user.id);
    return rideView(pool, params.id, 'driver', user.id);
  });
step('arrive', 'Mark arrival at the pickup point', markArrived);
step('start', 'Start the trip after the code is verified', startRide);
step('complete', 'Finish the trip and fix the final fare', completeRide);
step('confirm-cash', 'Confirm that the passenger paid in cash', confirmCash);
route({ method: 'post', path: '/driver/rides/:id/verify-otp', tag: 'Ride tracking', auth: 'driver', summary: 'Check the code the passenger reads out', params: idParams, body: z.object({ otp: z.string().regex(/^\d{4}$/) }) }, async ({ user, params, body }) => {
  if (!(await verifyRideOtp(params.id, user.id, body.otp))) throw badRequest('OTP_WRONG', 'That is not the code. Ask the passenger to read it again.');
  return rideView(pool, params.id, 'driver', user.id);
});
route({
  method: 'post', path: '/driver/rides/:id/cancel', tag: 'Driver', auth: 'driver', summary: 'Give up a ride. We look for another driver.', params: idParams,
  description: '`passenger_no_show` ends the ride, and is allowed five minutes after arrival.',
  body: z.object({ reason: z.enum(['vehicle_problem', 'cannot_reach_pickup', 'personal_emergency', 'passenger_no_show', 'other']) }),
}, async ({ user, params, body }) => { await cancelByDriver(params.id, user.id, body.reason); });

// ---------- Earnings ----------
route({ method: 'get', path: '/driver/earnings', tag: 'Driver earnings', auth: 'driver', summary: 'Earnings today, this week and this month, daily totals and balance' }, async ({ user }) => {
  const d = await one(pool, 'SELECT c.timezone, co.currency FROM drivers d JOIN cities c ON c.id = d.city_id JOIN countries co ON co.code = c.country_code WHERE d.user_id = $1', [user.id]);
  if (!d) throw notFound('Driver');
  const EARNED = "kind IN ('fare','commission','cancellation_fee','bonus')";
  const totals = await one(pool, `SELECT
      coalesce(sum(amount_minor) FILTER (WHERE ${EARNED} AND created_at >= date_trunc('day', now(), $2)), 0) AS today_minor,
      coalesce(sum(amount_minor) FILTER (WHERE ${EARNED} AND created_at >= date_trunc('week', now(), $2)), 0) AS week_minor,
      coalesce(sum(amount_minor) FILTER (WHERE ${EARNED} AND created_at >= date_trunc('month', now(), $2)), 0) AS month_minor,
      count(*) FILTER (WHERE kind = 'fare' AND created_at >= date_trunc('day', now(), $2)) AS trips_today,
      count(*) FILTER (WHERE kind = 'fare') AS trips_total,
      coalesce(sum(amount_minor), 0) AS balance_minor FROM driver_earnings WHERE driver_id = $1`, [user.id, d.timezone]);
  const daily = await rows(pool, `SELECT to_char(g, 'YYYY-MM-DD') AS day, coalesce((SELECT sum(amount_minor) FROM driver_earnings e WHERE e.driver_id = $1 AND ${EARNED} AND (e.created_at AT TIME ZONE $2)::date = g::date), 0) AS net_minor
    FROM generate_series((now() AT TIME ZONE $2)::date - 6, (now() AT TIME ZONE $2)::date, interval '1 day') g ORDER BY g`, [user.id, d.timezone]);
  const open = await one(pool, "SELECT id, amount_minor, created_at FROM driver_payouts WHERE driver_id = $1 AND status = 'requested'", [user.id]);
  return { currency: d.currency, ...totals, daily, open_payout: open ?? null };
});
route({ method: 'get', path: '/driver/transactions', tag: 'Driver earnings', auth: 'driver', summary: 'Every ledger entry, newest first', query: pageQuery }, async ({ user, query }) => {
  const items = await rows(pool, `SELECT e.id, e.kind, e.amount_minor, e.currency, e.created_at, e.ride_id, r.code FROM driver_earnings e LEFT JOIN rides r ON r.id = e.ride_id WHERE e.driver_id = $1 ORDER BY e.id DESC LIMIT $2 OFFSET $3`, [user.id, query.per_page, (query.page - 1) * query.per_page]);
  return new Paged(items, { ...query, total: (await one(pool, 'SELECT count(*) AS n FROM driver_earnings WHERE driver_id = $1', [user.id]))!.n });
});
route({ method: 'post', path: '/driver/payouts', tag: 'Driver payouts', auth: 'driver', status: 201, summary: 'Withdraw your whole balance' }, async ({ user }) => tx(`driver:${user.id}`, async (db) => {
  const d = await one(db, 'SELECT d.payout_account_ref, co.currency FROM drivers d JOIN cities c ON c.id = d.city_id JOIN countries co ON co.code = c.country_code WHERE d.user_id = $1 FOR UPDATE OF d', [user.id]);
  if (!d) throw notFound('Driver');
  if (!d.payout_account_ref) throw conflict('NO_PAYOUT_ACCOUNT', 'Link a payout account first.');
  if (await one(db, "SELECT 1 AS x FROM driver_payouts WHERE driver_id = $1 AND status = 'requested'", [user.id])) throw conflict('PAYOUT_OPEN', 'You already have a withdrawal in progress.');
  const balance = (await one(db, 'SELECT coalesce(sum(amount_minor),0) AS b FROM driver_earnings WHERE driver_id = $1', [user.id]))!.b;
  if (balance < 10_000) throw conflict('BALANCE_TOO_LOW', 'You need a balance of at least 100 to withdraw.');
  // The amount leaves the balance now and comes back if finance rejects the request.
  const p = (await one(db, 'INSERT INTO driver_payouts (driver_id, amount_minor, currency, is_simulated) VALUES ($1,$2,$3,$4) RETURNING id, amount_minor, status', [user.id, balance, d.currency, env.DEMO_MODE]))!;
  await db.query("INSERT INTO driver_earnings (driver_id, payout_id, kind, amount_minor, currency) VALUES ($1,$2,'payout',$3,$4)", [user.id, p.id, -balance, d.currency]);
  return p;
}));
