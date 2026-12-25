'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiFailure extends Error {
  constructor(readonly code: string, message: string, readonly details?: any) { super(message); }
}
export interface Meta { page: number; per_page: number; total: number }

export async function request<T = any>(method: string, path: string, body?: unknown): Promise<{ data: T; meta?: Meta }> {
  const r = await fetch(`/api/v1${path}`, { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }).catch(() => null);
  if (!r) throw new ApiFailure('OFFLINE', 'No connection. Check your network and try again.');
  if (r.status === 401) { window.location.href = '/login'; throw new ApiFailure('UNAUTHENTICATED', 'Sign in to continue.'); }
  const json = await r.json().catch(() => null);
  if (!r.ok) {
    const fields = Array.isArray(json?.error?.details) ? json.error.details.map((d: any) => d.message).join(' ') : '';
    throw new ApiFailure(json?.error?.code ?? 'ERROR', fields || json?.error?.message || 'Something went wrong. Try again.', json?.error?.details);
  }
  return json;
}

/** Loads a path, reloads on demand, and can poll while the tab is visible. Keeps showing old data while it refreshes. */
export function useData<T = any>(path: string | null, pollMs = 0) {
  const [state, set] = useState<{ data?: T; meta?: Meta; error?: string; path?: string | null }>({});
  const turn = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++turn.current;
    try { const r = await request<T>('GET', path); if (mine === turn.current) set({ ...r, path }); }
    catch (e) { if (mine === turn.current) set((s) => ({ ...(s.path === path ? s : {}), path, error: (e as Error).message })); }
  }, [path]);
  useEffect(() => {
    void load();
    if (!pollMs) return;
    const t = setInterval(() => { if (!document.hidden) void load(); }, pollMs);
    return () => clearInterval(t);
  }, [load, pollMs]);
  return { data: state.data, meta: state.meta, error: state.error, loading: state.data === undefined && !state.error, reload: load };
}
