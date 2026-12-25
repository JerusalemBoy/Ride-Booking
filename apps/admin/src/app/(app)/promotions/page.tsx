'use client';
import { useState } from 'react';
import { Button, Card, Dialog, Field, Page, Problem, Table, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { day, money } from '@/lib/format';

const BLANK = { code: '', title: '', kind: 'percent', amount: '', max: '', min: '0', limit: '1', first: false, ends: '' };
export default function PromotionsPage() {
  const { data, loading, error, reload } = useData<any[]>('/admin/promotions');
  const [form, setForm] = useState<typeof BLANK | null>(null);
  const { busy, error: failed, run } = useAction();
  const toast = useToast();
  const text = (k: keyof typeof BLANK) => ({ value: String(form![k]), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form!, [k]: e.target.value }) });
  return <Page title="Promotions" actions={<Button kind="main" onClick={() => setForm(BLANK)}>New code</Button>}><Card>
    {failed && !form && <Problem>{failed}</Problem>}
    <Table caption="Promotional codes" rows={data} loading={loading} error={error} retry={reload} empty="No codes yet. Create the first one." columns={[
      { head: 'Code', cell: (p) => <span className="font-medium">{p.code}</span> }, { head: 'Offer', cell: (p) => p.title }, { head: 'Discount', cell: (p) => (p.percent_bps ? `${p.percent_bps / 100}%, up to ${money(p.max_discount_minor, p.currency)}` : money(p.flat_minor, p.currency)) }, { head: 'Lowest fare', right: true, cell: (p) => (p.min_fare_minor ? money(p.min_fare_minor, p.currency) : 'Any') },
      { head: 'Used', right: true, cell: (p) => p.used }, { head: 'Ends', cell: (p) => day(p.ends_at) }, { head: 'Active', cell: (p) => <Button busy={busy} onClick={() => run(async () => { await request('PATCH', `/admin/promotions/${p.id}`, { is_active: !p.is_active }); toast(`${p.code} is ${p.is_active ? 'off' : 'on'}.`); await reload(); })}>{p.is_active ? 'Switch off' : 'Switch on'}</Button> },
    ]} />
    {form && <Dialog title="New promotional code" onClose={() => setForm(null)}><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => {
      const amount = Math.round(Number(form.amount) * 100);
      await request('POST', '/admin/promotions', { code: form.code, title: form.title, percent_bps: form.kind === 'percent' ? amount : 0, flat_minor: form.kind === 'flat' ? amount : 0, max_discount_minor: form.kind === 'flat' ? amount : Math.round(Number(form.max) * 100), min_fare_minor: Math.round(Number(form.min) * 100), first_ride_only: form.first, per_user_limit: Number(form.limit), ends_at: new Date(`${form.ends}T23:59:59+05:30`).toISOString() });
      toast(`${form.code.toUpperCase()} is live.`); setForm(null); await reload();
    }); }}>
      <Field label="Code" required pattern="[A-Za-z0-9]{3,20}" hint="3 to 20 letters and numbers" {...text('code')} /><Field label="What passengers see" required minLength={3} {...text('title')} />
      <fieldset className="flex gap-5"><legend className="mb-1 text-sm font-medium">Type</legend>{[['percent', 'Percentage'], ['flat', 'Fixed amount']].map(([v, t]) => <label key={v} className="flex min-h-10 items-center gap-2"><input type="radio" name="kind" checked={form.kind === v} onChange={() => setForm({ ...form, kind: v! })} />{t}</label>)}</fieldset>
      <div className="grid gap-3 sm:grid-cols-2"><Field label={form.kind === 'percent' ? 'Percent off' : 'Amount off (₹)'} type="number" min="1" max={form.kind === 'percent' ? 100 : undefined} required {...text('amount')} />{form.kind === 'percent' && <Field label="Highest discount (₹)" type="number" min="1" required {...text('max')} />}<Field label="Lowest fare (₹)" type="number" min="0" {...text('min')} /><Field label="Uses per passenger" type="number" min="1" required {...text('limit')} /><Field label="Last day" type="date" required {...text('ends')} /></div>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={form.first} onChange={(e) => setForm({ ...form, first: e.target.checked })} />Only for a first ride</label>
      {failed && <Problem>{failed}</Problem>}<Button type="submit" kind="main" busy={busy}>Create code</Button></form></Dialog>}
  </Card></Page>;
}
