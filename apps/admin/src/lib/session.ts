import 'server-only';
import { cookies } from 'next/headers';

/** The browser never holds a token. Both live in httpOnly, same-site cookies that only this server reads. */
const API = process.env.API_URL ?? 'http://localhost:4000';
const base = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== 'true', path: '/' } as const;
export interface Tokens { access_token: string; refresh_token: string; expires_in: number }

export const callApi = (path: string, init: RequestInit = {}) => fetch(`${API}/v1${path}`, { ...init, cache: 'no-store' });

export async function saveTokens(t: Tokens): Promise<void> {
  const jar = await cookies();
  jar.set('nv_access', t.access_token, { ...base, maxAge: t.expires_in - 30 });
  jar.set('nv_refresh', t.refresh_token, { ...base, maxAge: 86_400 });
}
export async function clearTokens(): Promise<void> {
  const jar = await cookies();
  jar.delete('nv_access');
  jar.delete('nv_refresh');
}

// A refresh token works once, so requests that arrive together share one refresh.
const inFlight = new Map<string, Promise<Tokens | null>>();
function refresh(token: string): Promise<Tokens | null> {
  let p = inFlight.get(token);
  if (!p) {
    p = callApi('/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: token }) })
      .then(async (r) => (r.ok ? ((await r.json()).data as Tokens) : null), () => null);
    inFlight.set(token, p);
    setTimeout(() => inFlight.delete(token), 30_000);
  }
  return p;
}

export async function accessToken(): Promise<string | null> {
  const jar = await cookies();
  const current = jar.get('nv_access')?.value;
  if (current) return current;
  const old = jar.get('nv_refresh')?.value;
  if (!old) return null;
  const t = await refresh(old);
  if (!t) { await clearTokens(); return null; }
  await saveTokens(t);
  return t.access_token;
}
