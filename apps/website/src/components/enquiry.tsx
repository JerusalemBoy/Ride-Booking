'use client';
import { useState } from 'react';
import { date } from '@/lib/format';
import { Area, Field, Problem, Select, Submit, text, useSend } from './form';

const KINDS: [string, string][] = [['question', 'A question'], ['complaint', 'A complaint about a trip'], ['lost_item', 'Something I left behind'], ['business', 'Business or press']];

export function EnquiryForm({ grievance = false }: { grievance?: boolean }) {
  const { busy, failure, send, form } = useSend();
  const [sent, setSent] = useState<{ reference: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);
  if (sent) return (
    <div role="status" className="rounded-2xl bg-tint p-6">
      <h3 className="text-2xl font-bold">We have your message</h3>
      <p className="mt-2">Your reference is</p><p className="num mt-1 text-3xl font-bold tracking-wide">{sent.reference}</p>
      <p className="mt-3">Keep it. To read our answer, enter the reference and {sent.email} under <a href="/grievance-redressal#status" className="link">Check a message</a>.</p>
      <div className="mt-5 flex flex-wrap gap-3"><button type="button" className="min-h-11 rounded-lg border border-current px-4 font-semibold" onClick={() => navigator.clipboard?.writeText(sent.reference).then(() => setCopied(true), () => undefined)}>{copied ? 'Copied' : 'Copy the reference'}</button><button type="button" className="min-h-11 rounded-lg px-4 font-semibold underline underline-offset-4" onClick={() => { setSent(null); setCopied(false); }}>Send another message</button></div>
    </div>
  );
  return (
    <form ref={form} noValidate className="space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      const d = new FormData(e.currentTarget);
      const email = text(d, 'email');
      const r = await send<{ reference: string }>('/api/enquiries', { kind: grievance ? 'grievance' : text(d, 'kind'), full_name: text(d, 'full_name'), email, phone: text(d, 'phone') || undefined, ride_code: text(d, 'ride_code') || undefined, body: text(d, 'body') });
      if (r) setSent({ reference: r.reference, email });
    }}>
      {!grievance && <Select label="What is it about?" name="kind" options={KINDS} />}
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Your name" name="full_name" autoComplete="name" maxLength={80} error={failure?.fields.full_name} /><Field label="Email" name="email" type="email" autoComplete="email" maxLength={200} error={failure?.fields.email} /></div>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={20} error={failure?.fields.phone} /><Field label="Ride number (optional)" name="ride_code" maxLength={20} hint="It is on your receipt and starts with NV." error={failure?.fields.ride_code} /></div>
      <Area label={grievance ? 'What went wrong, and what would put it right?' : 'Your message'} name="body" maxLength={4000} error={failure?.fields.body} />
      <p className="text-[.9375rem] text-soft">We use these details only to answer you. Never send a card number, a password or a sign-in code.</p>
      <Problem failure={failure} /><Submit busy={busy}>{grievance ? 'Send the grievance' : 'Send the message'}</Submit>
    </form>
  );
}

export function EnquiryStatus() {
  const { busy, failure, send, form } = useSend();
  const [found, setFound] = useState<{ reference: string; status: string; resolution: string; created_at: string; resolved_at: string | null } | null>(null);
  return (
    <form ref={form} noValidate className="space-y-5" onSubmit={async (e) => { e.preventDefault(); const d = new FormData(e.currentTarget); setFound(null); setFound(await send('/api/enquiries/status', { reference: text(d, 'reference'), email: text(d, 'email') })); }}>
      <Field label="Reference" name="reference" placeholder="NW-" autoCapitalize="characters" autoComplete="off" maxLength={20} error={failure?.fields.reference} /><Field label="Email you used" name="email" type="email" autoComplete="email" maxLength={200} error={failure?.fields.email} />
      <Problem failure={failure} /><Submit busy={busy}>Check the message</Submit>
      {found && <div role="status" className="rounded-lg bg-tint p-5">{found.status === 'resolved' ? <><p className="font-semibold">Answered on {date(found.resolved_at!)}</p><p className="mt-2 whitespace-pre-line">{found.resolution}</p></> : <><p className="font-semibold">Waiting for an answer</p><p className="mt-1">We received it on {date(found.created_at)}.</p></>}</div>}
    </form>
  );
}
