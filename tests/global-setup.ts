import type { TestProject } from 'vitest/node';

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  Object.assign(process.env, project.config.env);
  const { migrate } = await import('../scripts/migrate.ts');
  const { pool, redis, tx } = await import('@navuka/config');
  const { seedReference } = await import('../database/seed/reference.ts');
  await migrate(true);
  await tx('test', (db) => seedReference(db));
  await redis.flushdb();
  return async () => { await pool.end(); await redis.quit(); };
}
