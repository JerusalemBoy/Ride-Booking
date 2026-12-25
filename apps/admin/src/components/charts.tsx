'use client';
import { useEffect, useRef, useState } from 'react';
import { count } from '@/lib/format';
import { Empty } from './ui';

export interface Day { day: string; booked: number; completed: number; cancelled: number }
const label = (d: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d));

/** Stacked daily columns. Hover or arrow keys show one day; the same numbers are in the table below. */
export function RidesPerDay({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  // Drawn at the width it is shown at, so the labels keep their size on a phone.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(260, e!.contentRect.width))); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  const [H, L, B] = [220, 34, 24];
  const top = Math.max(4, ...days.map((d) => d.completed + d.cancelled));
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => top / s <= 4) ?? Math.ceil(top / 4);
  const max = Math.ceil(top / step) * step;
  const y = (v: number) => H - B - (v / max) * (H - B - 10);
  const slot = (W - L) / days.length;
  const bar = Math.min(22, slot * 0.68);
  const cap = (x: number, y0: number, h: number) => { const r = Math.min(4, h, bar / 2); return `M${x},${y0 + h}V${y0 + r}Q${x},${y0} ${x + r},${y0}H${x + bar - r}Q${x + bar},${y0} ${x + bar},${y0 + r}V${y0 + h}Z`; };
  const picked = at === null ? null : days[at]!;
  const every = Math.ceil(days.length / Math.max(2, Math.floor(W / 95)));
  return <div ref={box}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm">
      <span className="flex gap-4"><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-done" />Completed</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-lost" />Cancelled</span></span>
      <span className="num min-h-5 text-soft" aria-live="polite">{picked ? `${label(picked.day)}: ${picked.completed} completed, ${picked.cancelled} cancelled` : ''}</span>
    </div>
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="num max-w-full" role="img" aria-label="Completed and cancelled rides per day. Use the left and right arrow keys to read each day." tabIndex={0} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={(e) => { const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (move) { e.preventDefault(); setAt((i) => Math.min(days.length - 1, Math.max(0, (i ?? (move > 0 ? -1 : days.length)) + move))); } }}>
      {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--c-line)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--c-soft)">{v}</text></g>)}
      {days.map((d, i) => {
        const x = L + i * slot + (slot - bar) / 2;
        const done = H - B - y(d.completed);
        const lost = H - B - y(d.cancelled);
        const gap = done && lost ? 2 : 0;
        return <g key={d.day} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} opacity={at === null || at === i ? 1 : 0.45}>
          <rect x={L + i * slot} y={0} width={slot} height={H - B} fill="transparent" />
          {done > 0 && (lost > 0 ? <rect x={x} y={y(d.completed)} width={bar} height={done} fill="var(--c-done)" /> : <path d={cap(x, y(d.completed), done)} fill="var(--c-done)" />)}
          {lost > 0 && <path d={cap(x, y(d.completed + d.cancelled), Math.max(1, lost - gap))} fill="var(--c-lost)" />}
          {(days.length - 1 - i) % every === 0 && <text x={x + bar / 2} y={H - 6} textAnchor={i === days.length - 1 ? 'end' : 'middle'} dx={i === days.length - 1 ? bar / 2 : 0} fontSize="12" fill="var(--c-soft)">{label(d.day)}</text>}
        </g>;
      })}
    </svg>
    <details className="mt-2 text-sm"><summary className="text-soft">Show as a table</summary><table className="num mt-2 w-full text-left"><thead><tr className="text-soft"><th className="font-medium">Day</th><th className="text-right font-medium">Booked</th><th className="text-right font-medium">Completed</th><th className="text-right font-medium">Cancelled</th></tr></thead>
      <tbody>{[...days].reverse().map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1">{label(d.day)}</td><td className="text-right">{d.booked}</td><td className="text-right">{d.completed}</td><td className="text-right">{d.cancelled}</td></tr>)}</tbody></table></details>
  </div>;
}
export function Bars({ rows }: { rows: { name: string; rides: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.rides));
  if (!rows.length) return <Empty>No rides in this period yet.</Empty>;
  return <ul className="space-y-3">{rows.map((r) => <li key={r.name}><span className="flex justify-between"><span>{r.name}</span><span className="num font-medium">{count(r.rides)}</span></span><span className="mt-1 block h-2 rounded-r bg-done" style={{ width: `${Math.max(1, (r.rides / max) * 100)}%` }} /></li>)}</ul>;
}
