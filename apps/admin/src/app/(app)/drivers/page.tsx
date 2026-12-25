'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Card, Page, Pager, SearchBox, Select, Status, Table } from '@/components/ui';
import { useData } from '@/lib/api';
import { day, STATUS } from '@/lib/format';

function Drivers() {
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/drivers?${new URLSearchParams({ page: String(page), ...(q && { q }), ...(status && { status }) })}`);
  const soon = (d: string | null) => d && new Date(d).getTime() < Date.now() + 30 * 86_400_000;
  return <Page title="Drivers"><Card>
    <div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Name, phone or plate" value={q} onChange={(v) => { setQ(v); setPage(1); }} /><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={[['', 'Every status'], ...['pending', 'approved', 'incomplete', 'rejected', 'suspended'].map((s) => [s, STATUS[s]!.label] as [string, string])]} /></div>
    <Table caption="Drivers" rows={data} loading={loading} error={error} retry={reload} empty="No drivers match." columns={[
      { head: 'Driver', cell: (d) => <Link className="text-brand underline underline-offset-4" href={`/drivers/${d.id}`}>{d.name || 'No name yet'}</Link> },
      { head: 'Status', cell: (d) => <Status value={d.verification_status} /> }, { head: 'Now', cell: (d) => (d.is_online ? 'Online' : 'Offline') },
      { head: 'Vehicle', cell: (d) => (d.registration_no ? `${d.make} ${d.model}, ${d.registration_no}` : '–') }, { head: 'Phone', cell: (d) => d.phone },
      { head: 'Trips', right: true, cell: (d) => d.trips }, { head: 'Rating', right: true, cell: (d) => d.rating ?? '–' },
      { head: 'Next document expiry', cell: (d) => <span className={soon(d.next_expiry) ? 'font-medium text-bad' : ''}>{day(d.next_expiry)}{soon(d.next_expiry) && ', soon'}</span> },
    ]} />
    <Pager meta={meta} onPage={setPage} />
  </Card></Page>;
}
export default function DriversPage() { return <Suspense><Drivers /></Suspense>; }
