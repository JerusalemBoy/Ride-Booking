import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const int = z.coerce.number().int().positive();
const secret = z.string().min(32, 'must be at least 32 characters');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  DEMO_MODE: bool.default(false),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_SECRET: secret,
  OTP_SECRET: secret,
  WEBHOOK_SECRET: secret,
  DATA_KEY: z.string().regex(/^[0-9a-f]{64}$/i, 'must be 64 hex characters'),
  API_PORT: int.default(4000),
  REALTIME_PORT: int.default(4001),
  PUBLIC_API_URL: z.url().default('http://localhost:4000'),
  CORS_ORIGINS: z.string().default('').transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_PER_MINUTE: int.default(300),
  UPLOAD_DIR: z.string().default('uploads'),
  LOG_LEVEL: z.string().default('info'),
  // Matching
  SEARCH_RADIUS_START_M: int.default(2000),
  SEARCH_RADIUS_STEP_M: int.default(2000),
  SEARCH_RADIUS_MAX_M: int.default(8000),
  OFFER_SECONDS: int.default(20),
  OFFER_BATCH: int.default(3),
  SEARCH_TIMEOUT_SECONDS: int.default(180),
  LOCATION_FRESH_SECONDS: int.default(60),
  SCHEDULE_LEAD_SECONDS: int.default(900),
  // Demonstration
  DEMO_DRIVERS: z.coerce.number().int().nonnegative().default(24),
  DEMO_SPEED: int.default(6),
}).superRefine((e, ctx) => {
  if (e.NODE_ENV === 'production' && e.DEMO_MODE) {
    ctx.addIssue({ code: 'custom', path: ['DEMO_MODE'], message: 'demo mode cannot run in production' });
  }
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment. Copy .env.example to .env and check:\n${lines}`);
  }
  return parsed.data;
}
export const env: Env = load();
