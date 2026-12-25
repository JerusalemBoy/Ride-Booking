import Link from 'next/link';
import { cx, Section, Top, WRAP } from '@/components/parts';
import { Vehicle } from '@/components/vehicles';
import { services } from '@/content/services';
import { meta } from '@/lib/seo';

export const metadata = meta('/services', 'Our services', 'Bike taxis, auto-rickshaws, everyday, premium, electric and intercity cars, and parcel delivery, all in one app.');
const FIELD = { marigold: 'bg-marigold text-coal', auto: 'bg-[#12593a] text-white on-dark', river: 'bg-river text-white on-dark', clay: 'bg-[#9c4708] text-white on-dark', plain: '' };

export default function Services() {
  return (
    <>
      <Top tone="plain" title="Our services" path="/services" lead="One app for people and parcels. Every service shows its full fare before you book." />
      {services.map((s) => <section key={s.slug} className={FIELD[s.tone]}><div className={cx(WRAP, 'grid items-end gap-x-12 md:grid-cols-2')}>
        <div className="py-10 sm:py-14"><h2 className="text-3xl font-bold sm:text-4xl">{s.title}</h2><p className="mt-3 max-w-lg text-lg">{s.lead}</p><p className="mt-5"><Link href={`/services/${s.slug}`} className="text-lg font-semibold underline underline-offset-4">More about {s.slug === 'car-booking' ? 'cars' : s.title.toLowerCase()}{['bike-taxi', 'auto-rickshaw'].includes(s.slug) && 's'}</Link></p></div>
        <Vehicle kind={s.kind} onMarigold={s.tone === 'marigold'} className="w-full max-w-sm justify-self-center" />
      </div></section>)}
      <Section title="Book now or plan ahead" lead={<p>Every ride can start at once, or be scheduled from 30 minutes to 7 days ahead. You can add up to three stops on the way.</p>} />
    </>
  );
}
