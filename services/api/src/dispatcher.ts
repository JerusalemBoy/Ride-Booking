import { setTimeout as sleep } from 'node:timers/promises';
import { env, log, pool, redis, rows, tx } from '@navuka/config';
import { dispatchTick } from './domain/matching.ts';
import { notify } from './domain/notify.ts';

/** Marks drivers offline when their app has gone quiet, unless they are on a ride. */
const sweepStaleDrivers = () => pool.query(`UPDATE drivers d SET is_online = false WHERE d.is_online
  AND NOT EXISTS (SELECT 1 FROM driver_locations l WHERE l.driver_id = d.user_id AND l.updated_at > now() - make_interval(secs => $1))
  AND NOT EXISTS (SELECT 1 FROM rides r WHERE r.driver_id = d.user_id AND r.status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress'))`, [env.LOCATION_FRESH_SECONDS * 10]);

/** Warns once, 30 days before a document expires. */
const warnExpiring = () => tx('system', async (db) => {
  const due = await rows(db, `SELECT x.driver_id, x.type_code, x.expires_on FROM driver_documents x WHERE x.is_current AND x.status = 'approved' AND x.expires_on <= current_date + 30
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = x.driver_id AND n.type = 'document_expiring' AND n.params->>'document' = x.type_code AND n.params->>'expires_on' = x.expires_on::text)`);
  for (const d of due) await notify(db, d.driver_id, 'document_expiring', { document: d.type_code, expires_on: d.expires_on });
});

let running = true;
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => { running = false; });
log.info('dispatcher running');
let nextSweep = 0;
while (running) {
  try {
    const handled = await dispatchTick();
    if (Date.now() > nextSweep) { nextSweep = Date.now() + 60_000; await sweepStaleDrivers(); await warnExpiring(); }
    await sleep(handled ? 100 : 500);
  } catch (err) {
    log.error({ err }, 'dispatcher loop failed');
    await sleep(2000);
  }
}
await Promise.allSettled([pool.end(), redis.quit()]);
