import { env, isUniqueViolation, log, one, pool, publish, rows, tx, type Db, type Row, type Tx } from '@navuka/config';
import { EVENTS, rooms, roughEtaSeconds } from '@navuka/shared';
import { cancelRide, startSearch, announce, lockRide } from './rides.ts';

interface Candidate { driver_id: string; metres: number; rating: number | null; idle_seconds: number; eta: number; score: number }

/** Lower is better: seconds to the pickup, less up to 60 s for a good rating and up to 60 s for a long wait since the last trip. */
export const scoreCandidate = (etaSeconds: number, rating: number | null, idleSeconds: number): number =>
  etaSeconds - ((rating ?? 4.5) - 3) * 30 - Math.min(60, idleSeconds / 30);

/** Drivers who may lawfully and practically take this ride, best first. */
export async function findCandidates(db: Db, ride: Row, radius: number, limit: number): Promise<Candidate[]> {
  const found = await rows<{ driver_id: string; metres: number; rating: number | null; idle_seconds: number; kmph: number }>(db, `
    SELECT d.user_id AS driver_id, ST_Distance(dl.position, r.pickup) AS metres, d.rating_sum::float / nullif(d.rating_count, 0) AS rating,
      extract(epoch FROM now() - coalesce((SELECT max(x.completed_at) FROM rides x WHERE x.driver_id = d.user_id), d.approved_at, d.created_at))::int AS idle_seconds, c.avg_kmph AS kmph
    FROM rides r
    JOIN vehicle_categories c ON c.code = r.category_code
    JOIN driver_locations dl ON ST_DWithin(dl.position, r.pickup, $2) AND dl.updated_at > now() - make_interval(secs => $3)
    JOIN drivers d ON d.user_id = dl.driver_id AND d.is_online AND d.verification_status = 'approved' AND d.city_id = r.city_id
    JOIN users u ON u.id = d.user_id AND u.status = 'active'
    JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active AND v.status = 'approved'
    JOIN vehicle_category_links l ON l.vehicle_id = v.id AND l.category_code = r.category_code
    JOIN city_categories cc ON cc.city_id = r.city_id AND cc.category_code = r.category_code AND cc.is_enabled
    WHERE r.id = $1 AND d.user_id <> r.passenger_id
      AND NOT EXISTS (SELECT 1 FROM ride_offers o WHERE o.driver_id = d.user_id AND (o.ride_id = r.id OR o.status = 'pending'))
      AND NOT EXISTS (SELECT 1 FROM driver_blocks b WHERE b.driver_id = d.user_id AND b.passenger_id = r.passenger_id)
      AND NOT EXISTS (SELECT 1 FROM rides x WHERE x.driver_id = d.user_id AND x.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress'))
      AND driver_missing_requirements(d.user_id) = '{}'
    ORDER BY dl.position <-> r.pickup LIMIT 50`, [ride.id, radius, env.LOCATION_FRESH_SECONDS]);
  return found
    .map((f) => { const eta = roughEtaSeconds(f.metres, f.kmph); return { ...f, eta, score: scoreCandidate(eta, f.rating, f.idle_seconds) }; })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}

async function dispatchOne(db: Tx, ride: Row): Promise<void> {
  if (ride.status === 'requested') {                       // a scheduled ride whose time has come
    await startSearch(db, ride.id);
    announce(db, ride, 'searching');
    return;
  }
  const lapsed = await rows(db, "UPDATE ride_offers SET status = 'expired', responded_at = now() WHERE ride_id = $1 AND status = 'pending' AND expires_at <= now() RETURNING id, driver_id", [ride.id]);
  for (const o of lapsed) db.after(() => publish([rooms.user(o.driver_id)], EVENTS.offerClosed, { offer_id: o.id, reason: 'expired' }));

  const later = (seconds: number, radius = ride.search_radius_m) =>
    db.query('UPDATE rides SET next_dispatch_at = now() + make_interval(secs => $2), search_radius_m = $3 WHERE id = $1', [ride.id, seconds, radius]);

  const waiting = await one(db, "SELECT extract(epoch FROM max(expires_at) - now())::float AS s FROM ride_offers WHERE ride_id = $1 AND status = 'pending' HAVING count(*) > 0", [ride.id]);
  if (waiting) { await later(Math.max(0.5, waiting.s + 0.1)); return; }

  if (Date.now() - ride.search_started_at.getTime() > env.SEARCH_TIMEOUT_SECONDS * 1000) {
    await cancelRide(db, ride, 'system', 'no_driver_found');
    return;
  }
  const candidates = await findCandidates(db, ride, ride.search_radius_m, env.OFFER_BATCH);
  let sent = 0;
  for (const c of candidates) {
    // Another dispatcher may have just made an offer to the same driver; the unique index decides.
    const offer = await one(db, `INSERT INTO ride_offers (ride_id, driver_id, distance_metres, eta_seconds, expires_at)
      VALUES ($1,$2,$3,$4, now() + make_interval(secs => $5)) ON CONFLICT DO NOTHING RETURNING id`, [ride.id, c.driver_id, Math.round(c.metres), c.eta, env.OFFER_SECONDS]);
    if (!offer) continue;
    sent++;
    db.after(() => publish([rooms.user(c.driver_id)], EVENTS.offerNew, { offer_id: offer.id }));
  }
  if (sent) { await later(env.OFFER_SECONDS + 0.1); return; }

  const wider = Math.min(ride.search_radius_m + env.SEARCH_RADIUS_STEP_M, env.SEARCH_RADIUS_MAX_M);
  await later(wider > ride.search_radius_m ? 1 : 5, wider);
  if (wider > ride.search_radius_m) announce(db, ride, 'searching');
}

/** Handles every ride that is due. Safe to run in several processes: SKIP LOCKED gives each ride to one of them. */
export async function dispatchTick(): Promise<number> {
  const due = await rows(pool, "SELECT id FROM rides WHERE status IN ('requested','searching') AND next_dispatch_at <= now() ORDER BY next_dispatch_at LIMIT 100");
  let handled = 0;
  for (const { id } of due) {
    try {
      await tx('dispatcher', async (db) => {
        const ride = await one(db, "SELECT * FROM rides WHERE id = $1 AND status IN ('requested','searching') AND next_dispatch_at <= now() FOR UPDATE SKIP LOCKED", [id]);
        if (!ride) return;
        await dispatchOne(db, ride);
        handled++;
      });
    } catch (err) {
      if (isUniqueViolation(err, 'rides_one_live_per_passenger_uq')) {
        // A scheduled ride came due during another ride. Try again shortly, and give up half an hour late.
        await tx('dispatcher', async (db) => {
          const ride = (await lockRide(db, id))!;
          if (Date.now() > ride.scheduled_for.getTime() + 30 * 60_000) await cancelRide(db, ride, 'system', 'passenger_on_another_ride');
          else await db.query("UPDATE rides SET next_dispatch_at = now() + interval '1 minute' WHERE id = $1", [id]);
        });
      } else {
        log.error({ err, ride: id }, 'dispatch failed');
        await pool.query("UPDATE rides SET next_dispatch_at = now() + interval '5 seconds' WHERE id = $1", [id]);
      }
    }
  }
  return handled;
}
