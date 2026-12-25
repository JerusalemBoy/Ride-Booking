import { z } from 'zod';
import { env, isUniqueViolation, one, pool, publish, randomToken, rows, sha256, tx } from '@navuka/config';
import { DRIVER_LIVE_STATUSES, EVENTS, rooms } from '@navuka/shared';
import { conflict, notFound } from '../lib/errors.ts';
import { idParams, pageQuery, Paged, route } from '../lib/route.ts';
import { maps } from '../domain/maps.ts';
import { cityAt, createQuote } from '../domain/quotes.ts';
import { announce, bookRide, cancelByPassenger, cancellationPreview, listRides, lockRide, rideView } from '../domain/rides.ts';
import { startCheckout } from '../domain/payments.ts';
import { sendMessage } from '../domain/notify.ts';

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);
const stop = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), address: z.string().trim().min(1).max(300) });

// ---------- Maps ----------
route({ method: 'get', path: '/service-area', tag: 'Maps', auth: null, summary: 'The city that serves a point, with its boundary', query: z.object({ lat, lng }) }, async ({ query }) => {
  const city = await cityAt(query);
  if (!city) return { served: false, city: null };
  const c = await one(pool, `SELECT c.id, c.name, c.slug, ST_AsGeoJSON(a.boundary)::jsonb AS boundary FROM cities c JOIN service_areas a ON a.city_id = c.id AND a.is_active WHERE c.id = $1 LIMIT 1`, [city.id]);
  return { served: true, city: { ...c, currency: city.currency } };
});
route({ method: 'get', path: '/places/search', tag: 'Maps', auth: 'passenger', summary: 'Find a place by name', query: z.object({ q: z.string().trim().min(2).max(100), lat, lng }) }, async ({ query }) => {
  const city = await cityAt(query) ?? await one(pool, 'SELECT id FROM cities WHERE is_active ORDER BY center <-> ST_MakePoint($2,$1)::geography LIMIT 1', [query.lat, query.lng]);
  return city ? maps().search(city.id, query.q) : [];
});
route({ method: 'get', path: '/places/reverse', tag: 'Maps', auth: 'passenger', summary: 'Name the place at a point', query: z.object({ lat, lng }) }, async ({ query }) => maps().reverse(query));
route({ method: 'get', path: '/drivers/nearby', tag: 'Ride matching', auth: 'passenger', summary: 'Free vehicles near a point, without identities', query: z.object({ lat, lng }) }, async ({ query }) =>
  rows(pool, `SELECT round(ST_Y(dl.position::geometry)::numeric, 4) AS lat, round(ST_X(dl.position::geometry)::numeric, 4) AS lng, coalesce(dl.heading, 0) AS heading,
      (SELECT min(l.category_code) FROM vehicle_category_links l JOIN vehicle_categories c ON c.code = l.category_code WHERE l.vehicle_id = v.id AND c.service = 'ride') AS category, dl.is_simulated AS simulated
    FROM driver_locations dl JOIN drivers d ON d.user_id = dl.driver_id AND d.is_online JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active
    WHERE ST_DWithin(dl.position, ST_MakePoint($2,$1)::geography, 4000) AND dl.updated_at > now() - make_interval(secs => $3)
      AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.driver_id = d.user_id AND r.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress'))
    ORDER BY dl.position <-> ST_MakePoint($2,$1)::geography LIMIT 30`, [query.lat, query.lng, env.LOCATION_FRESH_SECONDS]));

// ---------- Fares and booking ----------
route({
  method: 'post', path: '/quotes', tag: 'Fare estimation', auth: 'passenger', status: 201, summary: 'Price a trip for every available vehicle type',
  description: 'The quote is held for 10 minutes. Booking refers to it by id, so the app never sends a price.',
  body: z.object({ stops: z.array(stop).min(2).max(5), scheduled_for: z.iso.datetime().optional(), promo_code: z.string().trim().min(2).max(30).optional() }),
}, async ({ user, body }) => createQuote(user.id, body));

route({ method: 'get', path: '/promotions', tag: 'Promotions', auth: 'passenger', summary: 'Offers you can use now' }, async ({ user }) =>
  rows(pool, `SELECT p.code, p.title, p.percent_bps, p.flat_minor, p.max_discount_minor, p.min_fare_minor, p.first_ride_only, p.ends_at, co.currency
    FROM promotions p JOIN users u ON u.id = $1 AND u.country_code = p.country_code JOIN countries co ON co.code = p.country_code
    WHERE p.is_active AND p.starts_at <= now() AND p.ends_at > now()
      AND (SELECT count(*) FROM rides r WHERE r.promotion_id = p.id AND r.passenger_id = $1 AND r.status <> 'cancelled') < p.per_user_limit
      AND NOT (p.first_ride_only AND EXISTS (SELECT 1 FROM rides r WHERE r.passenger_id = $1 AND r.status <> 'cancelled'))
    ORDER BY p.ends_at`, [user.id]));

