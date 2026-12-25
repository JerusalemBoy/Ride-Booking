import { describe, expect, it } from 'vitest';
import { one, pool, rideOtp, rows } from '@navuka/config';
import { RIDE_TRANSITIONS } from '@navuka/shared';
import { dispatchTick } from '@navuka/api';
import { api, book, drive, driver, goOnline, INDIRANAGAR, matched, MG_ROAD, moveTo, ok, passenger, quote, useApi } from '../helpers/world.ts';

useApi();
const due = (rideId: string) => pool.query('UPDATE rides SET next_dispatch_at = now() WHERE id = $1', [rideId]);
const statuses = async (id: string) => (await rows(pool, 'SELECT to_status FROM ride_status_history WHERE ride_id = $1 ORDER BY id', [id])).map((h) => h.to_status);

describe('a complete cash ride', () => {
  it('goes from quote to paid, with history, ledger and ratings', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    const seen = await ok(p.token, 'GET', `/rides/${ride.id}`);
    expect(seen).toMatchObject({ status: 'driver_approaching', otp: rideOtp(ride.id), driver: { name: 'Test Driver' } });
    expect(JSON.stringify(seen)).not.toContain('commission');
    expect(await ok(d.token, 'GET', `/driver/rides/${ride.id}`)).not.toHaveProperty('otp');

    const done = await drive(d, ride.id);
    expect(done).toMatchObject({ status: 'payment_pending', collect_minor: seen.total_minor });
    const paid = await ok(d.token, 'POST', `/driver/rides/${ride.id}/confirm-cash`);
    expect(paid.status).toBe('payment_completed');
    expect(await statuses(ride.id)).toEqual(['requested', 'searching', 'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified', 'ride_started', 'in_progress', 'completed', 'payment_pending', 'payment_completed']);

    const earnings = await ok(d.token, 'GET', '/driver/earnings');
    expect(earnings).toMatchObject({ today_minor: paid.earning.net_minor, balance_minor: paid.earning.net_minor - paid.total_minor, trips_today: 1 });
    expect(paid.earning.net_minor / paid.earning.gross_minor).toBeGreaterThanOrEqual(0.8);
    await ok(p.token, 'POST', `/rides/${ride.id}/rating`, { stars: 4, review: 'Good' });
    expect((await api(p.token, 'POST', `/rides/${ride.id}/rating`, { stars: 5 })).error.code).toBe('ALREADY_RATED');
    expect((await ok(p.token, 'GET', `/rides/${ride.id}`)).driver).toMatchObject({ rating: 4, location: null });
  });
});

describe('two drivers cannot take one ride', () => {
  it('lets exactly one of 30 simultaneous accepts through', async () => {
    const p = await passenger();
    const ds = await Promise.all(Array.from({ length: 30 }, () => driver({ online: false })));
    const ride = await book(p);
    for (const d of ds) {
      await goOnline(d, MG_ROAD);
      await pool.query("INSERT INTO ride_offers (ride_id, driver_id, distance_metres, eta_seconds, expires_at) VALUES ($1,$2,0,60,now() + interval '1 minute')", [ride.id, d.id]);
    }
    const offers = await rows(pool, 'SELECT id, driver_id FROM ride_offers WHERE ride_id = $1', [ride.id]);
    const token = new Map(ds.map((d) => [d.id, d.token]));
    const results = await Promise.all(offers.map((o) => api(token.get(o.driver_id)!, 'POST', `/driver/offers/${o.id}/accept`)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409 && r.error.code === 'RIDE_TAKEN')).toHaveLength(29);
    expect(await one(pool, "SELECT count(*) AS n FROM ride_offers WHERE ride_id = $1 AND status = 'accepted'", [ride.id])).toEqual({ n: 1 });
    expect((await statuses(ride.id)).filter((s) => s === 'driver_assigned')).toHaveLength(1);
  });

  it('lets one driver take only one of two rides', async () => {
    const d = await driver();
    const [a, b] = [await book(await passenger()), await book(await passenger())];
    await pool.query('DROP INDEX ride_offers_one_pending_uq');       // force the state that index normally prevents
    try {
      const ids = [];
      for (const r of [a, b]) ids.push((await one(pool, "INSERT INTO ride_offers (ride_id, driver_id, distance_metres, eta_seconds, expires_at) VALUES ($1,$2,0,60,now() + interval '1 minute') RETURNING id", [r.id, d.id]))!.id);
      const results = await Promise.all(ids.map((id) => api(d.token, 'POST', `/driver/offers/${id}/accept`)));
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    } finally {
      await pool.query("UPDATE ride_offers SET status = 'expired' WHERE status = 'pending'");
      await pool.query("CREATE UNIQUE INDEX ride_offers_one_pending_uq ON ride_offers (driver_id) WHERE status = 'pending'");
    }
  });

  it('gives each due ride to one dispatcher', async () => {
    await Promise.all(Array.from({ length: 3 }, () => driver()));
    const ride = await book(await passenger());
    await Promise.all([dispatchTick(), dispatchTick(), dispatchTick(), dispatchTick()]);
    expect(await one(pool, 'SELECT count(*) AS n, count(DISTINCT driver_id) AS d FROM ride_offers WHERE ride_id = $1', [ride.id])).toEqual({ n: 3, d: 3 });
  });
});

