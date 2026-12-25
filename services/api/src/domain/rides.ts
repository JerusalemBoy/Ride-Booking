import { env, isUniqueViolation, one, publish, rideOtp, rows, safeEqual, tx, type Db, type Row, type Tx } from '@navuka/config';
import { DRIVER_LIVE_STATUSES, EVENTS, isLive, rooms, type RideStatus } from '@navuka/shared';
import { ApiError, badRequest, conflict, notFound } from '../lib/errors.ts';
import { calculateFare, cancellationFee, type FareBreakdown, type PricingRule, type PromotionRule } from './fare.ts';
import { notify } from './notify.ts';
import { passengerFare, type QuoteOption, type Stop } from './quotes.ts';
import { usablePromotion } from './pricing.ts';
import { settleRide } from './payments.ts';

const NO_SHOW_SECONDS = 300;

export const lockRide = (db: Db, id: string): Promise<Row | undefined> => one(db, 'SELECT * FROM rides WHERE id = $1 FOR UPDATE', [id]);

/** Tells everyone who follows the ride. Call inside the transaction; it sends after commit. */
export function announce(db: Tx, ride: Row, status: RideStatus, extraDriver?: string): void {
  const to = [rooms.ride(ride.id), rooms.user(ride.passenger_id), rooms.admin];
  for (const d of [ride.driver_id, extraDriver]) if (d) to.push(rooms.user(d));
  db.after(() => publish(to, EVENTS.rideUpdated, { ride_id: ride.id, status }));
}

const roundTo = async (db: Db, currency: string): Promise<number> =>
  (await one<{ n: number }>(db, 'SELECT power(10, currency_exponent)::int AS n FROM countries WHERE currency = $1 LIMIT 1', [currency]))!.n;

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => 'NV' + Array.from(crypto.getRandomValues(new Uint8Array(7)), (b) => CODE_ALPHABET[b % 32]).join('');

export interface BookInput { quote_id: string; category: string; payment_method: string; parcel?: { recipient_name: string; recipient_phone: string; description: string } }

