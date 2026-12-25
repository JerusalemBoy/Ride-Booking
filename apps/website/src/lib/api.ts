import 'server-only';
import { connection } from 'next/server';
import type { City, FareResult } from './types';

const API = process.env.API_URL ?? 'http://localhost:4000';

/** Prices and cities come from the same place as in the apps, at most a minute old. Null means the API did not answer. */
export async function cities(): Promise<City[] | null> {
  await connection();
  return read<City[]>('/public/cities');
}
export async function sampleFares(city: City | undefined): Promise<FareResult | null> {
  const pair = defaultTrip(city);
  return pair ? read<FareResult>(`/public/fares?from=${pair[0]}&to=${pair[1]}`) : null;
}
/** The trip the fare finder opens with: from the most central place to one a few kilometres away. */
export function defaultTrip(city: City | undefined): [string, string] | null {
  if (!city) return null;
  const inside = city.places.filter((p) => p.in_area);
  const from = [...inside].sort((a, b) => apart(a, city) - apart(b, city))[0];
  const to = from && inside.filter((p) => apart(p, from) > .05).sort((a, b) => apart(a, from) - apart(b, from))[0];
  return from && to ? [from.id, to.id] : null;
}
const apart = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.hypot(a.lat - b.lat, a.lng - b.lng);

async function read<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${API}/v1${path}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    return r.ok ? ((await r.json()).data as T) : null;
  } catch { return null; }
}

/** Passes a visitor's request on. Their address goes along, so the API's limits apply to each visitor and not to this server. */
export async function send(req: Request, method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; json: any }> {
  const visitor = req.headers.get('x-forwarded-for');
  try {
    const r = await fetch(`${API}/v1${path}`, {
      method, cache: 'no-store', signal: AbortSignal.timeout(15_000), ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(visitor ? { 'x-forwarded-for': visitor } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    return { status: r.status, json: await r.json() };
  } catch {
    return { status: 502, json: { error: { code: 'OFFLINE', message: 'Our service is not answering right now. Try again in a few minutes.' } } };
  }
}
export const reply = ({ status, json }: { status: number; json: any }) => Response.json(json, { status, headers: { 'cache-control': 'no-store' } });
/** Forms send JSON. Another site cannot do that without permission, which it never gets. */
export async function readJson(req: Request): Promise<any | null> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return null;
  return req.json().catch(() => null);
}
export const badBody = () => Response.json({ error: { code: 'BAD_JSON', message: 'The form could not be read. Reload the page and try again.' } }, { status: 400 });
