'use client';
import { useState } from 'react';
import { RideDialog } from '@/components/rides';
import { useCan } from '@/components/shell';
import { Area, Button, Card, Dialog, Empty, Field, Page, Pager, Problem, Select, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { money, when, words } from '@/lib/format';

const SOURCES: [string, string][] = [['app', 'From the apps'], ['website', 'From the website']];

export default function SupportPage() {
  const [source, setSource] = useState('app');
  const [status, setStatus] = useState('open');
  return <Page title="Support and disputes" actions={<div className="flex flex-wrap gap-2"><Select label="Source" value={source} onChange={(e) => setSource(e.target.value)} options={SOURCES} /><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={[['open', 'Open'], ['resolved', 'Resolved']]} /></div>}>
    {source === 'app' ? <Tickets key={status} status={status} /> : <Enquiries key={status} status={status} />}
  </Page>;
}

/** Messages from people who wrote through the public website, often without an account. */
function Enquiries({ status }: { status: string }) {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/enquiries?status=${status}&page=${page}`, 15_000);
  const [open, setOpen] = useState<any>(null);
  const [answer, setAnswer] = useState('');
  const { busy, error: failed, run } = useAction();
  const toast = useToast();
  return <Card>
    {error && !data ? <Problem retry={reload}>{error}</Problem> : loading ? <div className="skeleton h-60" /> : !data?.length ? <Empty>{status === 'open' ? 'Nothing is waiting for an answer.' : 'No answered messages yet.'}</Empty> :
      <ul className="divide-y divide-line">{data.map((e) => <li key={e.id} className="flex flex-wrap items-start justify-between gap-4 py-4"><div className="min-w-0 max-w-prose"><p className="text-sm text-soft">{words(e.kind)}, {e.full_name}, {when(e.created_at)}</p><h2 className="font-semibold">{e.reference}{e.ride_code && `, ride ${e.ride_code} (not checked)`}</h2><p className="whitespace-pre-line break-words">{e.body}</p><p className="mt-1 break-words text-sm text-soft">{[e.email, e.phone].filter(Boolean).join(', ')}</p>{e.resolution && <p className="mt-2 whitespace-pre-line text-soft">Answer: {e.resolution}</p>}</div>
        {e.status === 'open' && <Button kind="main" aria-label={`Answer ${e.reference}`} onClick={() => { setOpen(e); setAnswer(''); }}>Answer</Button>}</li>)}</ul>}
    <Pager meta={meta} onPage={setPage} />
    {open && <Dialog title={`Answer ${open.reference}`} onClose={() => setOpen(null)}><p className="whitespace-pre-line break-words text-soft">{open.body}</p><Area label="Your answer. The person reads it on the website with this reference." value={answer} maxLength={4000} onChange={(e) => setAnswer(e.target.value)} />
      {failed && <Problem>{failed}</Problem>}<Button kind="main" busy={busy} disabled={answer.trim().length < 3} onClick={() => run(async () => { const { data: r } = await request('POST', `/admin/enquiries/${open.id}/resolve`, { resolution: answer }); toast(r.emailed ? 'Answer saved. We emailed the person.' : r.email_simulated ? 'Answer saved. The email was simulated, not sent.' : 'Answer saved. No email was sent, because no email provider is set up.'); setOpen(null); await reload(); })}>Save and close</Button></Dialog>}
  </Card>;
}

function Tickets({ status }: { status: string }) {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useData<any[]>(`/admin/tickets?status=${status}&page=${page}`, 15_000);
  const [ride, setRide] = useState<string | null>(null);
  const [ticket, setTicket] = useState<any>(null);
  const [answer, setAnswer] = useState('');
  const [refund, setRefund] = useState('');
  const { busy, error: failed, run } = useAction();
  const can = useCan();
  const toast = useToast();
  const refundable = ticket?.kind === 'dispute' && ticket.payment_status === 'succeeded' && can('refunds.manage');
  return <Card>
    {error && !data ? <Problem retry={reload}>{error}</Problem> : loading ? <div className="skeleton h-60" /> : !data?.length ? <Empty>{status === 'open' ? 'Nothing is waiting for an answer.' : 'No resolved requests yet.'}</Empty> :
      <ul className="divide-y divide-line">{data.map((t) => <li key={t.id} className="flex flex-wrap items-start justify-between gap-4 py-4"><div className="max-w-prose"><p className="text-sm text-soft">{words(t.kind)}, {t.user_name}, {when(t.created_at)}</p><h2 className="font-semibold">{t.subject}</h2><p className="whitespace-pre-line">{t.body}</p>
        {t.ride_id && <button type="button" className="mt-1 text-brand underline underline-offset-4" onClick={() => setRide(t.ride_id)}>Ride {t.ride_code}{t.paid_minor != null && `, ${money(t.paid_minor, t.currency)}`}</button>}{t.resolution && <p className="mt-2 text-soft">Answer: {t.resolution}</p>}</div>
        {t.status === 'open' && <Button kind="main" onClick={() => { setTicket(t); setAnswer(''); setRefund(''); }}>{t.kind === 'dispute' ? 'Settle' : 'Answer'}</Button>}</li>)}</ul>}
    <Pager meta={meta} onPage={setPage} />
    {ride && <RideDialog id={ride} onClose={() => setRide(null)} />}
    {ticket && <Dialog title={ticket.subject} onClose={() => setTicket(null)}><Area label="Your answer, shown to the person" value={answer} onChange={(e) => setAnswer(e.target.value)} />
      {refundable && <Field label={`Refund, up to ${money(ticket.paid_minor, ticket.currency)}`} type="number" min="0" step="any" max={ticket.paid_minor / 100} value={refund} onChange={(e) => setRefund(e.target.value)} hint={ticket.payment_method === 'cash' ? 'Leave empty for no refund. Cash rides are refunded as Navuka credit.' : 'Leave empty for no refund. It goes back to the original payment method.'} />}
      {ticket.kind === 'dispute' && !can('refunds.manage') && <p className="text-soft">Your role can close this without a refund. A finance manager can issue one.</p>}
      {failed && <Problem>{failed}</Problem>}<Button kind="main" busy={busy} disabled={answer.trim().length < 3} onClick={() => run(async () => { const minor = Math.round(Number(refund || 0) * 100); await request('POST', `/admin/tickets/${ticket.id}/resolve`, { resolution: answer, refund_minor: minor }); toast(minor ? `Refunded ${money(minor, ticket.currency)}.` : 'Answer sent.'); setTicket(null); await reload(); })}>{Number(refund) > 0 ? 'Refund and close' : 'Send and close'}</Button></Dialog>}
  </Card>;
}
