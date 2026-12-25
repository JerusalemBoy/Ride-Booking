import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { one, pool, signAccess, totpCode } from '@navuka/config';
import { signWebhook } from '@navuka/api';
import { ADMIN_PASSWORD, ADMIN_SECRET, admin, api, baseUrl, book, drive, driver, matched, ok, passenger, unique, useApi } from '../helpers/world.ts';

useApi();
const signIn = async (phone: string, audience = 'passenger') => {
  const c = await ok(null, 'POST', '/auth/otp/request', { phone });
  return ok(null, 'POST', '/auth/otp/verify', { challenge_id: c.challenge_id, code: c.demo_code, audience });
};
const webhook = (event: object, signature?: string) => {
  const raw = JSON.stringify(event);
  return fetch(`${baseUrl()}/webhooks/simulated`, { method: 'POST', body: raw, headers: { 'x-navuka-signature': signature ?? signWebhook(raw) } });
};

describe('signing in', () => {
  it('creates one account per phone and accepts a code once', async () => {
    const phone = `+919${unique()}`;
    const c = await ok(null, 'POST', '/auth/otp/request', { phone });
    const body = { challenge_id: c.challenge_id, code: c.demo_code, audience: 'passenger' };
    const both = await Promise.all([api(null, 'POST', '/auth/otp/verify', body), api(null, 'POST', '/auth/otp/verify', body)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 400]);
    expect((await signIn(phone)).is_new).toBe(false);
  });
  it('locks a code after five wrong guesses, even in parallel', async () => {
    const c = await ok(null, 'POST', '/auth/otp/request', { phone: `+919${unique()}` });
    const wrong = c.demo_code === '000000' ? '111111' : '000000';
    await Promise.all(Array.from({ length: 5 }, () => api(null, 'POST', '/auth/otp/verify', { challenge_id: c.challenge_id, code: wrong, audience: 'passenger' })));
    expect((await api(null, 'POST', '/auth/otp/verify', { challenge_id: c.challenge_id, code: c.demo_code, audience: 'passenger' })).error.code).toBe('OTP_INVALID');
  });
  it('refuses numbers from closed countries', async () => expect((await api(null, 'POST', '/auth/otp/request', { phone: '+14155550123' })).error.code).toBe('PHONE_NOT_SUPPORTED'));
  it('rotates refresh tokens, and signs out the device when an old one is reused', async () => {
    const s = await signIn(`+919${unique()}`);
    const next = await ok(null, 'POST', '/auth/refresh', { refresh_token: s.refresh_token });
    expect((await api(null, 'POST', '/auth/refresh', { refresh_token: s.refresh_token })).status).toBe(401);
    expect((await api(null, 'POST', '/auth/refresh', { refresh_token: next.refresh_token })).status).toBe(401);
  });
  it('ends a session on logout', async () => {
    const s = await signIn(`+919${unique()}`);
    await ok(s.access_token, 'POST', '/auth/logout');
    expect((await api(null, 'POST', '/auth/refresh', { refresh_token: s.refresh_token })).status).toBe(401);
  });
  it('needs a password and an authenticator code for administrators, and locks after five failures', async () => {
    const a = await admin('finance');
    expect(await ok(null, 'POST', '/auth/admin/login', { email: a.email, password: ADMIN_PASSWORD })).toMatchObject({ mfa_required: true });
    expect((await ok(null, 'POST', '/auth/admin/login', { email: a.email, password: ADMIN_PASSWORD, code: totpCode(ADMIN_SECRET) })).access_token).toBeTruthy();
    for (let i = 0; i < 5; i++) expect((await api(null, 'POST', '/auth/admin/login', { email: a.email, password: 'wrong' })).status).toBe(401);
    expect((await api(null, 'POST', '/auth/admin/login', { email: a.email, password: ADMIN_PASSWORD })).error.code).toBe('ACCOUNT_LOCKED');
  });
});

