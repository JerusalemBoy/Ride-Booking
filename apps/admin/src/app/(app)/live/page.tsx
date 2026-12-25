'use client';
import { useMemo } from 'react';
import { DotMap } from '@/components/map';
import { RideTable } from '@/components/rides';
import { Card, Page, Problem } from '@/components/ui';
import { useData } from '@/lib/api';

interface Live { drivers: { id: string; name: string; lat: number; lng: number; registration_no: string; ride_code: string | null }[]; areas: { name: string; boundary: GeoJSON.Polygon }[] }
export default function LivePage() {
  const { data, error, reload } = useData<Live>('/admin/live-map', 3000);
  const dots = useMemo(() => (data?.drivers ?? []).map((d) => ({ lat: d.lat, lng: d.lng, size: d.ride_code ? 9 : 6, color: d.ride_code ? '#d9730d' : '#007b9e', label: `${d.name}, ${d.registration_no ?? 'no vehicle'}${d.ride_code ? `, on ${d.ride_code}` : ', free'}` })), [data?.drivers]);
  const busy = data?.drivers.filter((d) => d.ride_code).length ?? 0;
  const areaKey = JSON.stringify(data?.areas ?? []);
  const areas = useMemo(() => JSON.parse(areaKey) as Live['areas'], [areaKey]);
  return <Page title="Live map">
    {error && <Problem retry={reload}>{error}</Problem>}
    <Card><p className="mb-3 flex flex-wrap gap-x-6 gap-y-1"><span className="flex items-center gap-2"><i className="size-3 rounded-full bg-done" />{(data?.drivers.length ?? 0) - busy} free</span><span className="flex items-center gap-2"><i className="size-4 rounded-full bg-lost" />{busy} on a ride</span></p><DotMap dots={dots} areas={areas} label="Map of online drivers" height="h-[60vh]" /></Card>
    <Card title="Live rides"><RideTable query="live=true" poll={3000} empty="No rides under way." /></Card>
  </Page>;
}
