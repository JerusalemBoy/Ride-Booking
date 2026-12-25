import Link from 'next/link';
import { FareFinder } from '@/components/fare-finder';
import { Facts, NoData, Section, Top } from '@/components/parts';
import { PriceTable } from '@/components/prices';
import { cities, defaultTrip, sampleFares } from '@/lib/api';
import { money, peakTime } from '@/lib/format';
import { meta } from '@/lib/seo';

export const metadata = meta('/pricing', 'Pricing', 'How a Navuka fare is worked out: base fare, distance, time, peak hours, waiting, cancellation and tax, with live fares for Bengaluru.');

export default async function Pricing() {
  const city = (await cities())?.[0];
  const trip = defaultTrip(city);
  const fares = await sampleFares(city);
  const c = city?.categories[0];
  const tax = city && [...new Set(city.categories.map((x) => x.tax_percent))];
  return (
    <>
      <Top title="Pricing" path="/pricing" lead="A fare is the base fare, plus distance, plus time, plus tax. You see each part before you book." />
      <Section title={`Check a fare in ${city?.name ?? 'your city'}`} lead={<p>Choose two places, then open a vehicle to see how its fare is made up.</p>} className="bg-tint">
        {city && trip ? <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><FareFinder places={city.places} initial={fares} trip={trip} detailed />
          <dl className="space-y-5">{[['Base fare', 'Covers the start of the trip and the first kilometres.'], ['Distance', 'A rate for each kilometre after those.'], ['Time', 'A small rate for each minute on the road.'], ['Minimum fare top-up', 'Appears on short trips, when the parts add up to less than the lowest fare.'], ['Tax and rounding', 'Tax is added last. We then round to the nearest whole rupee.']].map(([k, v]) => <div key={k}><dt className="text-lg font-semibold">{k}</dt><dd className="mt-0.5 text-soft">{v}</dd></div>)}</dl></div> : <NoData />}
      </Section>
      <Section title="Rates" lead={<p>Before tax. These are sample prices for the demonstration, not government fares.</p>}>{city ? <PriceTable city={city} /> : <NoData />}</Section>
      {city && c && <Section className="on-dark bg-river text-white" title="What else can change a fare">
        <Facts items={[
          { title: 'Peak hours', body: <>{city.peak_hours.length ? <>{city.peak_hours.map((p) => <span key={p.label} className="block">{p.label}: {peakTime(p)}, {p.multiplier} times the usual fare.</span>)}</> : 'There are no peak hours at the moment.'} The most we ever charge is {Math.max(...city.categories.map((x) => x.max_surge))} times.</> },
          { title: 'Waiting', body: `The first ${c.free_waiting_seconds / 60} minutes after the driver arrives are free. After that each minute adds the waiting rate in the table.` },
          { title: 'Cancelling', body: <>Free until {c.cancel_grace_seconds / 60} minutes after a driver accepts. After that it costs {c.cancel_percent}% of the fare, at most {money(c.cancel_max_minor, city.currency)}. The fee goes to the driver. <Link href="/cancellation-and-refunds" className="underline underline-offset-4">Read the full policy</Link></> },
          { title: 'Tax', body: `${tax!.length === 1 ? `${tax![0]}%` : tax!.map((t) => `${t}%`).join(' or ')} is added to the fare and shown on its own line.` },
          { title: 'A shorter trip', body: 'If the trip ends more than 500 metres early, you pay the lower fare for the distance you travelled.' },
          { title: 'Offers', body: 'A promo code lowers the fare before tax. The app shows the discount before you book.' },
        ]} />
      </Section>}
    </>
  );
}