export async function bookRide(passengerId: string, input: BookInput): Promise<string> {
  try {
    return await tx(`passenger:${passengerId}`, async (db) => {
      const q = await one(db, `SELECT q.*, q.expires_at < now() AS expired, co.currency FROM fare_quotes q JOIN cities c ON c.id = q.city_id JOIN countries co ON co.code = c.country_code
        WHERE q.id = $1 AND q.passenger_id = $2 FOR UPDATE OF q`, [input.quote_id, passengerId]);
      if (!q) throw notFound('Quote');
      const existing = await one(db, 'SELECT id FROM rides WHERE quote_id = $1', [q.id]);
      if (existing) return existing.id;                       // the app retried after a lost response
      if (q.expired) throw conflict('QUOTE_EXPIRED', 'This fare has expired. Check the new fare and book again.');
      const option = (q.options as Record<string, QuoteOption>)[input.category];
      if (!option) throw badRequest('CATEGORY_NOT_QUOTED', 'This vehicle type is not available for the trip.');
      if ((input.category === 'parcel') !== Boolean(input.parcel)) throw badRequest('PARCEL_DETAILS', 'Parcel details are needed for a parcel, and only for a parcel.');
      const open = await one(db, 'SELECT is_enabled FROM city_categories WHERE city_id = $1 AND category_code = $2', [q.city_id, input.category]);
      if (!open?.is_enabled) throw conflict('CATEGORY_CLOSED', 'This vehicle type is no longer available here.');

      const me = await one(db, 'SELECT credit_minor FROM passengers WHERE user_id = $1 FOR UPDATE', [passengerId]);
      if (q.promotion_id) {
        const p = await one(db, 'SELECT code FROM promotions WHERE id = $1 FOR UPDATE', [q.promotion_id]);
        await usablePromotion(db, p!.code, passengerId, q.city_id);
      }
      const { fare } = option;
      const dues = await rows(db, `SELECT id, amount_minor FROM cancellation_charges WHERE passenger_id = $1 AND currency = $2
        AND billed_ride_id IS NULL AND collected_at IS NULL AND waived_at IS NULL FOR UPDATE`, [passengerId, q.currency]);
      const due = dues.reduce((s, d) => s + d.amount_minor, 0);
      if (due !== fare.dues_minor || me!.credit_minor < fare.credit_minor) throw conflict('QUOTE_EXPIRED', 'This fare has changed. Check the new fare and book again.');
      if (fare.credit_minor) await db.query('UPDATE passengers SET credit_minor = credit_minor - $2 WHERE user_id = $1', [passengerId, fare.credit_minor]);

      const stops = q.stops as Stop[];
      const [a, b] = [stops[0]!, stops[stops.length - 1]!];
      const ride = await one(db, `INSERT INTO rides (code, quote_id, passenger_id, city_id, category_code, pricing_rule_id, promotion_id, pickup, pickup_address,
          dropoff, dropoff_address, route, distance_metres, duration_seconds, currency, fare, total_minor, payment_method, parcel, scheduled_for, next_dispatch_at, is_demo)
        VALUES ($1,$2,$3,$4,$5,$6,$7, ST_MakePoint($9,$8)::geography,$10, ST_MakePoint($12,$11)::geography,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::timestamptz,
          CASE WHEN $22::timestamptz IS NULL THEN now() ELSE $22::timestamptz - make_interval(secs => $23) END, $24) RETURNING *`,
        [newCode(), q.id, passengerId, q.city_id, input.category, option.rule_id, fare.discount_minor > 0 ? q.promotion_id : null, a.lat, a.lng, a.address, b.lat, b.lng, b.address,
          JSON.stringify(q.route), q.distance_metres, option.duration_seconds, q.currency, JSON.stringify(fare), fare.total_minor, input.payment_method,
          input.parcel ? JSON.stringify(input.parcel) : null, q.scheduled_for, env.SCHEDULE_LEAD_SECONDS, env.DEMO_MODE]);
      for (const [i, s] of stops.slice(1, -1).entries()) {
        await db.query('INSERT INTO ride_stops (ride_id, position, address, location) VALUES ($1,$2,$3,ST_MakePoint($5,$4)::geography)', [ride!.id, i + 1, s.address, s.lat, s.lng]);
      }
      if (dues.length) await db.query('UPDATE cancellation_charges SET billed_ride_id = $1 WHERE id = ANY($2)', [ride!.id, dues.map((d) => d.id)]);
      if (!q.scheduled_for) await startSearch(db, ride!.id);
      await notify(db, passengerId, 'ride_confirmed', { code: ride!.code, scheduled_for: q.scheduled_for }, ride!.id);
      announce(db, ride!, q.scheduled_for ? 'requested' : 'searching');
      return ride!.id;
    });
  } catch (err) {
    if (isUniqueViolation(err, 'rides_one_live_per_passenger_uq')) throw conflict('ACTIVE_RIDE_EXISTS', 'You already have a ride under way.');
    throw err;
  }
}

export const startSearch = (db: Db, rideId: string) => db.query(`UPDATE rides SET status = 'searching', driver_id = NULL, vehicle_id = NULL, assigned_at = NULL, arrived_at = NULL,
  otp_attempts = 0, search_started_at = now(), search_radius_m = $2, next_dispatch_at = now() WHERE id = $1`, [rideId, env.SEARCH_RADIUS_START_M]);

// ---------- Cancelling ----------
const secondsSince = (t: Date | null): number | null => (t ? (Date.now() - t.getTime()) / 1000 : null);

