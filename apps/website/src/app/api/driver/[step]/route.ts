import { cookies } from 'next/headers';
import { badBody, readJson, reply, send } from '@/lib/api';

/**
 * Driver sign-up: ask for a code, check it, send the details. It uses the same endpoints as the driver app.
 * The browser never sees the token. It sits in a cookie that only this address receives, for 14 minutes.
 */
const COOKIE = 'nv_driver';
const options = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== 'true', path: '/api/driver' } as const;

export async function POST(req: Request, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  const body = await readJson(req);
  if (!body) return badBody();
  const jar = await cookies();

  if (step === 'code') return reply(await send(req, 'POST', '/auth/otp/request', { phone: body.phone }));

  if (step === 'verify') {
    const r = await send(req, 'POST', '/auth/otp/verify', { challenge_id: body.challenge_id, code: body.code, audience: 'driver' });
    if (r.status !== 200) return reply(r);
    const token = r.json.data.access_token as string;
    const [me, choices] = await Promise.all([send(req, 'GET', '/driver/me', undefined, token), send(req, 'GET', '/driver/registration-options', undefined, token)]);
    if (me.status !== 200) return reply(me);
    if (choices.status !== 200) return reply(choices);
    // Sending details again would put an approved driver back in the queue, so a registered driver goes to the app.
    if (me.json.data.registered) return reply({ status: 200, json: { data: { registered: true, status: me.json.data.verification_status } } });
    jar.set(COOKIE, token, { ...options, maxAge: 14 * 60 });
    return reply({ status: 200, json: { data: { registered: false, full_name: me.json.data.full_name, cities: choices.json.data.cities, documents: choices.json.data.documents } } });
  }

  if (step === 'details') {
    const token = jar.get(COOKIE)?.value;
    if (!token) return reply({ status: 401, json: { error: { code: 'SESSION_ENDED', message: 'This took more than 14 minutes, so we need to check your number again.' } } });
    const r = await send(req, 'PUT', '/driver/registration', { full_name: body.full_name, city_id: body.city_id, vehicle: body.vehicle }, token);
    if (r.status === 200) jar.set(COOKIE, '', { ...options, maxAge: 0 });
    return reply(r);
  }
  return reply({ status: 404, json: { error: { code: 'NOT_FOUND', message: 'There is nothing at this address.' } } });
}
