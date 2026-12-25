import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import helmet from 'helmet';
import multer from 'multer';
import { ZodError } from 'zod';
import { env, isUniqueViolation, log, pool, redis } from '@navuka/config';
import { ApiError } from './lib/errors.ts';
import { router } from './lib/route.ts';
import { docsRouter } from './lib/docs.ts';
import { sharePage } from './lib/share-page.ts';
import { handleWebhook } from './domain/payments.ts';
import './routes/auth.ts';
import './routes/account.ts';
import './routes/passenger.ts';
import './routes/driver.ts';
import './routes/admin.ts';
import './routes/public.ts';
if (env.DEMO_MODE) await import('./routes/demo.ts');

const limiter = (name: string, perMinute: number) => rateLimit({
  windowMs: 60_000, limit: perMinute, standardHeaders: 'draft-8', legacyHeaders: false, passOnStoreError: true,
  store: new RedisStore({ prefix: `rl:${name}:`, sendCommand: (cmd: string, ...args: string[]) => redis.call(cmd, ...args) as Promise<any> }),
  handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Wait a minute and try again.')),
});

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(helmet());
  // Tokens travel in the Authorization header, never in cookies, so cross-site request forgery does not apply.
  app.use(cors({ origin: env.CORS_ORIGINS, maxAge: 600 }));

  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  app.get('/ready', async (_req, res) => {
    const check = async (work: Promise<unknown>) => work.then(() => 'ok', () => 'down');
    const [database, cache] = await Promise.all([check(pool.query('SELECT 1')), check(redis.ping())]);
    res.status(database === 'ok' && cache === 'ok' ? 200 : 503).json({ database, redis: cache });
  });

  app.use(limiter('all', env.RATE_LIMIT_PER_MINUTE));
  app.use('/v1/auth', limiter('auth', Math.max(10, Math.floor(env.RATE_LIMIT_PER_MINUTE / 10))));
  app.use('/v1/public/enquiries', limiter('enquiries', Math.max(5, Math.floor(env.RATE_LIMIT_PER_MINUTE / 30))));
  // The signature covers the exact bytes, so this route reads the raw body before the JSON parser.
  app.post('/webhooks/simulated', express.raw({ type: '*/*', limit: '100kb' }), async (req, res) => {
    res.json({ data: { result: await handleWebhook(req.body as Buffer, String(req.headers['x-navuka-signature'] ?? '')) } });
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(docsRouter());
  app.get('/t/:token', sharePage);
  app.use('/v1', router);
  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'There is nothing at this address.')));

  const onError: ErrorRequestHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);
    let e: ApiError;
    if (err instanceof ApiError) e = err;
    else if (err instanceof multer.MulterError) e = new ApiError(400, 'UPLOAD_FAILED', err.code === 'LIMIT_FILE_SIZE' ? 'The file is larger than 5 MB.' : 'The upload could not be read.');
    else if (err instanceof ZodError) e = new ApiError(422, 'VALIDATION_FAILED', 'Some of the information is missing or not valid.');
    else if (err?.type === 'entity.parse.failed') e = new ApiError(400, 'BAD_JSON', 'The request body is not valid JSON.');
    else if (err?.type === 'entity.too.large') e = new ApiError(413, 'TOO_LARGE', 'The request is too large.');
    else if (isUniqueViolation(err)) e = new ApiError(409, 'CONFLICT', 'This was already done.');
    else {
      log.error({ err, method: req.method, path: req.path }, 'unhandled error');
      e = new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Try again.');
    }
    res.status(e.status).json({ error: { code: e.code, message: e.message, ...(e.details === undefined ? {} : { details: e.details }) } });
  };
  app.use(onError);
  return app;
}
