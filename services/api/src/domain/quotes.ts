import { env, one, pool, rows } from '@navuka/config';
import { roughEtaSeconds, type LatLng } from '@navuka/shared';
import { ApiError, badRequest } from '../lib/errors.ts';
import { calculateFare, type FareBreakdown, type PromotionRule } from './fare.ts';
import { maps } from './maps.ts';
import { currentSurge, openCategories, revenueModelEnabled, usablePromotion, type OpenCategory } from './pricing.ts';

export interface Stop extends LatLng { address: string }
export interface QuoteOption { rule_id: string; fare: FareBreakdown; duration_seconds: number }

export interface PricedCity { id: string; country_code: string; currency: string; round_to: number }

export async function cityAt(p: LatLng): Promise<PricedCity | undefined> {
  return one(pool, `SELECT c.id, c.country_code, co.currency, power(10, co.currency_exponent)::int AS round_to
    FROM service_areas a JOIN cities c ON c.id = a.city_id JOIN countries co ON co.code = c.country_code
    WHERE a.is_active AND c.is_active AND co.is_active AND ST_Covers(a.boundary, ST_MakePoint($2, $1)::geography) LIMIT 1`, [p.lat, p.lng]);
}

/** The fare for every vehicle type that can make the trip. Quotes and the website both use it, so they cannot disagree. */
export async function priceTrip(city: PricedCity, metres: number, intercity: boolean, o: { surge: number; promotion?: PromotionRule | null; duesMinor?: number; creditMinor?: number }): Promise<{ category: OpenCategory; duration: number; fare: FareBreakdown }[]> {
  const categories = (await openCategories(pool, city.id)).filter((c) => (c.service === 'intercity') === intercity);
  if (!categories.length) {
    throw badRequest(intercity ? 'DESTINATION_OUTSIDE_AREA' : 'NO_SERVICE_HERE', intercity ? 'This destination is outside our service area.' : 'No vehicle type is available here.');
  }
  return Promise.all(categories.map(async (category) => {
    const duration = Math.round((metres / 1000 / category.avg_kmph) * 3600);
    const commissionEnabled = await revenueModelEnabled(pool, 'commission', city.id, category.code);
    return { category, duration, fare: calculateFare({ rule: category.rule, distanceMetres: metres, durationSeconds: duration, roundTo: city.round_to, commissionEnabled, ...o }) };
  }));
}

export async function createQuote(passengerId: string, input: { stops: Stop[]; scheduled_for?: string; promo_code?: string }) {
  const [pickup, dropoff] = [input.stops[0]!, input.stops[input.stops.length - 1]!];
  const city = await cityAt(pickup);
  if (!city) throw badRequest('OUTSIDE_SERVICE_AREA', 'We do not operate at this pickup point yet.');
  const intercity = (await cityAt(dropoff))?.id !== city.id;

  const at = input.scheduled_for ? new Date(input.scheduled_for) : new Date();
  if (input.scheduled_for) {
    const lead = at.getTime() - Date.now();
    if (lead < 30 * 60_000) throw badRequest('SCHEDULE_TOO_SOON', 'Schedule at least 30 minutes ahead.');
    if (lead > 7 * 86_400_000) throw badRequest('SCHEDULE_TOO_FAR', 'Schedule at most 7 days ahead.');
  }

  const route = await maps().route(input.stops);
  if (route.distanceMetres < 200) throw badRequest('TOO_CLOSE', 'Pickup and destination are too close together.');
  if (route.distanceMetres > 500_000) throw badRequest('TOO_FAR', 'This trip is longer than 500 km.');

  const promotion = input.promo_code ? await usablePromotion(pool, input.promo_code, passengerId, city.id) : null;
  const surge = await currentSurge(pool, city.id, at);
  const me = await one(pool, `SELECT credit_minor, (SELECT coalesce(sum(amount_minor),0) FROM cancellation_charges
      WHERE passenger_id = $1 AND currency = $2 AND billed_ride_id IS NULL AND collected_at IS NULL AND waived_at IS NULL) AS dues
    FROM passengers WHERE user_id = $1`, [passengerId, city.currency]);

  const priced = await priceTrip(city, route.distanceMetres, intercity, { surge, promotion, duesMinor: me!.dues, creditMinor: me!.credit_minor });
  const near = await rows<{ category_code: string; metres: number }>(pool, `
    SELECT l.category_code, min(ST_Distance(dl.position, ST_MakePoint($2, $1)::geography)) AS metres
    FROM driver_locations dl JOIN drivers d ON d.user_id = dl.driver_id AND d.is_online
    JOIN vehicles v ON v.driver_id = d.user_id AND v.is_active JOIN vehicle_category_links l ON l.vehicle_id = v.id
    WHERE ST_DWithin(dl.position, ST_MakePoint($2, $1)::geography, $3) AND dl.updated_at > now() - make_interval(secs => $4)
      AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.driver_id = d.user_id AND r.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress'))
    GROUP BY 1`, [pickup.lat, pickup.lng, env.SEARCH_RADIUS_MAX_M, env.LOCATION_FRESH_SECONDS]);

  const options: Record<string, QuoteOption> = {};
  const view = [];
  for (const { category: c, duration, fare } of priced) {
    options[c.code] = { rule_id: c.rule.id, fare, duration_seconds: duration };
    const metres = near.find((n) => n.category_code === c.code)?.metres;
    view.push({
      category: c.code, name: c.name, service: c.service, seats: c.seats, is_electric: c.is_electric,
      duration_seconds: duration, pickup_eta_seconds: metres === undefined ? null : roughEtaSeconds(metres, c.avg_kmph),
      fare: passengerFare(fare),
      charges: {
        free_waiting_seconds: c.rule.free_waiting_seconds, waiting_minute_minor: c.rule.waiting_minute_minor,
        cancel_grace_seconds: c.rule.cancel_grace_seconds, cancel_percent: c.rule.cancel_bps / 100, cancel_max_minor: c.rule.cancel_max_minor,
      },
    });
  }
  const longest = Math.max(...Object.values(options).map((o) => o.duration_seconds));
  const q = await one(pool, `INSERT INTO fare_quotes (passenger_id, city_id, stops, route, distance_metres, duration_seconds, options, promotion_id, scheduled_for, expires_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now() + interval '10 minutes') RETURNING id, expires_at`,
    [passengerId, city.id, JSON.stringify(input.stops), JSON.stringify(route.path), route.distanceMetres, longest, JSON.stringify(options),
      promotion?.id ?? null, input.scheduled_for ?? null]);
  if (!q) throw new ApiError(500, 'QUOTE_FAILED', 'The fare could not be calculated.');
  return {
    id: q.id, expires_at: q.expires_at, currency: city.currency, distance_metres: route.distanceMetres, route: route.path,
    route_simulated: maps().simulated, promo_code: promotion?.code ?? null, scheduled_for: input.scheduled_for ?? null, options: view,
  };
}

/** Passengers see every charge, but not the split between the driver and the platform. */
export function passengerFare(f: FareBreakdown) {
  const { driver_gross_minor: _g, commission_minor: _c, ...rest } = f;
  return rest;
}
