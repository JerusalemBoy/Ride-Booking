import { z } from 'zod';
import { log, one, pool, randomToken, redis, rows, publish } from '@navuka/config';
import { EVENTS, rooms } from '@navuka/shared';
import { badRequest, notFound } from '../lib/errors.ts';
import { route } from '../lib/route.ts';
import { maps, type RouteResult } from '../domain/maps.ts';
import { sendMessage } from '../domain/notify.ts';
import { currentSurge } from '../domain/pricing.ts';
import { cityAt, passengerFare, priceTrip } from '../domain/quotes.ts';

/** What the public website shows and collects. Nothing here needs an account. */
route({ method: 'get', path: '/public/cities', tag: 'Website', auth: null, summary: 'Open cities with their area, vehicle types, prices and peak hours' }, async () =>
  rows(pool, `SELECT c.slug, c.name, c.timezone, co.name AS country, co.currency, co.emergency_number, ST_Y(c.center::geometry) AS lat, ST_X(c.center::geometry) AS lng,
      (SELECT ST_AsGeoJSON(a.boundary)::jsonb FROM service_areas a WHERE a.city_id = c.id AND a.is_active LIMIT 1) AS boundary,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'lat', ST_Y(p.location::geometry), 'lng', ST_X(p.location::geometry),
          'in_area', EXISTS (SELECT 1 FROM service_areas a WHERE a.city_id = c.id AND a.is_active AND ST_Covers(a.boundary, p.location))) ORDER BY p.name), '[]') FROM places p WHERE p.city_id = c.id) AS places,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('code', v.code, 'name', v.name, 'service', v.service, 'seats', v.seats,
          'base_minor', r.base_minor, 'included_metres', r.included_metres, 'per_km_minor', r.per_km_minor, 'per_minute_minor', r.per_minute_minor, 'minimum_minor', r.minimum_minor,
          'booking_fee_minor', r.booking_fee_minor, 'free_waiting_seconds', r.free_waiting_seconds, 'waiting_minute_minor', r.waiting_minute_minor, 'tax_percent', r.tax_bps / 100.0,
          'max_surge', r.max_surge, 'cancel_grace_seconds', r.cancel_grace_seconds, 'cancel_percent', r.cancel_bps / 100.0, 'cancel_max_minor', r.cancel_max_minor,
          'commission_percent', r.commission_bps / 100.0) ORDER BY v.sort_order), '[]')
        FROM city_categories cc JOIN vehicle_categories v ON v.code = cc.category_code JOIN pricing_rules r ON r.city_id = c.id AND r.category_code = v.code AND r.is_current
        WHERE cc.city_id = c.id AND cc.is_enabled) AS categories,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('label', w.label, 'days', w.days_of_week, 'starts_at', to_char(w.starts_at, 'HH24:MI'), 'ends_at', to_char(w.ends_at, 'HH24:MI'), 'multiplier', w.multiplier) ORDER BY w.starts_at), '[]')
        FROM peak_windows w WHERE w.city_id = c.id AND w.is_active) AS peak_hours,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('name', d.name, 'is_mandatory', d.is_mandatory, 'requires_expiry', d.requires_expiry) ORDER BY d.is_mandatory DESC, d.name), '[]')
        FROM document_types d WHERE d.country_code = c.country_code) AS driver_documents
    FROM cities c JOIN countries co ON co.code = c.country_code WHERE c.is_active AND co.is_active ORDER BY c.name`));

/** Routes between listed places only, and kept for a day, so visitors cannot run up a bill with a map provider. */
async function listedRoute(from: Record<string, any>, to: Record<string, any>): Promise<Pick<RouteResult, 'distanceMetres'>> {
  const key = `public-route:${maps().name}:${from.id}:${to.id}`;
  const kept = await redis.get(key).catch(() => null);
  if (kept) return { distanceMetres: Number(kept) };
  const { distanceMetres } = await maps().route([{ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng }]);
  await redis.set(key, distanceMetres, 'EX', 86_400).catch(() => undefined);
  return { distanceMetres };
}