async function feeToCancel(db: Db, ride: Row): Promise<number> {
  const rule = await one<PricingRule>(db, 'SELECT * FROM pricing_rules WHERE id = $1', [ride.pricing_rule_id]);
  const committed = DRIVER_LIVE_STATUSES.includes(ride.status) ? secondsSince(ride.assigned_at) : null;
  return cancellationFee(rule!, (ride.fare as FareBreakdown).subtotal_minor, committed, await roundTo(db, ride.currency));
}

export async function cancellationPreview(db: Db, rideId: string, passengerId: string) {
  const ride = await one(db, 'SELECT * FROM rides WHERE id = $1 AND passenger_id = $2', [rideId, passengerId]);
  if (!ride) throw notFound('Ride');
  return { can_cancel: ['requested', 'searching', 'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified'].includes(ride.status), fee_minor: await feeToCancel(db, ride), currency: ride.currency };
}

/** Ends a ride that has not started, returns credit, frees dues and records any fee. */
export async function cancelRide(db: Tx, ride: Row, by: 'passenger' | 'driver' | 'system' | 'admin', reason: string, feeMinor = 0): Promise<void> {
  await db.query("UPDATE rides SET status = 'cancelled', cancelled_at = now(), cancelled_by = $2, cancel_reason = $3, next_dispatch_at = NULL WHERE id = $1", [ride.id, by, reason]);
  const fare = ride.fare as FareBreakdown;
  if (fare.credit_minor) await db.query('UPDATE passengers SET credit_minor = credit_minor + $2 WHERE user_id = $1', [ride.passenger_id, fare.credit_minor]);
  await db.query('UPDATE cancellation_charges SET billed_ride_id = NULL WHERE billed_ride_id = $1 AND collected_at IS NULL', [ride.id]);
  if (feeMinor > 0 && ride.driver_id) {
    await db.query('INSERT INTO cancellation_charges (ride_id, passenger_id, driver_id, amount_minor, currency) VALUES ($1,$2,$3,$4,$5)', [ride.id, ride.passenger_id, ride.driver_id, feeMinor, ride.currency]);
  }
  await closeOffers(db, ride.id, 'cancelled');
  await notify(db, ride.passenger_id, reason === 'no_driver_found' ? 'no_driver_found' : 'ride_cancelled', { code: ride.code, by, fee_minor: feeMinor, currency: ride.currency }, ride.id);
  if (ride.driver_id) await notify(db, ride.driver_id, 'ride_cancelled', { code: ride.code, by, fee_minor: feeMinor, currency: ride.currency }, ride.id);
  announce(db, ride, 'cancelled');
}

export async function closeOffers(db: Tx, rideId: string, reason: string, keepDriver?: string): Promise<void> {
  const closed = await rows(db, `UPDATE ride_offers SET status = 'superseded', responded_at = now()
    WHERE ride_id = $1 AND status = 'pending' AND driver_id IS DISTINCT FROM $2 RETURNING id, driver_id`, [rideId, keepDriver ?? null]);
  for (const o of closed) db.after(() => publish([rooms.user(o.driver_id)], EVENTS.offerClosed, { offer_id: o.id, reason }));
}

export const cancelByPassenger = (rideId: string, passengerId: string, reason: string, acceptedFee: number) => tx(`passenger:${passengerId}`, async (db) => {
  const ride = await lockRide(db, rideId);
  if (!ride || ride.passenger_id !== passengerId) throw notFound('Ride');
  if (ride.status === 'cancelled') return;
  if (!(ride.status === 'requested' || isLive(ride.status)) || ['ride_started', 'in_progress'].includes(ride.status)) throw conflict('TOO_LATE_TO_CANCEL', 'This ride can no longer be cancelled.');
  const fee = await feeToCancel(db, ride);
  // The passenger must have seen the fee that applies now.
  if (fee > acceptedFee) throw conflict('CANCELLATION_FEE_CHANGED', 'A cancellation fee now applies.', { fee_minor: fee, currency: ride.currency });
  await cancelRide(db, ride, 'passenger', reason, fee);
});

