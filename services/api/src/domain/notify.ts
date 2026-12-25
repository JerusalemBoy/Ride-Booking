import { env, one, publish, type Db, type Tx } from '@navuka/config';
import { EVENTS, rooms } from '@navuka/shared';
import { ApiError } from '../lib/errors.ts';

export type NotificationType =
  | 'ride_confirmed' | 'driver_assigned' | 'driver_arrived' | 'ride_started' | 'ride_completed' | 'ride_cancelled'
  | 'driver_reassigning' | 'no_driver_found' | 'payment_received' | 'refund_issued' | 'driver_approved' | 'driver_rejected'
  | 'driver_suspended' | 'document_rejected' | 'document_expiring' | 'dispute_resolved' | 'payout_paid' | 'payout_rejected';

export async function notify(db: Tx, userId: string, type: NotificationType, params: Record<string, unknown> = {}, rideId?: string): Promise<void> {
  const n = await one(db, 'INSERT INTO notifications (user_id, type, params, ride_id) VALUES ($1,$2,$3,$4) RETURNING id',
    [userId, type, params, rideId ?? null]);
  db.after(() => publish([rooms.user(userId)], EVENTS.notification, { id: n!.id, type }));
}

/** SMS and email. Demo mode records the message and sends nothing. */
export async function sendMessage(db: Db, channel: 'sms' | 'email', destination: string, body: string): Promise<void> {
  if (!env.DEMO_MODE && env.NODE_ENV !== 'test') {
    throw new ApiError(503, 'MESSAGING_NOT_CONFIGURED', `No ${channel === 'sms' ? 'SMS' : 'email'} provider is set up for this environment.`);
  }
  await db.query("INSERT INTO outbound_messages (channel, destination, body, provider, status) VALUES ($1,$2,$3,'demo','simulated')", [channel, destination, body]);
}
