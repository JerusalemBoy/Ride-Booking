import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** Creates .env from the template with fresh random secrets. Leaves an existing file alone. */
if (!existsSync('.env')) {
  const filled = readFileSync('.env.example', 'utf8').replace(/^(JWT_SECRET|OTP_SECRET|WEBHOOK_SECRET|DATA_KEY)=$/gm, (_, key) => `${key}=${randomBytes(32).toString('hex')}`);
  writeFileSync('.env', filled, { mode: 0o600 });
  console.log('Created .env with new secrets.');
}
