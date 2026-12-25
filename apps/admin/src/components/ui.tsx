'use client';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Meta } from '@/lib/api';
import { STATUS, words } from '@/lib/format';

export const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
const TONES = { good: 'text-good', warn: 'text-warn', bad: 'text-bad', info: 'text-brand', plain: 'text-soft' };

export function Status({ value }: { value: string }) {
  const s = STATUS[value] ?? { label: words(value), tone: 'plain' as const };
  return <span className={cx('inline-flex items-center gap-1.5 font-medium whitespace-nowrap', TONES[s.tone])}><span aria-hidden className={cx('size-2 rounded-full bg-current', s.tone === 'plain' && 'opacity-50')} />{s.label}</span>;
}
export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | Navuka Admin`; }, [title]);
  return <div className="space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{actions}</div>{children}</div>;
}
export const Card = ({ title, note, children, className, action }: { title?: string; note?: string; children: ReactNode; className?: string; action?: ReactNode }) => (
  <section className={cx('rounded-xl bg-surface p-4 sm:p-5', className)}>
    {title && <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><div><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="text-sm text-soft">{note}</p>}</div>{action}</div>}
    {children}
  </section>
);
const BUTTONS = { main: 'bg-brand text-on-brand hover:opacity-90', quiet: 'border border-line bg-surface hover:bg-raised', danger: 'border border-bad text-bad hover:bg-raised' };
export function Button({ kind = 'quiet', busy, className, ...p }: React.ComponentProps<'button'> & { kind?: keyof typeof BUTTONS; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={cx('inline-flex min-h-10 items-center justify-center rounded-lg px-4 font-medium transition disabled:cursor-not-allowed disabled:opacity-50', BUTTONS[kind], className)}>{busy ? 'Working…' : p.children}</button>;
}
const field = 'min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-ink placeholder:text-soft';
export function Field({ label, hint, ...p }: React.ComponentProps<'input'> & { label: string; hint?: string }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label><input id={id} aria-describedby={hint ? `${id}h` : undefined} {...p} className={cx(field, p.className)} />{hint && <p id={`${id}h`} className="mt-1 text-sm text-soft">{hint}</p>}</div>;
}
export function Area({ label, ...p }: React.ComponentProps<'textarea'> & { label: string }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label><textarea id={id} rows={3} {...p} className={cx(field, 'py-2')} /></div>;
}
export function Select({ label, options, ...p }: React.ComponentProps<'select'> & { label: string; options: [string, string][] }) {
  return <select aria-label={label} {...p} className={cx(field, 'pr-8 sm:w-auto!', p.className)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
}
export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [text, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => { if (text !== value) onChange(text); }, 300); return () => clearTimeout(t); }, [text, value, onChange]);
  return <input type="search" aria-label={label} placeholder={label} value={text} onChange={(e) => set(e.target.value)} className={cx(field, 'w-full sm:w-72')} />;
}
export const Problem = ({ children, retry }: { children: ReactNode; retry?: () => void }) => (
  <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-bad p-3 text-bad"><span>{children}</span>{retry && <Button onClick={retry}>Try again</Button>}</div>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-soft">{children}</p>;

export interface Column<T> { head: string; cell: (row: T) => ReactNode; right?: boolean }
export function Table<T extends { id: string | number }>({ rows, columns, loading, error, empty, retry, caption }: { rows?: T[]; columns: Column<T>[]; loading: boolean; error?: string; empty: string; retry: () => void; caption: string }) {
  if (error && !rows) return <Problem retry={retry}>{error}</Problem>;
  if (loading) return <div className="space-y-2" aria-label="Loading">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-10" />)}</div>;
  if (!rows?.length) return <Empty>{empty}</Empty>;
  return <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5" tabIndex={0} role="region" aria-label={caption}><table className="num w-full min-w-max text-left">
    <caption className="sr-only">{caption}</caption>
    <thead><tr className="border-b border-line text-sm text-soft">{columns.map((c) => <th key={c.head} scope="col" className={cx('py-2 pr-6 font-medium last:pr-0', c.right && 'text-right')}>{c.head}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-line last:border-0">{columns.map((c) => <td key={c.head} className={cx('py-2.5 pr-6 align-top last:pr-0', c.right && 'text-right')}>{c.cell(r)}</td>)}</tr>)}</tbody>
  </table></div>;
}
export function Pager({ meta, onPage }: { meta?: Meta; onPage: (p: number) => void }) {
  if (!meta || meta.total <= meta.per_page) return null;
  const last = Math.ceil(meta.total / meta.per_page);
  return <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3"><span className="num text-sm text-soft">Page {meta.page} of {last}, {meta.total} in all</span><span className="flex gap-2"><Button disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</Button><Button disabled={meta.page >= last} onClick={() => onPage(meta.page + 1)}>Next</Button></span></nav>;
}

/** Built on the native dialog: focus trap, Escape and backdrop come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }} className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl bg-surface p-0 text-ink backdrop:bg-black/50">
    <div className="space-y-4 p-5"><div className="flex items-start justify-between gap-4"><h2 id={id} className="text-xl font-semibold">{title}</h2><button type="button" aria-label="Close" className="-m-2 size-10 rounded-lg text-2xl leading-none text-soft hover:bg-raised" onClick={() => ref.current?.close()}>×</button></div>{children}</div>
  </dialog>;
}

const ToastContext = createContext<(text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);
export function ToastHost({ children }: { children: ReactNode }) {
  const [text, set] = useState('');
  useEffect(() => { if (!text) return; const t = setTimeout(() => set(''), 5000); return () => clearTimeout(t); }, [text]);
  return <ToastContext.Provider value={set}>{children}<div role="status" className={cx('fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-lg bg-ink px-4 py-3 text-center text-page transition', text ? 'opacity-100' : 'pointer-events-none opacity-0')}>{text}</div></ToastContext.Provider>;
}

/** Runs one action at a time, and holds its error for display beside the button. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (work: () => Promise<unknown>) => { setBusy(true); setError(''); try { await work(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); } };
  return { busy, error, run };
}
