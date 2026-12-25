import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { one, pool, rows } from '@navuka/config';
import { conflict, notFound } from '../lib/errors.ts';
import { route } from '../lib/route.ts';
import { handleWebhook, signWebhook, type GatewayEvent } from '../domain/payments.ts';

// Loaded only when DEMO_MODE is on.
route({ method: 'get', path: '/demo/accounts', tag: 'Demonstration', auth: null, summary: 'Sample accounts for the demo' }, async () => ({
  passengers: await rows(pool, "SELECT u.phone, u.full_name AS name FROM users u JOIN passengers p ON p.user_id = u.id WHERE u.is_demo AND u.phone LIKE '+9190000000%' ORDER BY u.phone LIMIT 5"),
  drivers: await rows(pool, "SELECT u.phone, u.full_name AS name, d.verification_status FROM users u JOIN drivers d ON d.user_id = u.id WHERE u.is_demo AND u.phone LIKE '+9191000000%' ORDER BY u.phone LIMIT 5"),
}));

route({
  method: 'post', path: '/demo/gateway/:order', tag: 'Demonstration', auth: 'passenger', summary: 'Play the part of the payment gateway: approve or decline an order',
  description: 'Sends the API a signed webhook, the way a real gateway would. No money moves.',
  params: z.object({ order: z.string().max(100) }), body: z.object({ outcome: z.enum(['success', 'failure']) }),
}, async ({ params, body, user }) => {
  const t = await one(pool, 'SELECT t.* FROM payment_transactions t JOIN payments p ON p.id = t.payment_id WHERE t.gateway_order_id = $1 AND p.passenger_id = $2', [params.order, user.id]);
  if (!t) throw notFound('Payment order');
  if (t.status !== 'created') throw conflict('ORDER_CLOSED', 'This attempt has already finished.');
  const event: GatewayEvent = {
    event_id: `sim_evt_${randomUUID()}`, type: body.outcome === 'success' ? 'payment.captured' : 'payment.failed',
    order_id: params.order, payment_id: `sim_pay_${randomUUID()}`, amount_minor: t.amount_minor, ...(body.outcome === 'failure' ? { reason: 'declined_by_bank' } : {}),
  };
  const raw = Buffer.from(JSON.stringify(event));
  await handleWebhook(raw, signWebhook(raw));
  return { status: body.outcome === 'success' ? 'succeeded' : 'failed', simulated: true };
});
