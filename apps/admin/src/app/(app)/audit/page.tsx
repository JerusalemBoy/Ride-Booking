'use client';
import { useState } from 'react';
import { Card, Page, Pager, Table } from '@/components/ui';
import { useData } from '@/lib/api';
import { when, words } from '@/lib/format';

const summary = (d: Record<string, any>) => Object.entries((d.changes ?? d) as Record<string, any>).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${words(k)}: ${v?.to !== undefined ? `${v.from} to ${v.to}` : typeof v === 'object' ? JSON.stringify(v) : v}`).join('. ');
export default function AuditPage() {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/audit?page=${page}`);
  return <Page title="Audit log"><Card><Table caption="Audit log" rows={data} loading={loading} error={error} retry={reload} empty="Nothing recorded yet." columns={[
    { head: 'When', cell: (a) => when(a.created_at) }, { head: 'Who', cell: (a) => a.actor ?? 'System' }, { head: 'Action', cell: (a) => words(a.action.replace('.', ' ')) }, { head: 'Details', cell: (a) => <span className="block max-w-xl break-words">{summary(a.details) || '–'}</span> }, { head: 'Address', cell: (a) => a.ip ?? '–' },
  ]} /><Pager meta={meta} onPage={setPage} /></Card></Page>;
}
