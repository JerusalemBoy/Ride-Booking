'use client';
import { useId, useRef, useState } from 'react';
import { km, minutes, money } from '@/lib/format';
import type { FareResult, Place } from '@/lib/types';
import { Vehicle } from './vehicles';

const FIELD = 'h-12 w-full rounded-lg border border-line bg-page px-3 text-ink';

/** Live fares between two listed places. The server works them out; this only asks and shows. */
export function FareFinder({ places, initial, trip, detailed = false }: { places: Place[]; initial: FareResult | null; trip: [string, string]; detailed?: boolean }) {
  const [from, setFrom] = useState(trip[0]);
  const [to, setTo] = useState(trip[1]);
  const [result, setResult] = useState(initial);
  const [problem, setProblem] = useState(initial ? '' : 'Fares cannot be loaded right now. Choose a place to try again.');
  const [busy, setBusy] = useState(false);
  const turn = useRef(0);
  const id = useId();

  async function look(a: string, b: string) {
    setFrom(a); setTo(b);
    const mine = ++turn.current;
    setBusy(true); setProblem('');
    const r = await fetch(`/api/fares?from=${a}&to=${b}`).then((x) => x.json(), () => null);
    if (mine !== turn.current) return;
    setBusy(false);
    if (r?.data) setResult(r.data); else { setResult(null); setProblem(r?.error?.message ?? 'No connection. Check your network and try again.'); }
  }
  const options = (list: Place[]) => list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);

  return (
    <div className="rounded-2xl bg-raised p-5 text-ink sm:p-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor={`${id}f`} className="mb-1 block font-medium">From</label><select id={`${id}f`} className={FIELD} value={from} onChange={(e) => look(e.target.value, to)}>{options(places.filter((p) => p.in_area))}</select></div>
        <div><label htmlFor={`${id}t`} className="mb-1 block font-medium">To</label><select id={`${id}t`} className={FIELD} value={to} onChange={(e) => look(from, e.target.value)}>{options(places)}</select></div>
      </div>
      <div aria-live="polite" aria-busy={busy} className={busy ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        {problem && <p className="mt-4 rounded-lg border border-line p-4">{problem}</p>}
        {result && <>
          <p className="num mt-3 text-[.9375rem] leading-snug text-soft">About {km(result.distance_metres)}. {result.surge_multiplier > 1 ? `Peak hours now, so the ride costs ${result.surge_multiplier} times the usual fare.` : 'Normal fares now.'}{result.route_simulated && ' Sample prices, and the distance does not follow real roads.'}</p>
          <ul className="mt-2 divide-y divide-line">{result.options.map((o) => {
            const row = <><Vehicle kind={o.category} className={detailed ? 'h-12 w-20 shrink-0' : 'h-9 w-14 shrink-0'} /><span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{o.name}</span><span className="num block text-[.9375rem] leading-tight text-soft">{minutes(o.duration_seconds)}{o.seats > 0 && `, ${o.seats} ${o.seats === 1 ? 'seat' : 'seats'}`}</span></span><span className="num text-xl font-semibold">{money(o.fare.total_minor, result.currency)}</span></>;
            if (!detailed) return <li key={o.category} className="flex items-center gap-3 py-1">{row}</li>;
            const f = o.fare;
            const lines: [string, number][] = [['Base fare', f.base_minor], ['Distance', f.distance_minor], ['Time', f.time_minor], ['Minimum fare top-up', f.minimum_adjustment_minor], [`Peak hours (${f.surge_multiplier}x)`, f.surge_minor], ['Booking fee', f.booking_fee_minor], [`Tax (${f.tax_bps / 100}%)`, f.tax_minor], ['Rounding', f.rounding_minor]];
            return <li key={o.category}><details className="group"><summary className="flex items-center gap-3 py-2.5">{row}<svg viewBox="0 0 20 20" className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></summary>
              <dl className="num mb-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-tint p-4">{lines.filter(([, v]) => v !== 0).map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="text-right">{money(v, result.currency)}</dd></div>)}<div className="contents font-semibold"><dt>You pay</dt><dd className="text-right">{money(f.total_minor, result.currency)}</dd></div></dl></details></li>;
          })}</ul>
        </>}
      </div>
    </div>
  );
}
