'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useCan } from '@/components/shell';
import { Area, Button, Card, Dialog, Page, Problem, Status, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { day, words } from '@/lib/format';

type Ask = { title: string; label: string; path: string; body: object; done: string };
export default function DriverPage() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, reload } = useData<any>(`/admin/drivers/${id}`);
  const can = useCan();
  const toast = useToast();
  const { busy, error: failed, run } = useAction();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [note, setNote] = useState('');
  if (error && !d) return <Problem retry={reload}>{error}</Problem>;
  if (!d) return <div className="skeleton h-96" />;
  const send = (path: string, body: object, done: string) => run(async () => { await request('POST', path, body); toast(done); setAsk(null); setNote(''); await reload(); });
  const decide = (decision: string, done: string) => send(`/admin/drivers/${id}/decision`, { decision }, done);
  const question = (title: string, label: string, decision: string, done: string) => setAsk({ title, label, path: `/admin/drivers/${id}/decision`, body: { decision }, done });
  const missing = (d.missing as string[]).map((m) => (m === 'vehicle' ? 'approved vehicle' : words(m.replace('document:', '')).toLowerCase()));
  const reviewer = can('drivers.verify');
  const documentsReady = !(d.missing as string[]).some((m) => m.startsWith('document:'));

  return <Page title={d.name || 'Driver'} actions={reviewer && <span className="flex flex-wrap gap-2">
    {d.verification_status === 'pending' && <><Button kind="main" busy={busy} disabled={!documentsReady} onClick={() => decide('approve', 'Driver approved. They can go online now.')}>Approve driver</Button><Button kind="danger" onClick={() => question('Reject this application', 'What the driver should fix', 'reject', 'Application rejected.')}>Reject</Button></>}
    {d.verification_status === 'approved' && <Button kind="danger" onClick={() => question('Suspend this driver', 'Reason, shown to the driver', 'suspend', 'Driver suspended and taken offline.')}>Suspend</Button>}
    {d.verification_status === 'suspended' && <Button kind="main" busy={busy} onClick={() => decide('reinstate', 'Driver reinstated.')}>Reinstate</Button>}
  </span>}>
    <p><Link href="/drivers" className="text-brand underline underline-offset-4">All drivers</Link></p>
    {failed && !ask && <Problem>{failed}</Problem>}
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Status"><dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2"><dt className="text-soft">Verification</dt><dd><Status value={d.verification_status} />{d.status_note && <span className="block">{d.status_note}</span>}</dd><dt className="text-soft">Now</dt><dd>{d.is_online ? 'Online' : 'Offline'}</dd><dt className="text-soft">City</dt><dd>{d.city}</dd><dt className="text-soft">Phone</dt><dd className="num">{d.phone}</dd><dt className="text-soft">Joined</dt><dd>{day(d.created_at)}</dd>
        <dt className="text-soft">Still needed</dt><dd>{missing.length ? <span className="text-warn">{missing.join(', ')}</span> : 'Nothing'}</dd></dl></Card>
      <Card title="Performance and vehicle"><dl className="num grid grid-cols-[auto_1fr] gap-x-6 gap-y-2"><dt className="text-soft">Completed trips</dt><dd>{d.trips}</dd><dt className="text-soft">Rating</dt><dd>{d.rating ? `${d.rating} from ${d.rating_count} ratings` : 'Not rated yet'}</dd><dt className="text-soft">Requests accepted</dt><dd>{d.acceptance_rate == null ? 'No requests yet' : `${Math.round(d.acceptance_rate * 100)}%`}</dd>
        {d.vehicle && <><dt className="text-soft">Vehicle</dt><dd>{d.vehicle.colour} {d.vehicle.make} {d.vehicle.model}{d.vehicle.is_electric && ', electric'}</dd><dt className="text-soft">Plate</dt><dd>{d.vehicle.registration_no}</dd><dt className="text-soft">Used for</dt><dd>{(d.vehicle.categories ?? []).map(words).join(', ')}</dd><dt className="text-soft">Permit until</dt><dd>{day(d.vehicle.permit_expires_on)}</dd></>}</dl></Card>
    </div>
    <Card title="Documents" note={d.is_demo ? 'Demonstration account. The sample files are blank images, and no real check of identity takes place.' : 'Compare each file with the issuing authority before you approve it. Opening a file is recorded.'}>
      <ul className="divide-y divide-line">{d.documents.map((x: any) => <li key={x.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div><p className="font-medium">{x.name}{!x.is_mandatory && ' (optional)'}</p><p className="num text-sm text-soft">{x.id ? [x.number_last4 && `Ends in ${x.number_last4}`, x.expires_on && `Valid until ${day(x.expires_on)}`, x.review_note].filter(Boolean).join('. ') || 'Uploaded' : 'Not uploaded'}</p></div>
        <div className="flex flex-wrap items-center gap-2">{x.id && <Status value={x.status} />}{x.id && reviewer && <><a className="inline-flex min-h-10 items-center rounded-lg border border-line px-4 font-medium hover:bg-raised" href={`/api/v1/admin/documents/${x.id}/file`} target="_blank" rel="noreferrer">Open file</a>
          {x.status !== 'approved' && <Button busy={busy} onClick={() => send(`/admin/documents/${x.id}/review`, { decision: 'approved' }, `${x.name} approved.`)}>Approve</Button>}
          {x.status !== 'rejected' && <Button onClick={() => setAsk({ title: `Reject: ${x.name}`, label: 'What the driver should fix', path: `/admin/documents/${x.id}/review`, body: { decision: 'rejected' }, done: `${x.name} rejected. The driver has been told.` })}>Reject</Button>}</>}</div>
      </li>)}</ul>
    </Card>
    {ask && <Dialog title={ask.title} onClose={() => { setAsk(null); setNote(''); }}><Area label={ask.label} value={note} onChange={(e) => setNote(e.target.value)} />{failed && <Problem>{failed}</Problem>}<Button kind="danger" busy={busy} disabled={note.trim().length < 3} onClick={() => send(ask.path, { ...ask.body, note }, ask.done)}>{ask.title}</Button></Dialog>}
  </Page>;
}
