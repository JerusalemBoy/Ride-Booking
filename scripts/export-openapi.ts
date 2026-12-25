import { mkdir, writeFile } from 'node:fs/promises';
import './make-env.ts';

/** Writes the API description to documentation/openapi.json. Postman imports this file directly. */
process.env.LOG_LEVEL ??= 'error';
const { createApp } = await import('../services/api/src/app.ts');
const { pool, redis } = await import('@navuka/config');
const server = createApp().listen(0);
await new Promise((r) => server.once('listening', r));
const { port } = server.address() as { port: number };
const spec = await fetch(`http://localhost:${port}/openapi.json`).then((r) => r.json()) as { paths: object };
await mkdir('documentation', { recursive: true });
await writeFile('documentation/openapi.json', `${JSON.stringify(spec, null, 2)}\n`);
console.log(`documentation/openapi.json: ${Object.keys(spec.paths).length} paths`);
server.close();
await pool.end();
redis.disconnect();
process.exit(0);
