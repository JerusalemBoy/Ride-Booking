import { Redis } from 'ioredis';
import { BUS_CHANNEL, type BusMessage } from '@navuka/shared';
import { env } from './env.ts';
import { log } from './log.ts';

export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: true });   // so a script that needs only the database can exit
redis.on('error', (err) => log.error({ err: err.message }, 'redis error'));

/** Hands an event to the realtime service. Apps re-read state over REST, so a lost event only costs a delay. */
export async function publish(roomList: string[], event: string, payload: unknown): Promise<void> {
  const message: BusMessage = { rooms: roomList, event, payload };
  try {
    await redis.publish(BUS_CHANNEL, JSON.stringify(message));
  } catch (err) {
    log.error({ err: (err as Error).message, event }, 'event publish failed');
  }
}
