'use client';
import { useCan } from '@/components/shell';
import { Button, Card, Page, Problem, Status, Table, useAction, useToast } from '@/components/ui';
import { request, useData } from '@/lib/api';
import { money, when } from '@/lib/format';

export default function PayoutsPage() {
  const { data, loading, error, reload } = useData<any[]>('/admin/payouts');
  const { busy, error: failed, run } = useAction();
  const can = useCan();
  const toast = useToast();
  const decide = (id: string, decision: string) => run(async () => { await request('POST', `/admin/payouts/${id}/decision`, { decision }); toast(decision === 'paid' ? 'Marked as paid.' : 'Rejected. The amount is back in the driver’s balance.'); await reload(); });
  return <Page title="Driver payouts"><Card>{failed && <Problem>{failed}</Problem>}<Table caption="Driver withdrawals" rows={data} loading={loading} error={error} retry={reload} empty="No withdrawals yet." columns={[
    { head: 'Driver', cell: (p) => p.driver_name }, { head: 'Amount', right: true, cell: (p) => money(p.amount_minor, p.currency) }, { head: 'Status', cell: (p) => (p.status === 'requested' ? <span className="font-medium text-warn">Waiting</span> : <span><Status value={p.status} />{p.is_simulated && <span className="text-soft"> (simulated)</span>}</span>) }, { head: 'Requested', cell: (p) => when(p.created_at) }, { head: 'Settled', cell: (p) => when(p.settled_at) },
    ...(can('payouts.manage') ? [{ head: 'Action', cell: (p: any) => p.status === 'requested' && <span className="flex gap-2"><Button kind="main" busy={busy} onClick={() => decide(p.id, 'paid')}>{p.is_simulated ? 'Simulate payout' : 'Pay'}</Button><Button busy={busy} onClick={() => decide(p.id, 'rejected')}>Reject</Button></span> }] : []),
  ]} /></Card></Page>;
}
