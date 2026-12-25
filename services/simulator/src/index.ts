import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';
import { env, log, pool, redis, rideOtp, rows, signAccess } from '@navuka/config';
import { bearing, distanceMetres, EVENTS, pathLength, pointAlong, type LatLng, type Path } from '@navuka/shared';

/**
 * Plays the drivers in demo mode. Each one uses the public API and the live connection exactly as the driver app does.
 * Two shortcuts, both limited to the demo: it signs its own tokens, and it works out the trip code
 * instead of asking the passenger for it.
 */
if (!env.DEMO_MODE) throw new Error('The simulator runs only when DEMO_MODE is true.');

const API = `http://localhost:${env.API_PORT}/v1`;
const TICK_MS = 1000;
const ACCEPT_DELAY_MS = 6000;    // leaves a person signed in as a driver time to answer first
const HOT_SPOTS: LatLng[] = [
  { lat: 12.9755, lng: 77.6068 }, { lat: 12.9291, lng: 77.5836 }, { lat: 12.9784, lng: 77.6386 }, { lat: 12.9346, lng: 77.6113 }, { lat: 13.0031, lng: 77.5702 }, { lat: 12.9116, lng: 77.6389 },
];
const near = (c: LatLng, spread: number): LatLng => ({ lat: c.lat + (Math.random() - 0.5) * spread, lng: c.lng + (Math.random() - 0.5) * spread });
const block = (a: LatLng, b: LatLng): Path => [[a.lat, a.lng], [a.lat, b.lng], [b.lat, b.lng]];

class Bot {
  private token = '';
  private tokenUntil = 0;
  private position: LatLng;
  private heading = 0;
  private route: Path | null = null;
  private travelled = 0;
  private busy = false;
  private rideId: string | null = null;
  private socket!: Socket;

  private readonly id: string;
  private readonly name: string;
  private readonly kmph: number;
  private readonly home: LatLng;
  constructor(id: string, name: string, kmph: number, home: LatLng) {
    this.id = id;
    this.name = name;
    this.kmph = kmph;
    this.home = home;
    this.position = near(home, 0.02);
  }