route({
  method: 'post', path: '/rides', tag: 'Ride booking', auth: 'passenger', status: 201, summary: 'Book a ride from a quote',
  description: 'Safe to retry: the same quote always returns the same ride.',
  body: z.object({
    quote_id: z.uuid(), category: z.string().max(40), payment_method: z.enum(['cash', 'upi', 'card', 'wallet']),
    parcel: z.object({ recipient_name: z.string().trim().min(1).max(80), recipient_phone: z.string().trim().min(7).max(20), description: z.string().trim().min(1).max(200) }).optional(),
  }),
}, async ({ user, body }) => rideView(pool, await bookRide(user.id, body), 'passenger', user.id));

const scopes = {
  upcoming: "r.status = 'requested'",
  active: "r.status IN ('searching','driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress','payment_pending')",
  completed: "r.status IN ('completed','payment_completed','disputed','refunded')",
  cancelled: "r.status = 'cancelled'",
};
route({
  method: 'get', path: '/rides', tag: 'Ride booking', auth: 'passenger', summary: 'Your rides',
  query: pageQuery.extend({ scope: z.enum(['upcoming', 'active', 'completed', 'cancelled']) }),
}, async ({ user, query }) => {
  const { items, total } = await listRides(pool, 'passenger', `r.passenger_id = $1 AND ${scopes[query.scope]}`, [user.id], query.per_page, (query.page - 1) * query.per_page);
  return new Paged(items, { page: query.page, per_page: query.per_page, total });
});
route({ method: 'get', path: '/rides/:id', tag: 'Ride tracking', auth: 'passenger', summary: 'One ride, with its live driver position and status history', params: idParams }, async ({ user, params }) => rideView(pool, params.id, 'passenger', user.id));
route({ method: 'get', path: '/rides/:id/cancellation', tag: 'Ride booking', auth: 'passenger', summary: 'What cancelling would cost now', params: idParams }, async ({ user, params }) => cancellationPreview(pool, params.id, user.id));
route({
  method: 'post', path: '/rides/:id/cancel', tag: 'Ride booking', auth: 'passenger', summary: 'Cancel a ride', params: idParams,
  description: '`accepted_fee_minor` is the fee the passenger was shown. If a higher one now applies, the call returns CANCELLATION_FEE_CHANGED and cancels nothing.',
  body: z.object({ reason: z.string().trim().min(1).max(200), accepted_fee_minor: z.number().int().min(0).default(0) }),
}, async ({ user, params, body }) => {
  await cancelByPassenger(params.id, user.id, body.reason, body.accepted_fee_minor);
  return rideView(pool, params.id, 'passenger', user.id);
});

// ---------- Payments ----------
route({ method: 'get', path: '/payments', tag: 'Payments', auth: 'passenger', summary: 'Your payments', query: pageQuery }, async ({ user, query }) => {
  const items = await rows(pool, `SELECT p.id, p.ride_id, r.code, r.pickup_address, r.dropoff_address, p.method, p.amount_minor, p.currency, p.status, p.paid_at, p.created_at
    FROM payments p JOIN rides r ON r.id = p.ride_id WHERE p.passenger_id = $1 ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`, [user.id, query.per_page, (query.page - 1) * query.per_page]);
  return new Paged(items, { ...query, total: (await one(pool, 'SELECT count(*) AS n FROM payments WHERE passenger_id = $1', [user.id]))!.n });
});
route({ method: 'post', path: '/payments/:id/checkout', tag: 'Payments', auth: 'passenger', status: 201, summary: 'Start or retry an online payment', params: idParams }, async ({ user, params }) => startCheckout(pool, params.id, user.id));
route({
  method: 'post', path: '/payments/:id/switch-to-cash', tag: 'Payments', auth: 'passenger', summary: 'Pay the driver in cash when an online payment fails', params: idParams,
}, async ({ user, params }) => tx(`passenger:${user.id}`, async (db) => {
  const p = await one(db, "SELECT * FROM payments WHERE id = $1 AND passenger_id = $2 AND status = 'pending' FOR UPDATE", [params.id, user.id]);
  if (!p) throw notFound('Open payment');
  await db.query("UPDATE payments SET method = 'cash' WHERE id = $1", [p.id]);
  const ride = await one(db, "UPDATE rides SET payment_method = 'cash' WHERE id = $1 RETURNING *", [p.ride_id]);
  announce(db, ride!, ride!.status);
  return { method: 'cash' };
}));