describe('matching', () => {
  it('offers only to eligible, nearby, unblocked drivers with the right vehicle', async () => {
    const p = await passenger();
    const good = await driver();
    const [bike, far, expired, blocked, stale] = [await driver({ categories: ['bike'] }), await driver({ at: { lat: 13.19, lng: 77.70 } }), await driver(), await driver(), await driver()];
    await pool.query("UPDATE driver_documents SET expires_on = current_date - 1 WHERE driver_id = $1 AND type_code = 'insurance'", [expired.id]);
    await pool.query('INSERT INTO driver_blocks (passenger_id, driver_id) VALUES ($1,$2)', [p.id, blocked.id]);
    await pool.query("UPDATE driver_locations SET updated_at = now() - interval '10 minutes' WHERE driver_id = $1", [stale.id]);
    const ride = await book(p);
    await dispatchTick();
    expect((await rows(pool, 'SELECT driver_id FROM ride_offers WHERE ride_id = $1', [ride.id])).map((o) => o.driver_id)).toEqual([good.id]);
    for (const d of [bike, far, expired, blocked, stale]) expect(await ok(d.token, 'GET', '/driver/offers')).toEqual([]);
  });

  it('widens the search until it reaches a driver', async () => {
    const d = await driver({ at: { lat: 13.02, lng: 77.6068 } });   // about 5 km away
    const ride = await book(await passenger());
    for (let i = 0; i < 4 && !(await ok(d.token, 'GET', '/driver/offers')).length; i++) { await due(ride.id); await dispatchTick(); }
    expect(await ok(d.token, 'GET', '/driver/offers')).toHaveLength(1);
    expect((await one(pool, 'SELECT search_radius_m FROM rides WHERE id = $1', [ride.id]))!.search_radius_m).toBe(6000);
  });

  it('moves on after an expired offer and never asks the same driver twice', async () => {
    const first = await driver();
    const ride = await book(await passenger());
    await dispatchTick();
    const [offer] = await ok(first.token, 'GET', '/driver/offers');
    await pool.query("UPDATE ride_offers SET expires_at = now() - interval '1 second' WHERE id = $1", [offer.id]);
    expect((await api(first.token, 'POST', `/driver/offers/${offer.id}/accept`)).error.code).toBe('OFFER_EXPIRED');
    const second = await driver();
    await due(ride.id); await dispatchTick();
    expect(await ok(first.token, 'GET', '/driver/offers')).toEqual([]);
    expect(await ok(second.token, 'GET', '/driver/offers')).toHaveLength(1);
  });

  it('looks for someone else when a driver gives up', async () => {
    const [p, first] = [await passenger(), await driver()];
    const ride = await matched(p, first);
    const second = await driver();
    await ok(first.token, 'POST', `/driver/rides/${ride.id}/cancel`, { reason: 'vehicle_problem' });
    expect(await ok(p.token, 'GET', `/rides/${ride.id}`)).toMatchObject({ status: 'searching', driver: null });
    await dispatchTick();
    expect(await ok(second.token, 'GET', '/driver/offers')).toHaveLength(1);
    expect(await ok(first.token, 'GET', '/driver/offers')).toEqual([]);
  });

  it('cancels free of charge when nobody is found in time', async () => {
    const p = await passenger();
    const ride = await book(p);
    await pool.query("UPDATE rides SET search_started_at = now() - interval '10 minutes' WHERE id = $1", [ride.id]);
    await dispatchTick();
    expect(await ok(p.token, 'GET', `/rides/${ride.id}`)).toMatchObject({ status: 'cancelled', cancelled_by: 'system', cancel_reason: 'no_driver_found' });
  });

  it('starts looking for a scheduled ride near its time', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await book(p, { quoteExtra: { scheduled_for: new Date(Date.now() + 2 * 3600_000).toISOString() } });
    expect(ride.status).toBe('requested');
    await dispatchTick();
    expect(await ok(d.token, 'GET', '/driver/offers')).toEqual([]);
    await due(ride.id); await dispatchTick(); await dispatchTick();
    expect(await ok(d.token, 'GET', '/driver/offers')).toHaveLength(1);
  });
});

