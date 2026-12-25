import { describe, expect, it } from 'vitest';
import { one, pool } from '@navuka/config';
import { admin, api, ok, passenger, useApi } from '../helpers/world.ts';

useApi();
const place = async (name: string, lat: number, lng: number) => (await one(pool, `INSERT INTO places (city_id, name, address, location) SELECT id, $1, $1, ST_MakePoint($3,$2)::geography FROM cities WHERE slug = 'bengaluru' RETURNING id`, [name, lat, lng]))!.id as string;
const message = { kind: 'grievance', full_name: 'Test Sender', email: 'Sender@Example.com', body: 'The driver took a longer road than shown.' };

describe('public website', () => {
  it('lists the open city with its prices and area', async () => {
    const [city] = await ok(null, 'GET', '/public/cities');
    expect(city).toMatchObject({ slug: 'bengaluru', currency: 'INR', emergency_number: '112' });
    expect(city.categories.find((c: any) => c.code === 'bike')).toMatchObject({ base_minor: 2000, per_km_minor: 800, tax_percent: 5 });
    expect(city.boundary.type).toBe('Polygon');
  });
  it('leaves out a vehicle type that is switched off', async () => {
    await pool.query("UPDATE city_categories SET is_enabled = false WHERE category_code = 'bike'");
    try {
      const [city] = await ok(null, 'GET', '/public/cities');
      expect(city.categories.map((c: any) => c.code)).not.toContain('bike');
    } finally { await pool.query("UPDATE city_categories SET is_enabled = true WHERE category_code = 'bike'"); }
  });
  it('shows the same fares as a signed-in quote', async () => {
    const [from, to] = [await place('A', 12.9755, 77.6068), await place('B', 12.9784, 77.6386)];
    const open = await ok(null, 'GET', `/public/fares?from=${from}&to=${to}`);
    const quote = await ok((await passenger()).token, 'POST', '/quotes', { stops: [{ lat: 12.9755, lng: 77.6068, address: 'A' }, { lat: 12.9784, lng: 77.6386, address: 'B' }] });
    expect(open.options.map((o: any) => [o.category, o.fare.total_minor])).toEqual(quote.options.map((o: any) => [o.category, o.fare.total_minor]));
    expect(JSON.stringify(open)).not.toContain('commission');
  });
  it('prices a trip out of the city as intercity, and refuses a pickup outside it', async () => {
    const [inside, outside] = [await place('C', 12.9755, 77.6068), await place('D', 12.3052, 76.6552)];
    const away = await ok(null, 'GET', `/public/fares?from=${inside}&to=${outside}`);
    expect(away.options.map((o: any) => o.category)).toEqual(['intercity']);
    expect((await api(null, 'GET', `/public/fares?from=${outside}&to=${inside}`)).error.code).toBe('OUTSIDE_SERVICE_AREA');
    expect((await api(null, 'GET', `/public/fares?from=${inside}&to=${inside}`)).error.code).toBe('SAME_PLACE');
  });
  it('takes a grievance, lets support answer once, and shows the answer only to the sender', async () => {
    const { reference } = await ok(null, 'POST', '/public/enquiries', message);
    const status = (email: string) => api(null, 'POST', '/public/enquiries/status', { reference: reference.toLowerCase(), email });
    expect((await status('sender@example.com')).data.status).toBe('open');
    expect((await status('someone@example.com')).status).toBe(404);
    const support = await admin('support');
    const row = (await ok(support.token, 'GET', '/admin/enquiries?per_page=100')).find((e: any) => e.reference === reference);
    const answer = (token: string) => api(token, 'POST', `/admin/enquiries/${row.id}/resolve`, { resolution: 'We refunded the difference.' });
    expect((await answer((await admin('verifier')).token)).status).toBe(403);
    expect((await answer(support.token)).data).toEqual({ resolved: true, emailed: false, email_simulated: true });
    expect((await answer(support.token)).status).toBe(404);
    expect((await status('sender@example.com')).data).toMatchObject({ status: 'resolved', resolution: 'We refunded the difference.' });
  });
  it('explains which fields are wrong', async () => {
    const r = await api(null, 'POST', '/public/enquiries', { ...message, email: 'nope', body: 'short' });
    expect(r.status).toBe(422);
    expect(r.error.details.map((d: any) => d.field).sort()).toEqual(['body', 'email']);
  });
});