// ---------- After the trip ----------
route({
  method: 'post', path: '/rides/:id/dispute', tag: 'Refunds', auth: 'passenger', status: 201, summary: 'Dispute a fare or ask for a refund', params: idParams,
  body: z.object({ subject: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000) }),
}, async ({ user, params, body }) => tx(`passenger:${user.id}`, async (db) => {
  const ride = await lockRide(db, params.id);
  if (!ride || ride.passenger_id !== user.id) throw notFound('Ride');
  if (!['payment_completed', 'payment_pending'].includes(ride.status)) throw conflict('CANNOT_DISPUTE', 'This ride cannot be disputed now.');
  await db.query("UPDATE rides SET status = 'disputed' WHERE id = $1", [ride.id]);
  const t = await one(db, "INSERT INTO support_tickets (user_id, ride_id, kind, subject, body) VALUES ($1,$2,'dispute',$3,$4) RETURNING id", [user.id, ride.id, body.subject, body.body]);
  announce(db, ride, 'disputed');
  return t;
}));

route({
  method: 'post', path: '/rides/:id/rating', tag: 'Ratings', auth: 'any', status: 201, summary: 'Rate the other person on a finished ride', params: idParams,
  body: z.object({ stars: z.number().int().min(1).max(5), review: z.string().trim().max(1000).optional() }),
}, async ({ user, params, body }) => {
  try {
    return await tx('user', async (db) => {
      const r = await one(db, "SELECT * FROM rides WHERE id = $1 AND (passenger_id = $2 OR driver_id = $2) AND status IN ('completed','payment_pending','payment_completed','disputed','refunded')", [params.id, user.id]);
      if (!r) throw notFound('Finished ride');
      const byPassenger = r.passenger_id === user.id;
      const ratee = byPassenger ? r.driver_id : r.passenger_id;
      await db.query('INSERT INTO ratings (ride_id, rater_id, ratee_id, stars) VALUES ($1,$2,$3,$4)', [r.id, user.id, ratee, body.stars]);
      if (body.review) await db.query('INSERT INTO reviews (ride_id, rater_id, body) VALUES ($1,$2,$3)', [r.id, user.id, body.review]);
      await db.query(`UPDATE ${byPassenger ? 'drivers' : 'passengers'} SET rating_sum = rating_sum + $2, rating_count = rating_count + 1 WHERE user_id = $1`, [ratee, body.stars]);
      return { stars: body.stars };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('ALREADY_RATED', 'You have already rated this ride.');
    throw err;
  }
});

// ---------- Messages between passenger and driver ----------
const party = async (rideId: string, userId: string) => {
  const r = await one(pool, 'SELECT id, status, passenger_id, driver_id FROM rides WHERE id = $1 AND (passenger_id = $2 OR driver_id = $2)', [rideId, userId]);
  if (!r) throw notFound('Ride');
  return r;
};
route({ method: 'get', path: '/rides/:id/messages', tag: 'Ride tracking', auth: 'any', summary: 'Messages on a ride', params: idParams }, async ({ user, params }) => {
  await party(params.id, user.id);
  return rows(pool, 'SELECT id, body, created_at, sender_id = $2 AS mine FROM ride_messages WHERE ride_id = $1 ORDER BY id LIMIT 500', [params.id, user.id]);
});
route({ method: 'post', path: '/rides/:id/messages', tag: 'Ride tracking', auth: 'any', status: 201, summary: 'Send a message without sharing a phone number', params: idParams, body: z.object({ body: z.string().trim().min(1).max(500) }) }, async ({ user, params, body }) => {
  const r = await party(params.id, user.id);
  if (!DRIVER_LIVE_STATUSES.includes(r.status)) throw conflict('CHAT_CLOSED', 'Messages are open only while the ride is under way.');
  const m = await one(pool, 'INSERT INTO ride_messages (ride_id, sender_id, body) VALUES ($1,$2,$3) RETURNING id, body, created_at', [r.id, user.id, body.body]);
  await publish([rooms.user(r.passenger_id), rooms.user(r.driver_id)], EVENTS.rideMessage, { ride_id: r.id, id: m!.id });
  return { ...m, mine: true };
});

// ---------- Safety ----------
route({
  method: 'post', path: '/rides/:id/incidents', tag: 'Emergency reporting', auth: 'any', status: 201, summary: 'Raise an SOS or report a problem on a ride', params: idParams,
  description: 'Alerts the Navuka support dashboard. It does not contact the police, an ambulance or any other emergency service. The response lists what was actually done.',
  body: z.object({ kind: z.enum(['sos', 'suspicious_activity', 'accident', 'other']), note: z.string().trim().max(1000).default(''), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }),
}, async ({ user, params, body }) => {
  const r = await party(params.id, user.id);
  return tx('user', async (db) => {
    const incident = await one(db, `INSERT INTO emergency_incidents (ride_id, reporter_id, kind, note, position)
      VALUES ($1,$2,$3,$4, CASE WHEN $5::float8 IS NOT NULL AND $6::float8 IS NOT NULL THEN ST_MakePoint($6,$5)::geography END) RETURNING id`, [r.id, user.id, body.kind, body.note, body.lat ?? null, body.lng ?? null]);
    const contacts = body.kind === 'sos' ? await rows(db, 'SELECT full_name, phone FROM emergency_contacts WHERE user_id = $1', [user.id]) : [];
    let notified = 0;
    for (const c of contacts) {
      // The alert to support must go through even if the message provider is down or missing.
      try { await sendMessage(pool, 'sms', c.phone, 'Navuka: your contact raised an SOS during a ride. Please call them.'); notified++; } catch { /* reported below through the count */ }
    }
    db.after(() => publish([rooms.admin], EVENTS.adminChanged, { topic: 'incidents' }));
    const country = await one(db, 'SELECT co.emergency_number FROM users u JOIN countries co ON co.code = u.country_code WHERE u.id = $1', [user.id]);
    return {
      id: incident!.id,
      support_alerted: true,
      contacts_messaged: env.DEMO_MODE ? 0 : notified,
      contacts_simulated: env.DEMO_MODE ? notified : 0,
      emergency_services_contacted: false,
      emergency_number: country!.emergency_number,
    };
  });
});

route({ method: 'post', path: '/rides/:id/share', tag: 'Safety', auth: 'passenger', status: 201, summary: 'Create a link that shows the trip to someone you trust', params: idParams }, async ({ user, params }) => {
  const r = await party(params.id, user.id);
  if (!DRIVER_LIVE_STATUSES.includes(r.status)) throw conflict('NOT_SHAREABLE', 'You can share a ride once a driver is assigned.');
  const token = randomToken();
  await pool.query('INSERT INTO trip_shares (token_hash, ride_id) VALUES ($1,$2)', [sha256(token), r.id]);
  return { url: `${env.PUBLIC_API_URL}/t/${token}` };
});
route({ method: 'get', path: '/shared-trips/:token', tag: 'Safety', auth: null, summary: 'The trip behind a shared link, while it is under way', params: z.object({ token: z.string().min(20).max(100) }) }, async ({ params }) => {
  const t = await one(pool, `SELECT r.id FROM trip_shares s JOIN rides r ON r.id = s.ride_id
    WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND coalesce(r.completed_at, r.cancelled_at, now()) > now() - interval '1 hour'`, [sha256(params.token)]);
  if (!t) throw notFound('Shared trip');
  const r: Record<string, any> = await rideView(pool, t.id, 'admin');
  return {
    status: r.status, pickup_address: r.pickup_address, dropoff_address: r.dropoff_address, simulated: r.is_demo, updated_at: new Date(),
    passenger_first_name: String(r.passenger.name).split(' ')[0],
    driver: r.driver && { first_name: String(r.driver.name).split(' ')[0], vehicle: r.driver.vehicle, location: r.driver.location },
  };
});

route({ method: 'get', path: '/blocked-drivers', tag: 'Safety', auth: 'passenger', summary: 'Drivers you have blocked' }, async ({ user }) =>
  rows(pool, 'SELECT b.driver_id, u.full_name AS name, b.created_at FROM driver_blocks b JOIN users u ON u.id = b.driver_id WHERE b.passenger_id = $1 ORDER BY b.created_at DESC', [user.id]));
route({ method: 'post', path: '/rides/:id/block-driver', tag: 'Safety', auth: 'passenger', status: 201, summary: 'Never match with this driver again', params: idParams }, async ({ user, params }) => {
  const r = await party(params.id, user.id);
  if (!r.driver_id) throw notFound('Driver');
  await pool.query('INSERT INTO driver_blocks (passenger_id, driver_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [user.id, r.driver_id]);
  return { blocked: true };
});
route({ method: 'delete', path: '/blocked-drivers/:id', tag: 'Safety', auth: 'passenger', summary: 'Unblock a driver', params: idParams }, async ({ user, params }) => {
  await pool.query('DELETE FROM driver_blocks WHERE passenger_id = $1 AND driver_id = $2', [user.id, params.id]);
});
