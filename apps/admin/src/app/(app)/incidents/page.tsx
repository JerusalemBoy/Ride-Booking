'use client';
import { useState } from 'react';
import { RideDialog } from '@/components/rides';
import { Button, Card, Empty, Page, Problem, Status, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { when, words } from '@/lib/format';

export default function IncidentsPage() {
  const { data, error, loading, reload } = useData<any[]>('/admin/incidents', 4000);
  const [ride, setRide] = useState<string | null>(null);
  const { busy, error: failed, run } = useAction();
  const toast = useToast();
  const move = (id: string, status: string) => run(async () => { await request('POST', `/admin/incidents/${id}/status`, { status }); toast(status === 'resolved' ? 'Incident resolved.' : 'You are handling this incident.'); await reload(); });
  return <Page title="Safety incidents"><p className="max-w-prose">An SOS alerts only this page. Navuka does not contact the police or an ambulance, so call the person, and call 112 if they are in danger.</p><Card>
    {failed && <Problem>{failed}</Problem>}
    {error && !data ? <Problem retry={reload}>{error}</Problem> : loading ? <div className="skeleton h-60" /> : !data?.length ? <Empty>No incidents reported.</Empty> : <ul className="divide-y divide-line">{data.map((i) => <li key={i.id} className="flex flex-wrap items-start justify-between gap-4 py-4"><div className="max-w-prose">
      <p className="flex flex-wrap items-center gap-x-4"><strong className={i.kind === 'sos' ? 'text-lg text-bad' : 'text-lg'}>{i.kind === 'sos' ? 'SOS' : words(i.kind)}</strong><Status value={i.status} /></p><p>{i.by_driver ? 'Driver' : 'Passenger'} {i.reporter}, <a className="num text-brand underline underline-offset-4" href={`tel:${i.reporter_phone}`}>{i.reporter_phone}</a></p>{i.note && <p className="whitespace-pre-line">{i.note}</p>}
      <p className="text-soft">{when(i.created_at)}{i.lat != null && <>, <a className="text-brand underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=17/${i.lat}/${i.lng}`}>reported position</a></>}</p><button type="button" className="text-brand underline underline-offset-4" onClick={() => setRide(i.ride_id)}>Ride {i.ride_code}</button></div>
      <div className="flex items-start gap-2">{i.status === 'open' && <Button kind="main" busy={busy} onClick={() => move(i.id, 'acknowledged')}>I am handling this</Button>}{i.status !== 'resolved' && <Button busy={busy} onClick={() => move(i.id, 'resolved')}>Mark resolved</Button>}</div></li>)}</ul>}
    {ride && <RideDialog id={ride} onClose={() => setRide(null)} />}
  </Card></Page>;
}
