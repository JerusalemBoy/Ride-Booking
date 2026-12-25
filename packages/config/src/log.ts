import pino from 'pino';
import { env } from './env.ts';

export const log = pino({
  level: env.LOG_LEVEL,
  redact: ['*.password', '*.token', '*.refresh_token', '*.code', '*.otp', 'req.headers.authorization'],
});