// ---------- Driver actions ----------
export async function acceptOffer(offerId: string, driverId: string): Promise<string> {
  try {
    return await tx(`driver:${driverId}`, async (db) => {
      const found = await one(db, 'SELECT ride_id FROM ride_offers WHERE id = $1 AND driver_id = $2', [offerId, driverId]);
      if (!found) throw notFound('Ride request');
      // Every accept for this ride queues on this row lock, so exactly one can see it still searching.
      const ride = (await lockRide(db, found.ride_id))!;
      const offer = (await one(db, 'SELECT *, expires_at < now() AS expired FROM ride_offers WHERE id = $1', [offerId]))!;
      if (offer.status === 'accepted' && ride.driver_id === driverId) return ride.id;
      if (ride.status !== 'searching' || offer.status === 'superseded') throw conflict('RIDE_TAKEN', 'This ride has gone to another driver.');
      if (offer.status !== 'pending' || offer.expired) throw conflict('OFFER_EXPIRED', 'This request has expired.');
      const ok = await one(db, `SELECT v.id AS vehicle_id FROM drivers d JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active
        WHERE d.user_id = $1 AND d.is_online AND d.verification_status = 'approved' AND driver_missing_requirements(d.user_id) = '{}'`, [driverId]);
      if (!ok) throw conflict('DRIVER_NOT_ELIGIBLE', 'You must be online with approved documents to accept.');

      const updated = (await one(db, `UPDATE rides SET status = 'driver_assigned', driver_id = $2, vehicle_id = $3, assigned_at = now(), next_dispatch_at = NULL WHERE id = $1 RETURNING *`, [ride.id, driverId, ok.vehicle_id]))!;
      await db.query("UPDATE rides SET status = 'driver_approaching' WHERE id = $1", [ride.id]);
      await db.query("UPDATE ride_offers SET status = 'accepted', responded_at = now() WHERE id = $1", [offerId]);
      await closeOffers(db, ride.id, 'taken', driverId);
      await notify(db, ride.passenger_id, 'driver_assigned', { code: ride.code }, ride.id);
      announce(db, updated, 'driver_approaching');
      return ride.id;
    });
  } catch (err) {
    if (isUniqueViolation(err, 'rides_one_live_per_driver_uq')) throw conflict('ALREADY_ON_A_RIDE', 'You already have a ride under way.');
    throw err;
  }
}

export const rejectOffer = (offerId: string, driverId: string) => tx(`driver:${driverId}`, async (db) => {
  const o = await one(db, "UPDATE ride_offers SET status = 'rejected', responded_at = now() WHERE id = $1 AND driver_id = $2 AND status = 'pending' RETURNING ride_id", [offerId, driverId]);
  // Look for another driver now if nobody else is still deciding.
  if (o) await db.query(`UPDATE rides SET next_dispatch_at = now() WHERE id = $1 AND status = 'searching'
    AND NOT EXISTS (SELECT 1 FROM ride_offers WHERE ride_id = $1 AND status = 'pending')`, [o.ride_id]);
});

async function driverRide(db: Db, rideId: string, driverId: string, allowed: RideStatus[]): Promise<Row> {
  const ride = await lockRide(db, rideId);
  if (!ride || ride.driver_id !== driverId) throw notFound('Ride');
  if (!allowed.includes(ride.status)) throw conflict('WRONG_RIDE_STATE', 'That step does not apply to the ride now.', { status: ride.status });
  return ride;
}

export const markArrived = (rideId: string, driverId: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['driver_approaching']);
  const near = await one(db, 'SELECT ST_Distance(position, $2::geography) AS m FROM driver_locations WHERE driver_id = $1', [driverId, ride.pickup]);
  if (!near || near.m > 300) throw conflict('NOT_AT_PICKUP', 'You can mark arrival within 300 metres of the pickup point.', { distance_metres: near ? Math.round(near.m) : null });
  await db.query("UPDATE rides SET status = 'driver_arrived', arrived_at = now() WHERE id = $1", [rideId]);
  await notify(db, ride.passenger_id, 'driver_arrived', { code: ride.code }, rideId);
  announce(db, ride, 'driver_arrived');
});