describe('booking rules', () => {
  it('returns the same ride when a booking is retried, even in parallel', async () => {
    const p = await passenger();
    const q = await quote(p);
    const body = { quote_id: q.id, category: 'economy', payment_method: 'cash' };
    const made = await Promise.all(Array.from({ length: 8 }, () => api(p.token, 'POST', '/rides', body)));
    expect(new Set(made.map((r) => r.data?.id)).size).toBe(1);
    expect(made.every((r) => r.status === 201)).toBe(true);
  });
  it('allows one live ride per passenger, with parallel requests too', async () => {
    const p = await passenger();
    const qs = await Promise.all([quote(p), quote(p), quote(p)]);
    const made = await Promise.all(qs.map((q) => api(p.token, 'POST', '/rides', { quote_id: q.id, category: 'economy', payment_method: 'cash' })));
    expect(made.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });
  it('ignores a price sent by the client', async () => {
    const p = await passenger();
    const q = await quote(p);
    const ride = await ok(p.token, 'POST', '/rides', { quote_id: q.id, category: 'economy', payment_method: 'cash', total_minor: 1, fare: { total_minor: 1 } });
    expect(ride.total_minor).toBe(q.options.find((o: any) => o.category === 'economy').fare.total_minor);
  });
  it('refuses expired, foreign and closed options', async () => {
    const [p, other] = [await passenger(), await passenger()];
    const q = await quote(p);
    const body = { quote_id: q.id, category: 'economy', payment_method: 'cash' };
    expect((await api(other.token, 'POST', '/rides', body)).status).toBe(404);
    await pool.query("UPDATE city_categories SET is_enabled = false WHERE category_code = 'economy'");
    expect((await api(p.token, 'POST', '/rides', body)).error.code).toBe('CATEGORY_CLOSED');
    expect((await quote(p)).options.map((o: any) => o.category)).not.toContain('economy');
    await pool.query("UPDATE city_categories SET is_enabled = true WHERE category_code = 'economy'");
    await pool.query("UPDATE fare_quotes SET expires_at = now() - interval '1 second' WHERE id = $1", [q.id]);
    expect((await api(p.token, 'POST', '/rides', body)).error.code).toBe('QUOTE_EXPIRED');
  });
  it('keeps to the service area, and offers intercity cars beyond it', async () => {
    const p = await passenger();
    const delhi = { lat: 28.61, lng: 77.21, address: 'Delhi' };
    const mysuru = { lat: 12.3052, lng: 76.6552, address: 'Mysuru' };
    expect((await api(p.token, 'POST', '/quotes', { stops: [delhi, MG_ROAD] })).error.code).toBe('OUTSIDE_SERVICE_AREA');
    expect((await quote(p, { stops: [MG_ROAD, mysuru] })).options.map((o: any) => o.category)).toEqual(['intercity']);
  });
  it('applies peak pricing during its hours only, and shows it', async () => {
    const p = await passenger();
    const plain = (await quote(p)).options[0].fare;
    await pool.query("INSERT INTO peak_windows (city_id, label, days_of_week, starts_at, ends_at, multiplier) SELECT id, 'test', '{0,1,2,3,4,5,6}', '00:00', '23:59:59', 1.3 FROM cities LIMIT 1");
    const peak = (await quote(p)).options[0].fare;
    await pool.query("DELETE FROM peak_windows WHERE label = 'test'");
    expect(plain.surge_minor).toBe(0);
    expect(peak).toMatchObject({ surge_multiplier: 1.3 });
    expect(peak.total_minor).toBeGreaterThan(plain.total_minor);
  });
  it('checks promotional codes again at booking', async () => {
    const code = `T${Date.now() % 1e8}`;
    await pool.query("INSERT INTO promotions (code, title, country_code, percent_bps, max_discount_minor, per_user_limit, total_limit, ends_at) VALUES ($1,'t','IN',1000,99999,1,1,now() + interval '1 day')", [code]);
    const [a, b] = [await passenger(), await passenger()];
    const [qa, qb] = [await quote(a, { promo_code: code.toLowerCase() }), await quote(b, { promo_code: code })];
    expect(qa.options[0].fare.discount_minor).toBeGreaterThan(0);
    const made = await Promise.all([[a, qa], [b, qb]].map(([p, q]) => api(p.token, 'POST', '/rides', { quote_id: q.id, category: 'economy', payment_method: 'cash' })));
    expect(made.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await api(a.token, 'POST', '/quotes', { stops: [MG_ROAD, INDIRANAGAR], promo_code: 'NOPE' })).error.code).toBe('PROMO_INVALID');
  });
});

