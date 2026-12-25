import { z } from 'zod';
import { EN_ROUTE_STATUSES, EVENTS, ON_TRIP_STATUSES, rooms, roughEtaSeconds, type RideStatus } from '@navuka/shared';
import { one, pool, tx } from './db.ts';
import { publish } from './bus.ts';

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).optional(),
  speed_kmph: z.number().min(0).max(250).optional(),
  recorded_at: z.iso.datetime().optional(),
  simulated: z.boolean().default(false),
});
export type LocationInput = z.infer<typeof locationSchema>;

/** Stores a driver's position and forwards it to the passenger of their live ride. */
export async function recordLocation(driverId: string, p: LocationInput): Promise<boolean> {
  const updated = await one(pool, `
    INSERT INTO driver_locations (driver_id, position, heading, speed_kmph, is_simulated, updated_at)
    SELECT user_id, ST_MakePoint($3, $2)::geography, $4, $5, $6, now() FROM drivers WHERE user_id = $1 AND is_online
    ON CONFLICT (driver_id) DO UPDATE SET position = EXCLUDED.position, heading = EXCLUDED.heading,
      speed_kmph = EXCLUDED.speed_kmph, is_simulated = EXCLUDED.is_simulated, updated_at = now()
    RETURNING driver_id`, [driverId, p.lat, p.lng, p.heading ?? null, p.speed_kmph ?? null, p.simulated]);
  if (!updated) return false;

  const ride = await one<{ id: string; status: RideStatus; kmph: number; to_pickup: number; to_dropoff: number }>(pool, `
    SELECT r.id, r.status, c.avg_kmph AS kmph,
           ST_Distance(r.pickup, ST_MakePoint($3, $2)::geography) AS to_pickup,
           ST_Distance(r.dropoff, ST_MakePoint($3, $2)::geography) AS to_dropoff
    FROM rides r JOIN vehicle_categories c ON c.code = r.category_code
    WHERE r.driver_id = $1 AND r.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress')`,
    [driverId, p.lat, p.lng]);
  if (!ride) return true;

  if (ON_TRIP_STATUSES.includes(ride.status)) {
    await pool.query(`INSERT INTO ride_track_points (ride_id, recorded_at, position)
      VALUES ($1, now(), ST_MakePoint($3, $2)::geography) ON CONFLICT DO NOTHING`, [ride.id, p.lat, p.lng]);
  }
  // The trip counts as under way once the car has clearly left the pickup point.
  if (ride.status === 'ride_started' && ride.to_pickup > 150) {
    await tx('system', async (db) => {
      const moved = await one(db, "UPDATE rides SET status = 'in_progress' WHERE id = $1 AND status = 'ride_started' RETURNING id", [ride.id]);
      if (moved) db.after(() => publish([rooms.ride(ride.id), rooms.admin], EVENTS.rideUpdated, { ride_id: ride.id, status: 'in_progress' }));
    });
  }
  const target = EN_ROUTE_STATUSES.includes(ride.status) ? ride.to_pickup : ON_TRIP_STATUSES.includes(ride.status) ? ride.to_dropoff : null;
  await publish([rooms.ride(ride.id)], EVENTS.driverLocation, {
    ride_id: ride.id, lat: p.lat, lng: p.lng, heading: p.heading ?? 0,
    eta_seconds: target === null ? null : roughEtaSeconds(target, ride.kmph), simulated: p.simulated,
  });
  return true;
}