/** Returns false for a wrong code, so that the attempt is counted before the caller reports the error. */
export const verifyRideOtp = (rideId: string, driverId: string, otp: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['driver_arrived']);
  if (ride.otp_attempts >= 5) throw new ApiError(429, 'OTP_LOCKED', 'Too many wrong codes. Contact support.');
  if (!safeEqual(rideOtp(rideId), otp)) {
    await db.query('UPDATE rides SET otp_attempts = otp_attempts + 1 WHERE id = $1', [rideId]);
    return false;
  }
  await db.query("UPDATE rides SET status = 'otp_verified' WHERE id = $1", [rideId]);
  announce(db, ride, 'otp_verified');
  return true;
});

export const startRide = (rideId: string, driverId: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['otp_verified']);
  await db.query("UPDATE rides SET status = 'ride_started', started_at = now() WHERE id = $1", [rideId]);
  await notify(db, ride.passenger_id, 'ride_started', { code: ride.code }, rideId);
  announce(db, ride, 'ride_started');
});

export const completeRide = (rideId: string, driverId: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['ride_started', 'in_progress']);
  const agreed = ride.fare as FareBreakdown;
  const rule = (await one<PricingRule>(db, 'SELECT * FROM pricing_rules WHERE id = $1', [ride.pricing_rule_id]))!;
  const promo = ride.promotion_id ? await one<PromotionRule>(db, 'SELECT * FROM promotions WHERE id = $1', [ride.promotion_id]) : null;
  const track = (await one(db, `SELECT coalesce(ST_Distance((SELECT position FROM driver_locations WHERE driver_id = $2), $3::geography), 0) AS from_dropoff,
    coalesce((SELECT ST_Length(ST_MakeLine(position::geometry ORDER BY recorded_at)::geography) FROM ride_track_points WHERE ride_id = $1), 0) AS metres`, [rideId, driverId, ride.dropoff]))!;

  // The fare agreed at booking stands. Only waiting beyond the free time adds to it, and a trip that ends early costs no more.
  const waitingSeconds = Math.max(0, Math.round((ride.started_at - ride.arrived_at) / 1000));
  const price = (distanceMetres: number, durationSeconds: number) => calculateFare({
    rule, distanceMetres, durationSeconds, surge: agreed.surge_multiplier, waitingSeconds, promotion: promo ?? null,
    duesMinor: agreed.dues_minor, creditMinor: agreed.credit_minor, commissionEnabled: agreed.commission_minor > 0, roundTo: 1,
  });
  const unit = await roundTo(db, ride.currency);
  const endedEarly = track.from_dropoff > 500;
  const full = price(ride.distance_metres, ride.duration_seconds);
  let fare = full;
  if (endedEarly) {
    const short = price(Math.min(track.metres, ride.distance_metres), Math.min((secondsSince(ride.started_at) ?? 0), ride.duration_seconds));
    if (short.total_minor < full.total_minor) fare = short;
  }
  const gross = fare.total_minor + fare.credit_minor;
  const rounded = Math.round(gross / unit) * unit;
  const credit = Math.min(agreed.credit_minor, rounded);
  fare = { ...fare, credit_minor: credit, rounding_minor: rounded - gross, total_minor: rounded - credit };
  if (credit < agreed.credit_minor) await db.query('UPDATE passengers SET credit_minor = credit_minor + $2 WHERE user_id = $1', [ride.passenger_id, agreed.credit_minor - credit]);

  await db.query("UPDATE rides SET status = 'completed', completed_at = now(), fare = $2, total_minor = $3 WHERE id = $1", [rideId, JSON.stringify(fare), fare.total_minor]);
  await db.query("UPDATE rides SET status = 'payment_pending' WHERE id = $1", [rideId]);
  await db.query('INSERT INTO payments (ride_id, passenger_id, method, amount_minor, currency) VALUES ($1,$2,$3,$4,$5)', [rideId, ride.passenger_id, ride.payment_method, fare.total_minor, ride.currency]);
  await notify(db, ride.passenger_id, 'ride_completed', { code: ride.code, amount_minor: fare.total_minor, currency: ride.currency }, rideId);
  announce(db, ride, 'payment_pending');
  if (fare.total_minor === 0) await settleRide(db, rideId);
});