describe('cancelling', () => {
  it('is free early, needs consent to a fee later, and bills it once on the next ride', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    expect((await ok(p.token, 'GET', `/rides/${ride.id}/cancellation`)).fee_minor).toBe(0);
    await pool.query("UPDATE rides SET assigned_at = now() - interval '5 minutes' WHERE id = $1", [ride.id]);
    const { fee_minor: fee } = await ok(p.token, 'GET', `/rides/${ride.id}/cancellation`);
    expect(fee).toBeGreaterThan(0);
    const surprise = await api(p.token, 'POST', `/rides/${ride.id}/cancel`, { reason: 'late' });
    expect(surprise.error).toMatchObject({ code: 'CANCELLATION_FEE_CHANGED', details: { fee_minor: fee } });
    await ok(p.token, 'POST', `/rides/${ride.id}/cancel`, { reason: 'late', accepted_fee_minor: fee });

    const other = await driver();
    await pool.query('UPDATE drivers SET is_online = false WHERE user_id = $1', [d.id]);
    expect((await quote(p)).options[0].fare.dues_minor).toBe(fee);
    const next = await matched(p, other);
    await drive(other, next.id);
    await ok(other.token, 'POST', `/driver/rides/${next.id}/confirm-cash`);
    expect((await quote(p)).options[0].fare.dues_minor).toBe(0);
    expect((await ok(d.token, 'GET', '/driver/earnings')).balance_minor).toBe(fee);
  });
  it('is refused once the trip has started', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/arrive`);
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/verify-otp`, { otp: rideOtp(ride.id) });
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/start`);
    expect((await api(p.token, 'POST', `/rides/${ride.id}/cancel`, { reason: 'x', accepted_fee_minor: 99999 })).error.code).toBe('TOO_LATE_TO_CANCEL');
    await moveTo(d, INDIRANAGAR); await ok(d.token, 'POST', `/driver/rides/${ride.id}/complete`);
  });
});

describe('trip steps', () => {
  it('needs the driver at the pickup point and locks after five wrong codes', async () => {
    const [p, d] = [await passenger(), await driver({ at: { lat: 12.985, lng: 77.6068 } })];
    const ride = await matched(p, d);
    expect((await api(d.token, 'POST', `/driver/rides/${ride.id}/arrive`)).error.code).toBe('NOT_AT_PICKUP');
    await moveTo(d, MG_ROAD);
    expect((await api(d.token, 'POST', `/driver/rides/${ride.id}/start`)).error.code).toBe('WRONG_RIDE_STATE');
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/arrive`);
    const wrong = rideOtp(ride.id) === '0000' ? '0001' : '0000';
    for (let i = 0; i < 5; i++) expect((await api(d.token, 'POST', `/driver/rides/${ride.id}/verify-otp`, { otp: wrong })).error.code).toBe('OTP_WRONG');
    expect((await api(d.token, 'POST', `/driver/rides/${ride.id}/verify-otp`, { otp: rideOtp(ride.id) })).status).toBe(429);
  });
  it('charges for waiting beyond the free time', async () => {
    const [p, d] = [await passenger(), await driver()];
    const ride = await matched(p, d);
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/arrive`);
    await pool.query("UPDATE rides SET arrived_at = now() - interval '300 seconds' WHERE id = $1", [ride.id]);
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/verify-otp`, { otp: rideOtp(ride.id) });
    await ok(d.token, 'POST', `/driver/rides/${ride.id}/start`);
    await moveTo(d, INDIRANAGAR);
    const done = await ok(d.token, 'POST', `/driver/rides/${ride.id}/complete`);
    expect([400, 600]).toContain(done.earning.waiting_minor);   // 120 seconds over, plus the moment the test takes
    expect(done.total_minor).toBeGreaterThan(ride.total_minor);
  });
  it('charges less when a trip ends early', async () => {
    const [p, d] = [await passenger(), await driver()];
    const far = { lat: 12.8452, lng: 77.6602, address: 'Electronic City' };
    const ride = await matched(p, d, { quoteExtra: { stops: [MG_ROAD, far] } });
    expect((await drive(d, ride.id, INDIRANAGAR)).total_minor).toBeLessThan(ride.total_minor / 2);
  });
  it('rejects impossible status changes in the database itself', async () => {
    const ride = await book(await passenger());
    await expect(pool.query("UPDATE rides SET status = 'requested' WHERE id = $1", [ride.id])).rejects.toThrow(/invalid ride transition/);
    const table = await rows(pool, 'SELECT from_status || \'>\' || to_status AS t FROM ride_transitions');
    expect(table.map((r) => r.t).sort()).toEqual(Object.entries(RIDE_TRANSITIONS).flatMap(([f, to]) => to.map((t) => `${f}>${t}`)).sort());
  });
});
