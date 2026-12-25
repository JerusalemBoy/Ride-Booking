import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { one, pool } from '@navuka/config';
import { api, driver, INDIRANAGAR, matched, ok, passenger, useApi, type Person } from '../helpers/world.ts';

useApi();
const PORT = '4391';
let service: ChildProcess;
const open: Socket[] = [];
beforeAll(async () => {
  service = spawn(process.execPath, ['--import', 'tsx', 'services/realtime/src/server.ts'], { env: { ...process.env, REALTIME_PORT: PORT }, stdio: 'inherit' });
  for (let i = 0; i < 80 && !(await fetch(`http://localhost:${PORT}/health`).then((r) => r.ok, () => false)); i++) await sleep(100);
});
afterAll(() => { open.forEach((s) => s.close()); service.kill('SIGTERM'); });

const connect = async (token: string): Promise<Socket> => {
  const s = io(`http://localhost:${PORT}`, { transports: ['websocket'], auth: { token }, forceNew: true, reconnection: false });
  open.push(s);
  await new Promise<void>((resolve, reject) => { s.once('connect', resolve); s.once('connect_error', reject); });
  return s;
};
const next = (s: Socket, event: string) => new Promise<any>((resolve, reject) => { s.once(event, resolve); setTimeout(() => reject(new Error(`no ${event}`)), 4000); });
const lat = async (d: Person) => (await one(pool, 'SELECT ST_Y(position::geometry) AS lat FROM driver_locations WHERE driver_id = $1', [d.id]))!.lat;

it('refuses a bad token', async () => { await expect(connect('nope')).rejects.toThrow('UNAUTHENTICATED'); });

it('stores positions with or without an acknowledgement, and shows them only to people on the ride', async () => {
  const [p, d, stranger] = [await passenger(), await driver(), await passenger()];
  const ride = await matched(p, d);
  const [ps, ds, ss] = [await connect(p.token), await connect(d.token), await connect(stranger.token)];
  expect(await ps.emitWithAck('ride:watch', { ride_id: ride.id })).toEqual({ ok: true });
  expect(await ss.emitWithAck('ride:watch', { ride_id: ride.id })).toEqual({ ok: false });
  let leaked = false;
  ss.onAny(() => { leaked = true; });

  let seen = next(ps, 'ride:location');
  ds.emit('driver:location', { lat: 12.976, lng: 77.607, heading: 90 });
  expect(await seen).toMatchObject({ ride_id: ride.id, lat: 12.976, heading: 90, eta_seconds: 60 });
  expect(await lat(d)).toBeCloseTo(12.976);
  await sleep(450);
  expect(await ds.emitWithAck('driver:location', { lat: 12.9755, lng: 77.6068 })).toEqual({ ok: true });

  const update = next(ps, 'ride:updated');
  await ok(d.token, 'POST', `/driver/rides/${ride.id}/arrive`);
  expect(await update).toMatchObject({ status: 'driver_arrived' });
  const message = next(ds, 'ride:message');
  expect((await api(p.token, 'POST', `/rides/${ride.id}/messages`, { body: 'At the gate' })).status).toBe(201);
  await message;
  // A passenger cannot pose as a driver.
  ps.emit('driver:location', { lat: INDIRANAGAR.lat, lng: INDIRANAGAR.lng });
  await sleep(200);
  expect(await lat(d)).toBeCloseTo(12.9755);
  expect(leaked).toBe(false);
});

it('delivers new requests to the driver at once', async () => {
  const d = await driver();
  const s = await connect(d.token);
  const offer = next(s, 'offer:new');
  const p = await passenger();
  const { book } = await import('../helpers/world.ts');
  const { dispatchTick } = await import('@navuka/api');
  await book(p); await dispatchTick();
  expect((await ok(d.token, 'GET', '/driver/offers'))[0].id).toBe((await offer).offer_id);
});
