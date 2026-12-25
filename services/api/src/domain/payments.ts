import { env, hmac, one, publish, randomToken, rows, safeEqual, tx, type Db, type Tx } from '@navuka/config';
import { EVENTS, rooms } from '@navuka/shared';
import { z } from 'zod';
import { ApiError, conflict, notFound } from '../lib/errors.ts';
import type { FareBreakdown } from './fare.ts';
import { notify } from './notify.ts';

/** Moves a ride to paid and posts the driver's ledger. Runs once per ride: the state machine and unique indexes stop repeats. */
export async function settleRide(db: Tx, rideId: string, paidInCash = false): Promise<void> {
  const ride = await one(db, "UPDATE rides SET status = 'payment_completed' WHERE id = $1 RETURNING *", [rideId]);
  if (!ride) throw notFound('Ride');
  await db.query("UPDATE payments SET status = 'succeeded', paid_at = now() WHERE ride_id = $1", [rideId]);
  const fare = ride.fare as FareBreakdown;

  const post = (driverId: string, forRide: string, kind: string, amount: number) => amount === 0 ? null :
    db.query('INSERT INTO driver_earnings (driver_id, ride_id, kind, amount_minor, currency) VALUES ($1,$2,$3,$4,$5)', [driverId, forRide, kind, amount, ride.currency]);
  await post(ride.driver_id, rideId, 'fare', fare.driver_gross_minor);
  await post(ride.driver_id, rideId, 'commission', -fare.commission_minor);
  if (paidInCash) await post(ride.driver_id, rideId, 'cash_collected', -ride.total_minor);

  // Earlier cancellation fees go in full to the drivers who were cancelled on.
  const dues = await rows(db, `UPDATE cancellation_charges SET collected_at = now()
    WHERE billed_ride_id = $1 AND collected_at IS NULL AND waived_at IS NULL RETURNING *`, [rideId]);
  for (const d of dues) await post(d.driver_id, d.ride_id, 'cancellation_fee', d.amount_minor);

  await notify(db, ride.passenger_id, 'payment_received', { amount_minor: ride.total_minor, currency: ride.currency }, rideId);
  await notify(db, ride.driver_id, 'payment_received', { amount_minor: ride.total_minor, currency: ride.currency }, rideId);
  db.after(() => publish([rooms.ride(rideId), rooms.user(ride.passenger_id), rooms.user(ride.driver_id), rooms.admin],
    EVENTS.rideUpdated, { ride_id: rideId, status: 'payment_completed' }));
}

function gateway(): 'simulated' {
  if (env.DEMO_MODE || env.NODE_ENV === 'test') return 'simulated';
  throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'No payment gateway is set up for this environment.');
}

/** Opens a new attempt at the gateway. A failed attempt can be followed by another. */
export async function startCheckout(db: Db, paymentId: string, passengerId: string) {
  const p = await one(db, 'SELECT * FROM payments WHERE id = $1 AND passenger_id = $2', [paymentId, passengerId]);
  if (!p) throw notFound('Payment');
  if (p.status !== 'pending') throw conflict('ALREADY_PAID', 'This ride is already paid.');
  if (p.method === 'cash') throw conflict('CASH_PAYMENT', 'This ride is paid in cash. The driver confirms it.');
  const name = gateway();
  const order = await one(db, `INSERT INTO payment_transactions (payment_id, gateway, gateway_order_id, amount_minor)
    VALUES ($1,$2,$3,$4) RETURNING gateway_order_id`, [p.id, name, `sim_order_${randomToken().slice(0, 20)}`, p.amount_minor]);
  return { gateway: name, simulated: true, order_id: order!.gateway_order_id as string, amount_minor: p.amount_minor, currency: p.currency, method: p.method };
}

const webhookSchema = z.object({
  event_id: z.string().min(1).max(100),
  type: z.enum(['payment.captured', 'payment.failed']),
  order_id: z.string(),
  payment_id: z.string().min(1),
  amount_minor: z.number().int(),
  reason: z.string().optional(),
});
export type GatewayEvent = z.infer<typeof webhookSchema>;

export const signWebhook = (raw: string | Buffer): string => hmac(env.WEBHOOK_SECRET, raw);

/** Checks the signature over the raw bytes, then applies the event at most once. */
export async function handleWebhook(raw: Buffer, signature: string): Promise<'processed' | 'duplicate'> {
  if (!safeEqual(signWebhook(raw), signature)) throw new ApiError(401, 'BAD_SIGNATURE', 'The webhook signature does not match.');
  let json: unknown;
  try { json = JSON.parse(raw.toString('utf8')); } catch { throw new ApiError(400, 'BAD_JSON', 'The webhook body is not JSON.'); }
  const e = webhookSchema.parse(json);

  return tx('payment_gateway', async (db) => {
    const fresh = await one(db, "INSERT INTO webhook_events (gateway, event_id) VALUES ('simulated', $1) ON CONFLICT DO NOTHING RETURNING event_id", [e.event_id]);
    if (!fresh) return 'duplicate';
    const t = await one(db, `SELECT t.*, p.ride_id, p.status AS payment_status FROM payment_transactions t
      JOIN payments p ON p.id = t.payment_id WHERE t.gateway_order_id = $1 FOR UPDATE OF t, p`, [e.order_id]);
    if (!t) throw notFound('Payment order');
    if (t.amount_minor !== e.amount_minor) throw conflict('AMOUNT_MISMATCH', 'The paid amount differs from the order.');
    if (t.status !== 'created') return 'duplicate';

    if (e.type === 'payment.failed') {
      await db.query("UPDATE payment_transactions SET status = 'failed', gateway_payment_id = $2, failure_reason = $3 WHERE id = $1", [t.id, e.payment_id, e.reason ?? 'declined']);
      return 'processed';
    }
    // Two open attempts can both be captured. Only the first settles; the second is flagged for a refund.
    if (t.payment_status !== 'pending') {
      await db.query("UPDATE payment_transactions SET status = 'failed', gateway_payment_id = $2, failure_reason = 'duplicate_capture_refund_due' WHERE id = $1", [t.id, e.payment_id]);
      return 'processed';
    }
    await db.query("UPDATE payment_transactions SET status = 'succeeded', gateway_payment_id = $2 WHERE id = $1", [t.id, e.payment_id]);
    await settleRide(db, t.ride_id);
    return 'processed';
  });
}
