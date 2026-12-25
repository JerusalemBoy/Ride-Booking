'use client';
import { useState } from 'react';
import { useCan } from '@/components/shell';
import { Area, Button, Card, Dialog, Field, Page, Problem, Table, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { money } from '@/lib/format';

// Each field: key, label, and how many stored units make one unit on screen.
const FIELDS: [string, string, number][] = [
  ['base_minor', 'Base fare (₹)', 100], ['included_metres', 'Distance in the base fare (km)', 1000], ['per_km_minor', 'Each further km (₹)', 100], ['per_minute_minor', 'Each minute (₹)', 100], ['minimum_minor', 'Minimum fare (₹)', 100], ['booking_fee_minor', 'Booking fee (₹)', 100],
  ['free_waiting_seconds', 'Free waiting (minutes)', 60], ['waiting_minute_minor', 'Each minute of waiting after that (₹)', 100], ['cancel_grace_seconds', 'Free cancellation after a driver accepts (minutes)', 60], ['cancel_bps', 'Cancellation fee (% of fare)', 100], ['cancel_max_minor', 'Highest cancellation fee (₹)', 100],
  ['tax_bps', 'Tax (%)', 100], ['commission_bps', 'Commission from the driver (%)', 100], ['max_surge', 'Highest peak multiplier', 1],
];
export default function PricingPage() {
  const { data, error, reload } = useData<{ cities: any[] }>('/admin/pricing');
  const [edit, setEdit] = useState<{ city: any; item: any; form: Record<string, string> } | null>(null);
  const [gate, setGate] = useState<{ city: any; item: any; note: string } | null>(null);
  const { busy, error: failed, run } = useAction();
  const edits = useCan()('pricing.manage');
  const toast = useToast();
  if (error && !data) return <Problem retry={reload}>{error}</Problem>;
  if (!data) return <div className="skeleton h-96" />;
  return <Page title="Pricing and availability">{data.cities.map((city) => <div key={city.id} className="space-y-5">
    <Card title={city.name} note={`Country limits: peak pricing up to ${city.max_surge}x and commission up to ${city.max_commission_bps / 100}%.`}>
      <Table<any> caption={`Prices in ${city.name}`} loading={false} retry={reload} empty="No vehicle types yet." rows={city.categories.map((c: any) => ({ id: c.category, ...c }))} columns={[
        { head: 'Vehicle', cell: (c) => <span className="font-medium">{c.name}</span> }, { head: 'Bookings', cell: (c) => <span className={c.is_enabled ? 'font-medium text-good' : 'text-soft'}>{c.is_enabled ? 'Open' : 'Closed'}</span> },
        { head: 'Base', right: true, cell: (c) => money(c.rule?.base_minor) }, { head: 'Per km', right: true, cell: (c) => money(c.rule?.per_km_minor) }, { head: 'Per minute', right: true, cell: (c) => money(c.rule?.per_minute_minor) }, { head: 'Minimum', right: true, cell: (c) => money(c.rule?.minimum_minor) }, { head: 'Commission', right: true, cell: (c) => `${c.rule?.commission_bps / 100}%` },
        ...(edits ? [{ head: 'Change', cell: (c: any) => <span className="flex gap-2"><Button onClick={() => setEdit({ city, item: c, form: Object.fromEntries(FIELDS.map(([k, , u]) => [k, String(c.rule[k] / u)])) })}>Prices</Button><Button onClick={() => setGate({ city, item: c, note: c.legal_note })}>{c.is_enabled ? 'Close' : 'Open'}</Button></span> }] : []),
      ]} />
      <details className="mt-4"><summary className="font-medium">Legal notes for each vehicle type</summary><dl className="mt-2 space-y-2">{city.categories.map((c: any) => <div key={c.category}><dt className="font-medium">{c.name}</dt><dd className="max-w-prose text-soft">{c.legal_note}</dd></div>)}</dl></details>
    </Card>
    <Card title="Peak hours" note="Passengers see the multiplier and the added amount before they book."><ul className="divide-y divide-line">{city.peak_windows.map((w: any) => <Peak key={`${w.id}${w.multiplier}${w.is_active}`} w={w} edits={edits} saved={reload} />)}</ul></Card>
  </div>)}
    {edit && <Dialog title={`Prices for ${edit.item.name} in ${edit.city.name}`} onClose={() => setEdit(null)}><p>New prices apply to new quotes. Quotes and rides already made keep theirs.</p>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await request('PUT', `/admin/pricing/${edit.city.id}/${edit.item.category}`, Object.fromEntries(FIELDS.map(([k, , u]) => [k, u === 1 ? Number(edit.form[k]) : Math.round(Number(edit.form[k]) * u)]))); toast('Prices saved.'); setEdit(null); await reload(); }); }}>
        <div className="grid gap-3 sm:grid-cols-2 sm:items-end">{FIELDS.map(([k, label]) => <Field key={k} label={label} type="number" step="any" min={k === 'max_surge' ? 1 : 0} required value={edit.form[k]} onChange={(e) => setEdit({ ...edit, form: { ...edit.form, [k]: e.target.value } })} />)}</div>
        {failed && <Problem>{failed}</Problem>}<Button type="submit" kind="main" busy={busy}>Save prices</Button></form></Dialog>}
    {gate && <Dialog title={`${gate.item.is_enabled ? 'Close' : 'Open'} ${gate.item.name} in ${gate.city.name}`} onClose={() => setGate(null)}><p>{gate.item.is_enabled ? 'New bookings stop at once. Rides under way continue.' : 'Open a vehicle type only where you hold the licences and permits it needs.'}</p>
      <Area label="Legal basis or reason, kept on record" value={gate.note} onChange={(e) => setGate({ ...gate, note: e.target.value })} />{failed && <Problem>{failed}</Problem>}
      <Button kind={gate.item.is_enabled ? 'danger' : 'main'} busy={busy} disabled={gate.note.trim().length < 3} onClick={() => run(async () => { await request('PUT', `/admin/availability/${gate.city.id}/${gate.item.category}`, { is_enabled: !gate.item.is_enabled, legal_note: gate.note }); toast(`${gate.item.name} is ${gate.item.is_enabled ? 'closed' : 'open'} for bookings.`); setGate(null); await reload(); })}>{gate.item.is_enabled ? 'Close bookings' : 'Open bookings'}</Button></Dialog>}
  </Page>;
}
function Peak({ w, edits, saved }: { w: any; edits: boolean; saved: () => Promise<void> }) {
  const [value, set] = useState(String(w.multiplier));
  const { busy, error, run } = useAction();
  const toast = useToast();
  const save = (is_active: boolean) => run(async () => { await request('PATCH', `/admin/peak-windows/${w.id}`, { multiplier: Number(value), is_active }); toast('Peak hours saved.'); await saved(); });
  return <li className="flex flex-wrap items-end justify-between gap-3 py-3"><div><p className="font-medium">{w.label}</p><p className="num text-soft">{w.days_of_week.map((d: number) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}, {w.starts_at.slice(0, 5)} to {w.ends_at.slice(0, 5)}. {w.is_active ? `On, ${w.multiplier}x` : 'Off'}</p>{error && <Problem>{error}</Problem>}</div>
    {edits && <div className="flex items-end gap-2"><Field label="Multiplier" type="number" step="0.05" min="1" max="5" className="w-28" value={value} onChange={(e) => set(e.target.value)} /><Button busy={busy} onClick={() => save(w.is_active)}>Save</Button><Button busy={busy} onClick={() => save(!w.is_active)}>{w.is_active ? 'Switch off' : 'Switch on'}</Button></div>}</li>;
}
