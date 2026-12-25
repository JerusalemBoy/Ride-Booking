'use client';
import { useId, useRef, useState } from 'react';
import { cx } from './parts';

const FIELD = 'min-h-12 w-full rounded-lg border bg-page px-3 text-ink placeholder:text-soft';
type Common = { label: string; hint?: string; error?: string };
function Shell({ id, label, hint, error, children }: Common & { id: string; children: React.ReactNode }) {
  return <div><label htmlFor={id} className="mb-1 block font-medium">{label}</label>{children}{hint && <p id={`${id}h`} className="mt-1 text-[.9375rem] leading-snug text-soft">{hint}</p>}{error && <p id={`${id}e`} className="mt-1 font-medium leading-snug text-bad">{error}</p>}</div>;
}
const wiring = (id: string, hint?: string, error?: string) => ({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': [error && `${id}e`, hint && `${id}h`].filter(Boolean).join(' ') || undefined });
export function Field({ label, hint, error, ...p }: React.ComponentProps<'input'> & Common) {
  const id = useId();
  return <Shell {...{ id, label, hint, error }}><input {...p} {...wiring(id, hint, error)} className={cx(FIELD, error ? 'border-bad' : 'border-line')} /></Shell>;
}
export function Area({ label, hint, error, ...p }: React.ComponentProps<'textarea'> & Common) {
  const id = useId();
  return <Shell {...{ id, label, hint, error }}><textarea rows={5} {...p} {...wiring(id, hint, error)} className={cx(FIELD, 'py-2.5', error ? 'border-bad' : 'border-line')} /></Shell>;
}
export function Select({ label, hint, error, options, ...p }: React.ComponentProps<'select'> & Common & { options: [string, string][] }) {
  const id = useId();
  return <Shell {...{ id, label, hint, error }}><select {...p} {...wiring(id, hint, error)} className={cx(FIELD, error ? 'border-bad' : 'border-line')}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Shell>;
}

export interface Failure { code: string; message: string; fields: Record<string, string> }
/** Sends JSON to this site. Returns the data, or keeps the failure for display: per field where the server names one. */
export function useSend() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const form = useRef<HTMLFormElement>(null);
  async function send<T = any>(path: string, body: unknown): Promise<T | null> {
    setBusy(true); setFailure(null);
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((x) => x.json(), () => null);
    setBusy(false);
    if (r?.data) return r.data as T;
    const details = (Array.isArray(r?.error?.details) ? r.error.details : []) as { field: string; message: string }[];
    setFailure({ code: r?.error?.code ?? 'OFFLINE', message: r?.error?.message ?? 'No connection. Check your network and try again.', fields: Object.fromEntries(details.map((d) => [d.field, d.message])) });
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true], [role=alert]')?.focus());
    return null;
  }
  return { busy, failure, send, form, clear: () => setFailure(null) };
}
export const Problem = ({ failure }: { failure: Failure | null }) => failure && <p role="alert" tabIndex={-1} className="rounded-lg border border-bad p-4 font-medium text-bad">{failure.message}</p>;
export const Submit = ({ busy, children }: { busy: boolean; children: React.ReactNode }) => <button type="submit" disabled={busy} aria-busy={busy} className="inline-flex min-h-12 items-center justify-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand/90 disabled:opacity-60">{busy ? 'Sending…' : children}</button>;
export const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim();
