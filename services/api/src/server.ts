import { env, log, pool, redis } from '@navuka/config';
import { createApp } from './app.ts';

const server = createApp().listen(env.API_PORT, () => log.info({ port: env.API_PORT, demo: env.DEMO_MODE }, 'API listening'));

const stop = () => {
  server.close(async () => { await Promise.allSettled([pool.end(), redis.quit()]); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