  private async auth(): Promise<string> {
    if (Date.now() > this.tokenUntil) {
      this.token = await signAccess({ userId: this.id, audience: 'driver', family: randomUUID() });
      this.tokenUntil = Date.now() + 10 * 60_000;
    }
    return this.token;
  }
  private async call(method: string, path: string, body?: unknown): Promise<any> {
    const res = await fetch(API + path, { method, headers: { authorization: `Bearer ${await this.auth()}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const json = await res.json() as { data?: any; error?: { code: string; message: string } };
    if (!res.ok) throw Object.assign(new Error(json.error?.message ?? res.statusText), { code: json.error?.code });
    return json.data;
  }

  async start(): Promise<void> {
    const me = await this.call('GET', '/driver/me');
    if (me.location) this.position = me.live_ride ? me.location : near(this.home, 0.02);
    await this.call('PUT', '/driver/online', { online: true, location: this.fix() });
    this.socket = io(`http://localhost:${env.REALTIME_PORT}`, { transports: ['websocket'], auth: (cb) => { void this.auth().then((token) => cb({ token })); } });
    this.socket.on(EVENTS.offerNew, ({ offer_id }: { offer_id: string }) => { void this.consider(offer_id); });
    this.socket.on(EVENTS.rideUpdated, ({ ride_id, status }: { ride_id: string; status: string }) => {
      if (ride_id === this.rideId && ['cancelled', 'searching'].includes(status)) { this.rideId = null; this.route = null; }
    });
    if (me.live_ride) { this.rideId = me.live_ride.id; void this.drive(me.live_ride); }
    else for (const o of await this.call('GET', '/driver/offers')) void this.consider(o.id);
  }

  private fix() { return { lat: this.position.lat, lng: this.position.lng, heading: this.heading, speed_kmph: this.route ? this.kmph : 0, simulated: true }; }

  /** Moves along the current path, or wanders near home. */
  tick(): void {
    if (this.route) {
      this.travelled += (this.kmph / 3.6) * env.DEMO_SPEED * (TICK_MS / 1000);
      const { point, heading } = pointAlong(this.route, this.travelled);
      this.position = point;
      this.heading = heading;
      if (this.travelled >= pathLength(this.route)) this.route = null;
    } else if (!this.rideId && Math.random() < 0.15) {
      const next = near(this.home, 0.03);
      this.heading = bearing(this.position, next);
      this.route = block(this.position, next);
      this.travelled = 0;
    }
    if (this.socket?.connected) this.socket.emit('driver:location', this.fix());
  }

  private async follow(path: Path): Promise<void> {
    this.route = path;
    this.travelled = 0;
    while (this.route) await sleep(300);
    await sleep(TICK_MS + 300);     // let the last position reach the server
  }

  private async consider(offerId: string): Promise<void> {
    if (this.busy || this.rideId) return;
    this.busy = true;
    try {
      await sleep(ACCEPT_DELAY_MS + Math.random() * 3000);
      const ride = await this.call('POST', `/driver/offers/${offerId}/accept`);
      this.rideId = ride.id;
      void this.drive(ride);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (!['RIDE_TAKEN', 'OFFER_EXPIRED', 'ALREADY_ON_A_RIDE'].includes(code ?? '')) log.warn({ driver: this.name, err: (err as Error).message }, 'could not accept');
    } finally { this.busy = false; }
  }

  private async drive(ride: any): Promise<void> {
    const id: string = ride.id;
    const mine = () => this.rideId === id;
    const act = (step: string, body?: unknown) => this.call('POST', `/driver/rides/${id}/${step}`, body ?? {});
    try {
      let status: string = ride.status;
      const pickup = { lat: ride.pickup_lat, lng: ride.pickup_lng };
      if (status === 'driver_approaching') {
        await this.follow(block(this.position, pickup));
        if (!mine()) return;
        status = (await act('arrive')).status;
      }
      if (status === 'driver_arrived') {
        await sleep(6000);
        if (!mine()) return;
        status = (await act('verify-otp', { otp: rideOtp(id) })).status;
      }
      if (status === 'otp_verified') { await sleep(1000); status = (await act('start')).status; }
      if (['ride_started', 'in_progress'].includes(status)) {
        const route = ride.route as Path;
        // After a restart, carry on from the nearest point of the route.
        let from = 0;
        for (let i = 0, best = Infinity; i < route.length; i++) {
          const m = distanceMetres(this.position, { lat: route[i]![0], lng: route[i]![1] });
          if (m < best) { best = m; from = i; }
        }
        await this.follow(route.slice(from));
        const done = await act('complete');
        status = done.status;
        if (status === 'payment_pending' && done.payment_method === 'cash') { await sleep(4000); await act('confirm-cash'); }
        await this.call('POST', `/rides/${id}/rating`, { stars: 5 }).catch(() => undefined);
      }
    } catch (err) {
      log.warn({ driver: this.name, ride: id, err: (err as Error).message }, 'simulated trip stopped');
    } finally { if (mine()) { this.rideId = null; this.route = null; } }
  }
}

const found = await rows<{ id: string; name: string; kmph: number }>(pool, `SELECT u.id, u.full_name AS name, min(c.avg_kmph) AS kmph FROM users u JOIN drivers d ON d.user_id = u.id
  JOIN vehicles v ON v.driver_id = u.id AND v.is_active JOIN vehicle_category_links l ON l.vehicle_id = v.id JOIN vehicle_categories c ON c.code = l.category_code
  WHERE u.is_demo AND u.phone LIKE '+9192000%' AND d.verification_status = 'approved' GROUP BY u.id ORDER BY min(u.phone) LIMIT $1`, [env.DEMO_DRIVERS]);
const bots = found.map((d, i) => new Bot(d.id, d.name, d.kmph, HOT_SPOTS[Math.floor(i / 4) % HOT_SPOTS.length]!));
for (const b of bots) await b.start().catch((err: Error) => log.warn({ err: err.message }, 'simulated driver could not go online'));
log.info({ drivers: bots.length, speed: env.DEMO_SPEED }, 'simulator running');
const timer = setInterval(() => { for (const b of bots) b.tick(); }, TICK_MS);

const stop = async () => { clearInterval(timer); await Promise.allSettled([pool.end(), redis.quit()]); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
