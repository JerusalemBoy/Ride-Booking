import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CityMap } from '@/components/city-map';
import { cx, Go, NoData, Section, Top, WRAP } from '@/components/parts';
import { PriceTable } from '@/components/prices';
import { cities } from '@/lib/api';
import { peakTime } from '@/lib/format';
import { meta } from '@/lib/seo';

type Props = { params: Promise<{ city: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city: slug } = await params;
  const c = (await cities())?.find((x) => x.slug === slug);
  return c ? meta(`/locations/${slug}`, `Bike taxis, autos and cars in ${c.name}`, `The area Navuka serves in ${c.name}, the vehicle types open there, and what each one costs.`) : { title: 'Service location' };
}

export default async function CityPage({ params }: Props) {
  const { city: slug } = await params;
  const open = await cities();
  const c = open?.find((x) => x.slug === slug);
  if (open && !c) notFound();
  if (!c) return <Section><NoData /></Section>;
  const away = c.places.filter((p) => !p.in_area);
  return (
    <>
      <Top title={c.name} path={`/locations/${slug}`} parent={{ path: '/locations', label: 'Service locations' }} lead={`We pick up anywhere inside the area below, with ${c.categories.length} kinds of service.`}><Go href="/download" kind="sun">Get the app</Go></Top>
      <section className="py-12 sm:py-16"><div className={cx(WRAP, 'grid items-start gap-12 md:grid-cols-2')}>
        <CityMap city={c} className="w-full" />
        <div><h2 className="text-2xl font-bold">Places inside the area</h2><ul className="mt-3 gap-x-8 sm:columns-2">{c.places.filter((p) => p.in_area).map((p) => <li key={p.id} className="break-inside-avoid py-1">{p.name}</li>)}</ul>
          {away.length > 0 && <><h2 className="mt-8 text-2xl font-bold">Out of the city</h2><p className="mt-2">An intercity car takes you to places such as {new Intl.ListFormat('en', { type: 'disjunction' }).format(away.map((p) => p.name))}, up to 500 km away.</p></>}
          {c.peak_hours.length > 0 && <><h2 className="mt-8 text-2xl font-bold">Peak hours</h2><ul className="mt-2">{c.peak_hours.map((p) => <li key={p.label}>{p.label}: {peakTime(p)}</li>)}</ul></>}
          <p className="mt-6">For an emergency in {c.country}, call <a href={`tel:${c.emergency_number}`} className="link font-semibold">{c.emergency_number}</a>.</p></div>
      </div></section>
      <Section className="bg-tint" title={`Prices in ${c.name}`} lead={<p>Before tax. Sample prices for the demonstration. <Link href="/pricing" className="link">Check a fare</Link></p>}><PriceTable city={c} /></Section>
    </>
  );
}