export const confirmCash = (rideId: string, driverId: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['payment_pending']);
  if (ride.payment_method !== 'cash') throw conflict('NOT_CASH', 'The passenger is paying in the app.');
  const p = (await one(db, 'SELECT * FROM payments WHERE ride_id = $1 FOR UPDATE', [rideId]))!;
  await db.query("INSERT INTO payment_transactions (payment_id, gateway, gateway_order_id, amount_minor, status) VALUES ($1,'cash',$2,$3,'succeeded')", [p.id, `cash_${p.id}`, p.amount_minor]);
  await settleRide(db, rideId, true);
});

export const cancelByDriver = (rideId: string, driverId: string, reason: string) => tx(`driver:${driverId}`, async (db) => {
  const ride = await driverRide(db, rideId, driverId, ['driver_assigned', 'driver_approaching', 'driver_arrived']);
  if (reason === 'passenger_no_show') {
    if (ride.status !== 'driver_arrived' || (secondsSince(ride.arrived_at) ?? 0) < NO_SHOW_SECONDS) throw conflict('WAIT_LONGER', 'Wait five minutes at the pickup point first.');
    await cancelRide(db, ride, 'driver', reason, await feeToCancel(db, ride));
    return;
  }
  await db.query("UPDATE ride_offers SET status = 'rejected' WHERE ride_id = $1 AND driver_id = $2", [rideId, driverId]);
  await startSearch(db, rideId);
  await notify(db, ride.passenger_id, 'driver_reassigning', { code: ride.code }, rideId);
  announce(db, { ...ride, driver_id: null }, 'searching', driverId);
});

// ---------- Views ----------
const VIEW = `
  SELECT r.id, r.code, r.status, r.category_code, vc.name AS category_name, r.pickup_address, ST_Y(r.pickup::geometry) AS pickup_lat, ST_X(r.pickup::geometry) AS pickup_lng,
    r.dropoff_address, ST_Y(r.dropoff::geometry) AS dropoff_lat, ST_X(r.dropoff::geometry) AS dropoff_lng, r.route, r.distance_metres, r.duration_seconds,
    r.currency, r.fare, r.total_minor, r.payment_method, r.parcel, r.scheduled_for, r.search_started_at, r.search_radius_m, r.assigned_at, r.arrived_at, r.started_at, r.completed_at, r.cancelled_at,
    r.cancelled_by, r.cancel_reason, r.created_at, r.is_demo, r.passenger_id, r.driver_id, vc.avg_kmph,
    coalesce((SELECT jsonb_agg(jsonb_build_object('address', s.address, 'lat', ST_Y(s.location::geometry), 'lng', ST_X(s.location::geometry)) ORDER BY s.position) FROM ride_stops s WHERE s.ride_id = r.id), '[]') AS stops,
    CASE WHEN r.driver_id IS NOT NULL THEN jsonb_build_object('id', d.user_id, 'name', du.full_name, 'avatar_url', du.avatar_url,
      'rating', CASE WHEN d.rating_count > 0 THEN round(d.rating_sum::numeric / d.rating_count, 1) END, 'rating_count', d.rating_count,
      'vehicle', jsonb_build_object('registration_no', v.registration_no, 'make', v.make, 'model', v.model, 'colour', v.colour, 'is_electric', v.is_electric),
      'location', CASE WHEN dl.driver_id IS NOT NULL THEN jsonb_build_object('lat', ST_Y(dl.position::geometry), 'lng', ST_X(dl.position::geometry), 'heading', dl.heading, 'simulated', dl.is_simulated, 'updated_at', dl.updated_at) END) END AS driver,
    jsonb_build_object('name', pu.full_name, 'rating', CASE WHEN p.rating_count > 0 THEN round(p.rating_sum::numeric / p.rating_count, 1) END) AS passenger,
    (SELECT jsonb_build_object('id', pay.id, 'status', pay.status, 'method', pay.method, 'amount_minor', pay.amount_minor, 'paid_at', pay.paid_at,
      'last_failure', (SELECT t.failure_reason FROM payment_transactions t WHERE t.payment_id = pay.id ORDER BY t.created_at DESC LIMIT 1)) FROM payments pay WHERE pay.ride_id = r.id) AS payment,
    (SELECT coalesce(jsonb_object_agg(CASE WHEN x.rater_id = r.passenger_id THEN 'passenger' ELSE 'driver' END, x.stars), '{}') FROM ratings x WHERE x.ride_id = r.id) AS ratings
  FROM rides r JOIN vehicle_categories vc ON vc.code = r.category_code
  JOIN users pu ON pu.id = r.passenger_id JOIN passengers p ON p.user_id = r.passenger_id
  LEFT JOIN drivers d ON d.user_id = r.driver_id LEFT JOIN users du ON du.id = r.driver_id
  LEFT JOIN vehicles v ON v.id = r.vehicle_id LEFT JOIN driver_locations dl ON dl.driver_id = r.driver_id`;

