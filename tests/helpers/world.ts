import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { encrypt, hashPassword, one, pool, recordLocation, redis, rideOtp, signAccess, type Audience } from '@navuka/config';
import { createApp, dispatchTick } from '@navuka/api';

export const MG_ROAD = { lat: 12.9755, lng: 77.6068, address: 'MG Road' };
export const INDIRANAGAR = { lat: 12.9784, lng: 77.6386, address: 'Indiranagar' };
let base = '';
let serial = 0;
export const unique = () => String(Date.now() % 1e6).padStart(6, '0') + String(serial++).padStart(3, '0');
export const baseUrl = () => base;

/** Starts the real app on a free port for the test file. */
export function useApi(): void {
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;
  beforeAll(async () => {
    server = createApp().listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(async () => {
    // Every test starts with an empty street.
    await pool.query('UPDATE drivers SET is_online = false');
    await pool.query("UPDATE rides SET status = 'cancelled' WHERE status IN ('requested','searching','driver_assigned','driver_approaching','driver_arrived','otp_verified')");
    await pool.query("UPDATE ride_offers SET status = 'expired' WHERE status = 'pending'");
    // Peak pricing depends on the clock. Tests that need it switch it on.
    await pool.query('UPDATE peak_windows SET is_active = false');
  });
  afterAll(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await pool.end(); await redis.quit(); });
}

export interface Reply { status: number; data: any; meta: any; error: { code: string; message: string; details?: any } }
export async function api(token: string | null, method: string, path: string, body?: unknown): Promise<Reply> {
  const res = await fetch(`${base}/v1${path}`, {
    method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...(await res.json() as object) } as Reply;
}
export async function ok(token: string | null, method: string, path: string, body?: unknown): Promise<any> {
  const r = await api(token, method, path, body);
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.error)}`);
  return r.data;
}

export interface Person { id: string; token: string }
const person = async (name: string, audience: Audience, email?: string): Promise<Person> => {
  const id = (await one(pool, "INSERT INTO users (phone, email, full_name, country_code) VALUES ($1,$2,$3,'IN') RETURNING id", [`+919${unique()}`, email ?? null, name]))!.id;
  return { id, token: await signAccess({ userId: id, audience, family: randomUUID() }) };
};
export async function passenger(): Promise<Person> {
  const p = await person('Test Passenger', 'passenger');
  await pool.query('INSERT INTO passengers (user_id) VALUES ($1)', [p.id]);
  return p;
}
export async function driver(o: { at?: { lat: number; lng: number }; categories?: string[]; online?: boolean; approved?: boolean } = {}): Promise<Person> {
  const p = await person('Test Driver', 'driver');
  const approved = o.approved ?? true;
  await pool.query("INSERT INTO drivers (user_id, city_id, verification_status, approved_at, payout_account_ref) SELECT $1, id, $2, now(), 'sim' FROM cities WHERE slug = 'bengaluru'", [p.id, approved ? 'approved' : 'pending']);
  const v = (await one(pool, "INSERT INTO vehicles (driver_id, registration_no, make, model, colour, status) VALUES ($1,$2,'Test','Car','White','approved') RETURNING id", [p.id, `T${unique()}`]))!.id;
  for (const c of o.categories ?? ['economy']) await pool.query('INSERT INTO vehicle_category_links VALUES ($1,$2)', [v, c]);
  await pool.query(`INSERT INTO driver_documents (driver_id, country_code, type_code, storage_key, mime_type, expires_on, status) SELECT $1,'IN',code,'x','image/png',current_date + 100,'approved' FROM document_types WHERE country_code = 'IN'`, [p.id]);
  if (o.online ?? approved) await goOnline(p, o.at ?? MG_ROAD);
  return p;
}
export async function goOnline(d: Person, at: { lat: number; lng: number }): Promise<void> {
  await pool.query('UPDATE drivers SET is_online = true WHERE user_id = $1', [d.id]);
  await moveTo(d, at);
}
export const moveTo = (d: Person, at: { lat: number; lng: number }) => recordLocation(d.id, { lat: at.lat, lng: at.lng, simulated: true });

export const ADMIN_PASSWORD = 'correct horse battery';
export const ADMIN_SECRET = '3132333435363738393031323334353637383930';
export async function admin(role: string, email = `${unique()}@test.example`): Promise<Person & { email: string }> {
  const p = await person(`Test ${role}`, 'admin', email);
  await pool.query('INSERT INTO admins (user_id, role_code, password_hash, totp_secret) VALUES ($1,$2,$3,$4)', [p.id, role, await hashPassword(ADMIN_PASSWORD), encrypt(ADMIN_SECRET)]);
  return { ...p, email };
}

export const quote = (p: Person, extra: object = {}) => ok(p.token, 'POST', '/quotes', { stops: [MG_ROAD, INDIRANAGAR], ...extra });
export async function book(p: Person, o: { category?: string; payment_method?: string; quoteExtra?: object } = {}): Promise<any> {
  const q = await quote(p, o.quoteExtra);
  return ok(p.token, 'POST', '/rides', { quote_id: q.id, category: o.category ?? 'economy', payment_method: o.payment_method ?? 'cash' });
}
/** Books, dispatches and has the given driver accept. */
export async function matched(p: Person, d: Person, o: Parameters<typeof book>[1] = {}): Promise<any> {
  const ride = await book(p, o);
  await dispatchTick();
  const [offer] = await ok(d.token, 'GET', '/driver/offers');
  await ok(d.token, 'POST', `/driver/offers/${offer.id}/accept`);
  return ride;
}
/** Takes a matched ride to the point where payment is due. */
export async function drive(d: Person, rideId: string, dropoff = INDIRANAGAR): Promise<any> {
  await moveTo(d, MG_ROAD);
  await ok(d.token, 'POST', `/driver/rides/${rideId}/arrive`);
  await ok(d.token, 'POST', `/driver/rides/${rideId}/verify-otp`, { otp: rideOtp(rideId) });
  await ok(d.token, 'POST', `/driver/rides/${rideId}/start`);
  await moveTo(d, dropoff);
  return ok(d.token, 'POST', `/driver/rides/${rideId}/complete`);
}