describe('access control', () => {
  it('rejects missing, forged and wrong-audience tokens', async () => {
    const p = await passenger();
    expect((await api(null, 'GET', '/me')).status).toBe(401);
    expect((await api(p.token.slice(0, -3) + 'abc', 'GET', '/me')).status).toBe(401);
    expect((await api(p.token, 'GET', '/admin/overview')).status).toBe(403);
    expect((await api(p.token, 'GET', '/driver/offers')).status).toBe(403);
    // A passenger who asks for an administrator token audience still has no role behind it.
    expect((await api(await signAccess({ userId: p.id, audience: 'admin', family: randomUUID() }), 'GET', '/admin/overview')).status).toBe(403);
  });
  it('hides rides from everyone but their own passenger and driver', async () => {
    const [p, d, stranger, otherDriver] = [await passenger(), await driver(), await passenger(), await driver({ online: false })];
    const ride = await matched(p, d);
    for (const path of ['', '/messages', '/cancellation']) expect((await api(stranger.token, 'GET', `/rides/${ride.id}${path}`)).status).toBe(404);
    expect((await api(stranger.token, 'POST', `/rides/${ride.id}/cancel`, { reason: 'x' })).status).toBe(404);
    expect((await api(otherDriver.token, 'POST', `/driver/rides/${ride.id}/arrive`)).status).toBe(404);
  });
  it('gives each administrator role only its own work', async () => {
    const [support, finance, verifier, ops] = [await admin('support'), await admin('finance'), await admin('verifier'), await admin('operations')];
    const p = await passenger();
    expect((await api(support.token, 'POST', `/admin/passengers/${p.id}/status`, { status: 'suspended', reason: 'test' })).status).toBe(403);
    expect((await api(verifier.token, 'GET', '/admin/overview')).status).toBe(403);
    expect((await api(finance.token, 'GET', '/admin/drivers')).status).toBe(403);
    expect((await api(ops.token, 'GET', '/admin/audit')).status).toBe(403);
    expect((await ok(ops.token, 'GET', '/admin/overview')).money).toBeNull();
    expect((await ok(support.token, 'GET', '/admin/passengers')).every((x: any) => x.phone.includes('•') && x.email === null)).toBe(true);
  });
  it('stops a suspended passenger at once', async () => {
    const [ops, p] = [await admin('operations'), await passenger()];
    await ok(ops.token, 'POST', `/admin/passengers/${p.id}/status`, { status: 'suspended', reason: 'Test' });
    expect((await api(p.token, 'GET', '/me')).error.code).toBe('ACCOUNT_SUSPENDED');
  });
  it('treats hostile text as text', async () => {
    const ops = await admin('operations');
    expect((await api(ops.token, 'GET', `/admin/rides?q=${encodeURIComponent("'; DROP TABLE rides; --")}`)).status).toBe(200);
    expect((await api(null, 'GET', '/service-area?lat=abc&lng=1')).error.code).toBe('VALIDATION_FAILED');
    expect((await one(pool, 'SELECT count(*) AS n FROM rides'))!.n).toBeGreaterThan(0);
  });
  it('sends security headers and no foreign origin', async () => {
    const r = await fetch(`${baseUrl()}/health`, { headers: { origin: 'https://evil.example' } });
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect(r.headers.get('x-powered-by')).toBeNull();
  });
});

describe('driver approval', () => {
  it('keeps unapproved drivers offline, and lets a complete one through', async () => {
    const s = await signIn(`+919${unique()}`, 'driver');
    const t = s.access_token as string;
    const o = await ok(t, 'GET', '/driver/registration-options');
    const vehicle = { registration_no: `ka 01 ${unique().slice(0, 6)}`, make: 'Tata', model: 'Tigor', colour: 'Blue', categories: ['economy'], permit_expires_on: '2099-01-01' };
    await ok(t, 'PUT', '/driver/registration', { full_name: 'New Driver', city_id: o.cities[0].id, vehicle });
    const location = { lat: 12.97, lng: 77.6 };
    expect((await api(t, 'PUT', '/driver/online', { online: true, location })).error.code).toBe('NOT_VERIFIED');

    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const send = (type: string, data: Buffer, extra: Record<string, string> = {}) => {
      const f = new FormData();
      f.set('type', type); f.set('file', new Blob([new Uint8Array(data)]), 'x.png');
      for (const [k, v] of Object.entries(extra)) f.set(k, v);
      return fetch(`${baseUrl()}/v1/driver/documents`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: f });
    };
    expect((await send('identity', Buffer.from('<script>alert(1)</script>'))).status).toBe(400);
    expect((await send('insurance', png)).status).toBe(400);
    for (const d of o.documents) expect((await send(d.code, png, { number: 'ABCD123456', ...(d.requires_expiry ? { expires_on: '2099-01-01' } : {}) })).status).toBe(201);
    expect((await ok(t, 'GET', '/driver/me')).verification_status).toBe('pending');
    expect((await one(pool, "SELECT number_last4 FROM driver_documents WHERE driver_id = $1 AND type_code = 'identity'", [s.user_id]))!.number_last4).toBe('3456');

    const verifier = await admin('verifier');
    const approve = () => api(verifier.token, 'POST', `/admin/drivers/${s.user_id}/decision`, { decision: 'approve' });
    expect((await approve()).error.code).toBe('REQUIREMENTS_MISSING');
    expect((await one(pool, 'SELECT status FROM vehicles WHERE driver_id = $1', [s.user_id]))!.status).toBe('pending');   // rolled back
    for (const d of (await ok(verifier.token, 'GET', `/admin/drivers/${s.user_id}`)).documents) {
      const file = await fetch(`${baseUrl()}/v1/admin/documents/${d.id}/file`, { headers: { authorization: `Bearer ${verifier.token}` } });
      expect(Buffer.from(await file.arrayBuffer()).equals(png)).toBe(true);
      await ok(verifier.token, 'POST', `/admin/documents/${d.id}/review`, { decision: 'approved' });
    }
    expect((await approve()).status).toBe(200);
    expect((await ok(t, 'PUT', '/driver/online', { online: true, location })).online).toBe(true);
    await ok(verifier.token, 'POST', `/admin/drivers/${s.user_id}/decision`, { decision: 'suspend', note: 'Test reason' });
    expect(await ok(t, 'GET', '/driver/me')).toMatchObject({ verification_status: 'suspended', is_online: false });
  });
});

