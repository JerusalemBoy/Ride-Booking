import { readdir, readFile } from 'node:fs/promises';
import { env, one, pool, sha256 } from '@navuka/config';

/** Applies database/migrations in order, each in its own transaction. `--reset` clears a development database first. */
const dir = new URL('../database/migrations/', import.meta.url);

export async function migrate(reset = false): Promise<string[]> {
  if (reset) {
    if (env.NODE_ENV === 'production' || env.NODE_ENV === 'staging') throw new Error('Refusing to reset a staging or production database.');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  }
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock(727001)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(name, dir), 'utf8');
      const done = await one(client, 'SELECT checksum FROM schema_migrations WHERE name = $1', [name]);
      if (done) {
        if (done.checksum !== sha256(sql)) throw new Error(`${name} changed after it was applied. Add a new migration instead.`);
        continue;
      }
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1,$2)', [name, sha256(sql)]);
        await client.query('COMMIT');
        applied.push(name);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`${name}: ${(err as Error).message}`);
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(727001)').catch(() => undefined);
    client.release();
  }
  return applied;
}

if (import.meta.filename === process.argv[1]) {
  const applied = await migrate(process.argv.includes('--reset'));
  console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Database is up to date');
  await pool.end();
}
