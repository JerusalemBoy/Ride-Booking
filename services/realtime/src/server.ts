import { createServer } from 'node:http';
import { Redis } from 'ioredis';
import { Server } from 'socket.io';
import { z } from 'zod';
import { env, locationSchema, log, one, pool, recordLocation, redis, verifyAccess, type AccessClaims } from '@navuka/config';
import { BUS_CHANNEL, rooms, type BusMessage } from '@navuka/shared';

interface SocketData { claims: AccessClaims; lastLocation: number }
const http = createServer((req, res) => {
  const ok = req.url === '/health';
  res.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify({ status: ok ? 'ok' : 'not_found' }));
});
const io = new Server<any, any, any, SocketData>(http, {
  cors: { origin: env.CORS_ORIGINS }, maxHttpBufferSize: 20_000, pingInterval: 20_000, pingTimeout: 20_000,
});

io.use(async (socket, next) => {
  try {
    const claims = await verifyAccess(String(socket.handshake.auth.token ?? ''));
    const user = await one(pool, 'SELECT status FROM users WHERE id = $1', [claims.userId]);
    if (user?.status !== 'active') throw new Error('inactive');
    socket.data = { claims, lastLocation: 0 };
    next();
  } catch { next(new Error('UNAUTHENTICATED')); }
});

const watch = z.object({ ride_id: z.uuid() });
io.on('connection', async (socket) => {
  const { userId, audience } = socket.data.claims;
  // Live events reach passengers and drivers through their own room, and administrators only with ride access.
  if (audience === 'admin') {
    const allowed = await one(pool, "SELECT 1 AS ok FROM admins a JOIN role_permissions p ON p.role_code = a.role_code AND p.permission_code = 'rides.read' WHERE a.user_id = $1", [userId]);
    if (allowed) await socket.join(rooms.admin);
  } else await socket.join(rooms.user(userId));

  socket.on('ride:watch', async (body: unknown, ack?: (r: { ok: boolean }) => void) => {
    const p = watch.safeParse(body);
    const mine = p.success && await one(pool, 'SELECT id FROM rides WHERE id = $1 AND (passenger_id = $2 OR driver_id = $2)', [p.data.ride_id, userId]).catch(() => null);
    if (mine) await socket.join(rooms.ride(mine.id));
    ack?.({ ok: Boolean(mine) });
  });
  socket.on('ride:unwatch', (body: unknown) => { const p = watch.safeParse(body); if (p.success) void socket.leave(rooms.ride(p.data.ride_id)); });

  if (audience === 'driver') socket.on('driver:location', async (body: unknown, ack?: (r: { ok: boolean }) => void) => {
    const now = Date.now();
    const p = locationSchema.safeParse(body);
    if (!p.success || now - socket.data.lastLocation < 400) { ack?.({ ok: false }); return; }
    socket.data.lastLocation = now;
    try {
      const saved = await recordLocation(userId, p.data);   // outside the call below, which is skipped when the app wants no answer
      ack?.({ ok: saved });
    }
    catch (err) { log.error({ err }, 'location not saved'); ack?.({ ok: false }); }
  });
});

// Each process hears every event and passes it to its own sockets, so more processes can be added behind a load balancer.
const sub = new Redis(env.REDIS_URL);
sub.on('error', (err) => log.error({ err: err.message }, 'redis error'));
sub.on('message', (_channel, raw) => {
  const m = JSON.parse(raw) as BusMessage;
  io.to(m.rooms).emit(m.event, m.payload);
});
await sub.subscribe(BUS_CHANNEL);
http.listen(env.REALTIME_PORT, () => log.info({ port: env.REALTIME_PORT }, 'realtime listening'));

const stop = async () => {
  setTimeout(() => process.exit(1), 10_000).unref();
  await io.close();
  await Promise.allSettled([sub.quit(), redis.quit(), pool.end()]);
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
