'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useCan } from '@/components/shell';
import { Bars, RidesPerDay, type Day } from '@/components/charts';
import { DotMap } from '@/components/map';
import { Card, Page, Problem, Select } from '@/components/ui';
import { useData } from '@/lib/api';
import { count, money } from '@/lib/format';

interface Overview {
  totals: Record<string, number>;
  money: { currency: string; transaction_minor: number; platform_revenue_minor: number; payouts_minor: number }[] | null;
  daily: Day[]; categories: { name: string; rides: number }[]; demand: { lat: number; lng: number; rides: number }[];
}
const Figure = ({ label, value }: { label: string; value: string }) => <div><dt className="text-sm text-soft">{label}</dt><dd className="num text-2xl font-semibold">{value}</dd></div>;

export default function OverviewPage() {
  const [days, setDays] = useState('30');
  const { data, error, reload } = useData<Overview>(`/admin/overview?days=${days}`, 15_000);
  const can = useCan();
  const dots = useMemo(() => {
    const most = Math.max(1, ...(data?.demand ?? []).map((d) => d.rides));
    return (data?.demand ?? []).map((d) => ({ lat: d.lat, lng: d.lng, size: 6 + 20 * Math.sqrt(d.rides / most), color: '#007b9e', opacity: 0.65, label: `${d.rides} pickups` }));
  }, [data?.demand]);
  if (error && !data) return <Problem retry={reload}>{error}</Problem>;
  const t = data?.totals;
  const waiting = t ? ([[t.incidents_open, 'open safety incident', '/incidents', 'incidents.manage'], [t.approvals_pending, 'driver waiting for approval', '/drivers?status=pending', 'drivers.read'], [t.tickets_open, 'support request open', '/support', 'support.manage']] as const).filter(([n, , , p]) => n && can(p)) : [];
  return <Page title="Overview" actions={<Select label="Period" value={days} onChange={(e) => setDays(e.target.value)} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />}>
    {!data || !t ? <div className="space-y-5"><div className="skeleton h-24" /><div className="skeleton h-72" /></div> : <>
      {waiting.length > 0 && <Card title="Needs attention"><ul className="flex flex-wrap gap-x-8 gap-y-2">{waiting.map(([n, text, href]) => <li key={href}><Link href={href} className="text-brand underline underline-offset-4"><strong className="num">{n}</strong> {n === 1 ? text : text.replace(/^(open safety incident|driver|support request)/, '$1s')}</Link></li>)}</ul></Card>}
      <Card title="Now"><dl className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Figure label="Live rides" value={count(t.rides_active)} /><Figure label="Drivers online" value={count(t.drivers_online)} /><Figure label="Drivers in all" value={count(t.drivers)} /><Figure label="Passengers" value={count(t.passengers)} /></dl></Card>
      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <Card title="Rides per day"><RidesPerDay days={data.daily} /></Card>
        <Card title="Rides by vehicle type"><Bars rows={data.categories} /></Card>
      </div>
      <Card title="Since launch"><dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Figure label="Bookings" value={count(t.bookings)} /><Figure label="Completed" value={count(t.rides_completed)} /><Figure label="Cancelled" value={count(t.rides_cancelled)} /><Figure label="Average driver rating" value={t.driver_rating ? `${t.driver_rating} of 5` : '–'} />
        {data.money?.map((m) => <div key={m.currency} className="contents"><Figure label="Passenger payments" value={money(m.transaction_minor, m.currency)} /><Figure label="Commission less discounts" value={money(m.platform_revenue_minor, m.currency)} /><Figure label="Paid out to drivers" value={money(m.payouts_minor, m.currency)} /></div>)}
      </dl></Card>
      <Card title="Where rides start" note="A larger circle means more pickups in that square kilometre."><DotMap dots={dots} label="Map of pickups" /></Card>
    </>}
  </Page>;
}