function present(r: Row, viewer: 'passenger' | 'driver' | 'admin') {
  const { fare, avg_kmph: _k, ratings, ...rest } = r;
  const live = DRIVER_LIVE_STATUSES.includes(r.status);
  const out: Row = { ...rest };
  if (r.driver && !live) out.driver = { ...r.driver, location: null };      // no tracking of a driver after the trip
  if (viewer === 'passenger') {
    out.fare = passengerFare(fare);
    out.otp = ['driver_assigned', 'driver_approaching', 'driver_arrived'].includes(r.status) ? rideOtp(r.id) : null;
    out.my_rating = ratings.passenger ?? null;
  } else if (viewer === 'driver') {
    out.earning = { gross_minor: fare.driver_gross_minor, commission_minor: fare.commission_minor, net_minor: fare.driver_gross_minor - fare.commission_minor, waiting_minor: fare.waiting_minor };
    out.collect_minor = r.payment_method === 'cash' ? r.total_minor : 0;
    out.my_rating = ratings.driver ?? null;
  } else {
    out.fare = fare;
    out.ratings = ratings;
  }
  return out;
}

export async function rideView(db: Db, id: string, viewer: 'passenger' | 'driver' | 'admin', userId?: string) {
  const r = await one(db, `${VIEW} WHERE r.id = $1`, [id]);
  if (!r || (viewer === 'passenger' && r.passenger_id !== userId) || (viewer === 'driver' && r.driver_id !== userId)) throw notFound('Ride');
  const history = await rows(db, 'SELECT to_status AS status, created_at FROM ride_status_history WHERE ride_id = $1 ORDER BY id', [id]);
  return { ...present(r, viewer), history };
}

export async function listRides(db: Db, viewer: 'passenger' | 'driver' | 'admin', where: string, values: unknown[], limit: number, offset: number) {
  const items = await rows(db, `${VIEW} WHERE ${where} ORDER BY r.created_at DESC LIMIT ${Number(limit)} OFFSET ${Number(offset)}`, values);
  const total = (await one(db, `SELECT count(*) AS n FROM rides r JOIN users pu ON pu.id = r.passenger_id LEFT JOIN users du ON du.id = r.driver_id WHERE ${where}`, values))!.n as number;
  return { items: items.map((r) => present(r, viewer)), total };
}