route({
  method: 'get', path: '/public/fares', tag: 'Website', auth: null, summary: 'Fares now between two listed places, without an account',
  description: 'The same calculation as a quote, but it cannot be booked. Place ids come from `/public/cities`.',
  query: z.object({ from: z.uuid(), to: z.uuid() }),
}, async ({ query }) => {
  if (query.from === query.to) throw badRequest('SAME_PLACE', 'Choose two different places.');
  const found = await rows(pool, 'SELECT id, name, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng FROM places WHERE id = ANY($1)', [[query.from, query.to]]);
  const [from, to] = [query.from, query.to].map((id) => found.find((p) => p.id === id));
  if (!from || !to) throw notFound('Place');
  const city = await cityAt({ lat: from.lat, lng: from.lng });
  if (!city) throw badRequest('OUTSIDE_SERVICE_AREA', 'We do not pick up there yet.');
  const intercity = (await cityAt({ lat: to.lat, lng: to.lng }))?.id !== city.id;
  const { distanceMetres } = await listedRoute(from, to);
  const surge = await currentSurge(pool, city.id, new Date());
  return {
    from: from.name, to: to.name, currency: city.currency, distance_metres: distanceMetres, intercity, surge_multiplier: surge, route_simulated: maps().simulated,
    options: (await priceTrip(city, distanceMetres, intercity, { surge })).map(({ category, duration, fare }) => ({ category: category.code, name: category.name, seats: category.seats, duration_seconds: duration, fare: passengerFare(fare) })),
  };
});

// ---------- Contact and grievances ----------
const phone = z.string().trim().transform((v) => v.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^\+?\d{7,15}$/, 'Enter a phone number with digits only.'));
route({
  method: 'post', path: '/public/enquiries', tag: 'Website', auth: null, status: 201, summary: 'Send a question, complaint or grievance from the website',
  description: 'The reference and the email address together open the answer at `/public/enquiries/status`.',
  body: z.object({
    kind: z.enum(['question', 'complaint', 'grievance', 'lost_item', 'business']), full_name: z.string().trim().min(2, 'Enter your name.').max(80), email: z.email('Enter an email address, such as name@example.com.').max(200).toLowerCase(),
    phone: phone.optional(), ride_code: z.string().trim().toUpperCase().max(20).optional(), body: z.string().trim().min(10, 'Tell us a little more, at least 10 characters.').max(4000),
  }),
}, async ({ body }) => {
  const reference = `NW-${randomToken().replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()}`;
  const saved = await one(pool, `INSERT INTO enquiries (reference, kind, full_name, email, phone, ride_code, body) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING reference, created_at`,
    [reference, body.kind, body.full_name, body.email, body.phone ?? null, body.ride_code || null, body.body]);
  await publish([rooms.admin], EVENTS.adminChanged, { topic: 'tickets' }).catch((err) => log.warn({ err }, 'enquiry not announced'));
  return saved;
});

route({
  method: 'post', path: '/public/enquiries/status', tag: 'Website', auth: null, summary: 'Read the answer to a message sent from the website',
  body: z.object({ reference: z.string().trim().toUpperCase().max(20), email: z.email('Enter the email address you used.').toLowerCase() }),
}, async ({ body }) => {
  const e = await one(pool, 'SELECT reference, kind, status, resolution, created_at, resolved_at FROM enquiries WHERE reference = $1 AND email = $2', [body.reference, body.email]);
  if (!e) throw notFound('A message with this reference and email address');
  return e;
});

/** Tells the sender that an answer is ready. The answer itself stays on the website, so a wrong address reveals nothing. */
export async function announceAnswer(email: string, reference: string): Promise<boolean> {
  try { await sendMessage(pool, 'email', email, `Navuka: we have answered your message ${reference}. Read it on the grievance page of our website.`); return true; } catch { return false; }
}
