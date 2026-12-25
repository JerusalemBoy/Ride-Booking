import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { env, pool, tx } from '@navuka/config';
import { seedReference } from '../database/seed/reference.ts';
import { DEMO_ADMIN_PASSWORD, SAMPLE_DOCUMENT, SAMPLE_DOCUMENT_KEY, seedDemo } from '../database/seed/demo.ts';

export async function seed(): Promise<void> {
  await tx('seed', async (db) => {
    const city = await seedReference(db);
    if (env.DEMO_MODE) await seedDemo(db, city, env.DEMO_DRIVERS);
  });
  if (env.DEMO_MODE) {
    await mkdir(env.UPLOAD_DIR, { recursive: true });
    await writeFile(resolve(env.UPLOAD_DIR, SAMPLE_DOCUMENT_KEY), SAMPLE_DOCUMENT);
  }
}

if (import.meta.filename === process.argv[1]) {
  await seed();
  console.log(env.DEMO_MODE ? `Reference and demo data are ready. Demo administrator password: ${DEMO_ADMIN_PASSWORD}` : 'Reference data is ready.');
  await pool.end();
}
