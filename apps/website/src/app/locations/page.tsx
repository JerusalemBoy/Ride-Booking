import Link from 'next/link';
import { CityMap } from '@/components/city-map';
import { cx, NoData, Section, Top, WRAP } from '@/components/parts';
import { cities } from '@/lib/api';
import { meta } from '@/lib/seo';

export const metadata = meta('/locations', 'Service locations', 'Where Navuka picks up, with the area served and the vehicle types open in each city.');

export default async function Locations() {
  const open = await cities();
  return (
    <>
      <Top title="Service locations" path="/locations" lead="We begin with one city and add others only when local rules and drivers are in place." />
      {!open ? <Section><NoData /></Section> : open.map((c) => <section key={c.slug} className="py-12 sm:py-16"><div className={cx(WRAP, 'grid items-center gap-12 md:grid-cols-2')}>
        <div><h2 className="text-4xl font-bold"><Link href={`/locations/${c.slug}`} className="underline-offset-4 hover:underline">{c.name}</Link></h2><p className="mt-1 text-lg text-soft">{c.country}</p><p className="mt-5 font-semibold">Vehicle types open here</p><p className="mt-1">{c.categories.map((x) => x.name).join(', ')}.</p><p className="mt-5"><Link href={`/locations/${c.slug}`} className="link font-semibold">Area, places and prices in {c.name}</Link></p></div>
        <CityMap city={c} className="w-full" />
      </div></section>)}
      <Section className="bg-tint" title="Want Navuka in your city?" lead={<p>Tell us where. We cannot promise a date, but it helps us choose. <Link href="/contact" className="link">Send a message</Link>.</p>} />
    </>
  );
}
