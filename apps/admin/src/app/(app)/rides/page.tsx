'use client';
import { useState } from 'react';
import { RideTable } from '@/components/rides';
import { Card, Page, SearchBox, Select } from '@/components/ui';
import { STATUS } from '@/lib/format';

const FILTERS = ['requested', 'searching', 'driver_approaching', 'driver_arrived', 'in_progress', 'payment_pending', 'payment_completed', 'cancelled', 'disputed', 'refunded'];
export default function RidesPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const query = new URLSearchParams({ ...(q && { q }), ...(status && { status }) }).toString();
  return <Page title="Rides"><Card>
    <div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Ride code, passenger or driver" value={q} onChange={setQ} /><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={[['', 'Every status'], ...FILTERS.map((s) => [s, STATUS[s]!.label] as [string, string])]} /></div>
    <RideTable key={query} query={query} empty="No rides match. Try a different search." />
  </Card></Page>;
}