describe('payments', () => {
  it('fails, retries and settles once, however often the gateway repeats itself', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d, { payment_method: 'upi' });
    await drive(d, ride.id);
    expect((await api(d.token, 'POST', `/driver/rides/${ride.id}/confirm-cash`)).error.code).toBe('NOT_CASH');
    const pay = (await ok(p.token, 'GET', `/rides/${ride.id}`)).payment;
    const first = await ok(p.token, 'POST', `/payments/${pay.id}/checkout`);
    expect(first).toMatchObject({ simulated: true });
    await ok(p.token, 'POST', `/demo/gateway/${first.order_id}`, { outcome: 'failure' });
    expect((await ok(p.token, 'GET', `/rides/${ride.id}`))).toMatchObject({ status: 'payment_pending', payment: { last_failure: 'declined_by_bank' } });

    const retry = await ok(p.token, 'POST', `/payments/${pay.id}/checkout`);
    const event = { event_id: randomUUID(), type: 'payment.captured', order_id: retry.order_id, payment_id: randomUUID(), amount_minor: retry.amount_minor };
    expect((await webhook(event, 'f'.repeat(64))).status).toBe(401);
    expect((await webhook({ ...event, amount_minor: 1 })).status).toBe(409);
    const replies = await Promise.all(Array.from({ length: 6 }, () => webhook(event)));
    expect((await Promise.all(replies.map((r) => r.json() as Promise<any>))).filter((r) => r.data.result === 'processed')).toHaveLength(1);
    expect(await one(pool, "SELECT count(*) AS n, sum(amount_minor) AS net FROM driver_earnings WHERE ride_id = $1", [ride.id])).toMatchObject({ n: 2 });
    expect((await ok(p.token, 'GET', `/rides/${ride.id}`)).status).toBe('payment_completed');
    expect((await api(p.token, 'POST', `/payments/${pay.id}/checkout`)).error.code).toBe('ALREADY_PAID');
  });

  it('pays out the balance once and restores it on rejection', async () => {
    const [p, d, finance] = [await passenger(), await driver(), await admin('finance')];
    const ride = await matched(p, d, { payment_method: 'card' });
    await drive(d, ride.id);
    const { payment } = await ok(p.token, 'GET', `/rides/${ride.id}`);
    await ok(p.token, 'POST', `/demo/gateway/${(await ok(p.token, 'POST', `/payments/${payment.id}/checkout`)).order_id}`, { outcome: 'success' });
    expect((await api(d.token, 'POST', '/driver/payouts')).error.code).toBe('BALANCE_TOO_LOW');
    await pool.query("INSERT INTO driver_earnings (driver_id, kind, amount_minor, currency) VALUES ($1,'bonus',20000,'INR')", [d.id]);
    const before = (await ok(d.token, 'GET', '/driver/earnings')).balance_minor;
    const asks = await Promise.all([api(d.token, 'POST', '/driver/payouts'), api(d.token, 'POST', '/driver/payouts')]);
    expect(asks.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await ok(d.token, 'GET', '/driver/earnings')).balance_minor).toBe(0);
    await ok(finance.token, 'POST', `/admin/payouts/${asks.find((r) => r.status === 201)!.data.id}/decision`, { decision: 'rejected' });
    expect((await ok(d.token, 'GET', '/driver/earnings')).balance_minor).toBe(before);
  });

  it('refunds a disputed cash ride as credit, which pays for the next one', async () => {
    const [p, d, support, finance] = [await passenger(), await driver(), await admin('support'), await admin('finance')];
    const ride = await matched(p, d);
    await drive(d, ride.id);
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/confirm-cash`);
    const ticket = await ok(p.token, 'POST', `/rides/${ride.id}/dispute`, { subject: 'Wrong fare', body: 'Too high' });
    expect((await api(support.token, 'POST', `/admin/tickets/${ticket.id}/resolve`, { resolution: 'Refund', refund_minor: 5000 })).error.code).toBe('REFUND_NOT_ALLOWED');
    expect((await api(finance.token, 'POST', `/admin/tickets/${ticket.id}/resolve`, { resolution: 'Refund', refund_minor: 9_999_999 })).error.code).toBe('REFUND_TOO_HIGH');
    await ok(finance.token, 'POST', `/admin/tickets/${ticket.id}/resolve`, { resolution: 'Refund', refund_minor: 5000 });
    expect((await ok(p.token, 'GET', '/me')).credit_minor).toBe(5000);
    const next = await book(p);
    expect(next.fare.credit_minor).toBe(5000);
    expect((await ok(p.token, 'GET', '/me')).credit_minor).toBe(0);
    await ok(p.token, 'POST', `/rides/${next.id}/cancel`, { reason: 'test' });
    expect((await ok(p.token, 'GET', '/me')).credit_minor).toBe(5000);
  });
});

describe('prices and records', () => {
  it('versions prices, keeps country limits and records who changed them', async () => {
    const root = await admin('super_admin');
    const city = (await ok(root.token, 'GET', '/admin/pricing')).cities.find((c: any) => c.name === 'Bengaluru');
    const { id: _i, city_id: _c, category_code: _k, is_current: _u, created_by: _b, created_at: _a, ...rule } = city.categories.find((c: any) => c.category === 'premium').rule;
    const path = `/admin/pricing/${city.id}/premium`;
    expect((await api(root.token, 'PUT', path, { ...rule, commission_bps: 2500 })).error.code).toBe('ABOVE_COUNTRY_LIMIT');
    expect((await api(root.token, 'PUT', path, { ...rule, max_surge: 3 })).error.code).toBe('ABOVE_COUNTRY_LIMIT');
    await ok(root.token, 'PUT', path, { ...rule, base_minor: rule.base_minor + 100 });
    expect((await one(pool, "SELECT count(*) AS n, count(*) FILTER (WHERE is_current) AS cur FROM pricing_rules WHERE category_code = 'premium'"))).toEqual({ n: 2, cur: 1 });
    expect((await ok(root.token, 'GET', '/admin/audit'))[0]).toMatchObject({ action: 'pricing.update', details: { changes: { base_minor: { from: rule.base_minor } } } });
    await expect(pool.query("DELETE FROM audit_logs")).rejects.toThrow(/append-only/);
  });
});

describe('safety and privacy', () => {
  it('says exactly what an SOS did', async () => {
    const [p, d] = [await passenger(), await driver()];
    await ok(p.token, 'POST', '/me/emergency-contacts', { full_name: 'Friend', phone: '+91 98765 43210' });
    const ride = await matched(p, d);
    expect(await ok(p.token, 'POST', `/rides/${ride.id}/incidents`, { kind: 'sos', lat: 12.97, lng: 77.6 })).toMatchObject({ support_alerted: true, contacts_messaged: 0, contacts_simulated: 1, emergency_services_contacted: false, emergency_number: '112' });
    expect((await ok((await admin('support')).token, 'GET', '/admin/incidents'))[0]).toMatchObject({ kind: 'sos', ride_code: ride.code });
  });
  it('shares a trip without private details', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    const { url } = await ok(p.token, 'POST', `/rides/${ride.id}/share`);
    const shared = await ok(null, 'GET', `/shared-trips/${url.split('/').pop()}`);
    expect(shared).toMatchObject({ passenger_first_name: 'Test', driver: { first_name: 'Test' } });
    expect(JSON.stringify(shared)).not.toMatch(/otp|phone|fare|payment/);
    expect((await api(null, 'GET', `/shared-trips/${'x'.repeat(43)}`)).status).toBe(404);
  });
  it('deletes personal details and keeps the ride record', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    expect((await api(p.token, 'DELETE', '/me')).error.code).toBe('RIDE_OPEN');
    await ok(p.token, 'POST', `/rides/${ride.id}/cancel`, { reason: 'test' });
    await ok(p.token, 'DELETE', '/me');
    expect((await api(p.token, 'GET', '/me')).status).toBe(401);
    expect(await one(pool, 'SELECT phone, email, full_name FROM users WHERE id = $1', [p.id])).toEqual({ phone: null, email: null, full_name: 'Deleted user' });
    expect(await one(pool, 'SELECT id FROM rides WHERE id = $1', [ride.id])).toBeTruthy();
  });
});
