'use client';
import { useState } from 'react';
import { useCan } from '@/components/shell';
import { Area, Button, Card, Dialog, Page, Pager, Problem, SearchBox, Select, Status, Table, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { day } from '@/lib/format';

export default function PassengersPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<any>(null);
  const [reason, setReason] = useState('');
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/passengers?${new URLSearchParams({ page: String(page), ...(q && { q }), ...(status && { status }) })}`);
  const { busy, error: failed, run } = useAction();
  const can = useCan();
  const toast = useToast();
  const suspend = target?.status === 'active';
  return <Page title="Passengers"><Card>
    <div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Name, phone or email" value={q} onChange={(v) => { setQ(v); setPage(1); }} /><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={[['', 'Every status'], ['active', 'Active'], ['suspended', 'Suspended']]} /></div>
    <Table caption="Passengers" rows={data} loading={loading} error={error} retry={reload} empty="No passengers match." columns={[
      { head: 'Passenger', cell: (u) => u.name || 'No name yet' }, { head: 'Phone', cell: (u) => u.phone ?? '–' }, { head: 'Status', cell: (u) => <Status value={u.status} /> }, { head: 'Trips', right: true, cell: (u) => u.trips }, { head: 'Cancelled', right: true, cell: (u) => u.cancelled }, { head: 'Joined', cell: (u) => day(u.created_at) },
      ...(can('users.manage') ? [{ head: 'Action', cell: (u: any) => <Button onClick={() => { setTarget(u); setReason(''); }}>{u.status === 'active' ? 'Suspend' : 'Reactivate'}</Button> }] : []),
    ]} />
    <Pager meta={meta} onPage={setPage} />
    {target && <Dialog title={`${suspend ? 'Suspend' : 'Reactivate'} ${target.name || 'this passenger'}`} onClose={() => setTarget(null)}>
      <p>{suspend ? 'They are signed out at once and cannot book until you reactivate them.' : 'They can sign in and book again.'}</p><Area label="Reason, kept in the audit log" value={reason} onChange={(e) => setReason(e.target.value)} />{failed && <Problem>{failed}</Problem>}
      <Button kind={suspend ? 'danger' : 'main'} busy={busy} disabled={reason.trim().length < 3} onClick={() => run(async () => { await request('POST', `/admin/passengers/${target.id}/status`, { status: suspend ? 'suspended' : 'active', reason }); toast(suspend ? 'Passenger suspended.' : 'Passenger reactivated.'); setTarget(null); await reload(); })}>{suspend ? 'Suspend passenger' : 'Reactivate passenger'}</Button></Dialog>}
  </Card></Page>;
}
