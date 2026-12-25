'use client';
import { useState } from 'react';
import { request, useData } from '@/lib/api';
import { km, money, STATUS, when, words } from '@/lib/format';
import { useCan } from './shell';
import { Area, Button, Dialog, Pager, Problem, Status, Table, useAction, useToast } from './ui';

const CANCELLABLE = ['requested', 'searching', 'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified'];

export function RideTable({ query, poll = 0, empty }: { query: string; poll?: number; empty: string }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/rides?${query}&page=${page}`, poll);
  return <>
    <Table caption="Rides" rows={data} loading={loading} error={error} retry={reload} empty={empty} columns={[
      { head: 'Ride', cell: (r) => <button type="button" className="text-brand underline underline-offset-4" onClick={() => setOpen(r.id)}>{r.code}</button> },
      { head: 'Status', cell: (r) => <Status value={r.status} /> },
      { head: 'Route', cell: (r) => <span className="block max-w-72">{r.pickup_address} to {r.dropoff_address}</span> },
      { head: 'Vehicle', cell: (r) => r.category_name }, { head: 'Passenger', cell: (r) => r.passenger.name }, { head: 'Driver', cell: (r) => r.driver?.name ?? '–' },
      { head: 'Fare', right: true, cell: (r) => money(r.total_minor, r.currency) }, { head: 'Booked', cell: (r) => when(r.created_at) },
    ]} />
    <Pager meta={meta} onPage={setPage} />
    {open && <RideDialog id={open} onClose={() => { setOpen(null); void reload(); }} />}
  </>;
}

export function RideDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: r, error, reload } = useData<any>(`/admin/rides/${id}`, 4000);
  const can = useCan();
  const toast = useToast();
  const { busy, error: failed, run } = useAction();
  const [reason, setReason] = useState<string | null>(null);
  const f = r?.fare;
  const lines: [string, number][] = f ? ([['Base fare', f.base_minor], ['Distance', f.distance_minor], ['Time', f.time_minor], ['Minimum fare top-up', f.minimum_adjustment_minor], [`Peak pricing (${f.surge_multiplier}x)`, f.surge_minor], ['Waiting', f.waiting_minor], ['Booking fee', f.booking_fee_minor], [`Discount ${f.promotion_code ?? ''}`, -f.discount_minor], [`Tax (${f.tax_bps / 100}%)`, f.tax_minor], ['Earlier cancellation fee', f.dues_minor], ['Credit used', -f.credit_minor], ['Rounding', f.rounding_minor]] as [string, number][]).filter(([, v]) => v) : [];
  return <Dialog title={r ? `Ride ${r.code}` : 'Ride'} onClose={onClose}>
    {error && !r ? <Problem retry={reload}>{error}</Problem> : !r ? <div className="skeleton h-60" /> : <div className="space-y-5">
      <div><Status value={r.status} /><p className="mt-1">{r.pickup_address} to {r.dropoff_address}</p><p className="text-soft">{r.category_name}, {km(r.distance_metres)}, {words(r.payment_method)}{r.cancel_reason && `. Cancelled by ${r.cancelled_by}: ${words(r.cancel_reason)}`}</p>
        <p className="mt-2">Passenger: {r.passenger.name}</p><p>Driver: {r.driver ? `${r.driver.name}, ${r.driver.vehicle.registration_no}` : 'none'}</p></div>
      <div><h3 className="mb-1 font-semibold">Fare</h3><dl className="num">{lines.map(([k, v]) => <div key={k} className="flex justify-between py-0.5"><dt>{k}</dt><dd>{money(v, r.currency)}</dd></div>)}<div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>Passenger pays</dt><dd>{money(r.total_minor, r.currency)}</dd></div><div className="flex justify-between py-0.5 text-soft"><dt>Commission from the driver</dt><dd>{money(f.commission_minor, r.currency)}</dd></div></dl></div>
      <div><h3 className="mb-1 font-semibold">History</h3><ol className="num">{r.history.map((h: any, i: number) => <li key={i} className="flex justify-between gap-4 py-0.5"><span>{STATUS[h.status]?.label ?? h.status}</span><time className="text-soft">{new Date(h.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time></li>)}</ol></div>
      {can('rides.manage') && CANCELLABLE.includes(r.status) && (reason === null ? <Button kind="danger" onClick={() => setReason('')}>Cancel this ride</Button> : <div className="space-y-3"><Area label="Reason, shown in the audit log" value={reason} onChange={(e) => setReason(e.target.value)} />{failed && <Problem>{failed}</Problem>}<div className="flex gap-2"><Button kind="danger" busy={busy} disabled={reason.trim().length < 3} onClick={() => run(async () => { await request('POST', `/admin/rides/${id}/cancel`, { reason }); toast('Ride cancelled. The passenger pays no fee.'); setReason(null); await reload(); })}>Cancel without a fee</Button><Button onClick={() => setReason(null)}>Keep the ride</Button></div></div>)}
    </div>}
  </Dialog>;
}
