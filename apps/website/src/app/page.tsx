import Link from 'next/link';
import { FareFinder } from '@/components/fare-finder';
import { cx, Facts, Go, NoData, Section, Steps, WRAP } from '@/components/parts';
import { CityScene } from '@/components/scene';
import { Vehicle } from '@/components/vehicles';
import { cities, defaultTrip, sampleFares } from '@/lib/api';
import { JsonLd, meta, organisation } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

export const metadata = meta('/', 'Navuka: bike taxis, autos, cars and parcels in Bengaluru', 'See the fare for a bike taxi, auto, car or parcel in Bengaluru before you book. The fare you agree to is the fare you pay, plus any extra waiting.');

const SERVICES = [
  { kind: 'bike', path: '/services/bike-taxi', name: 'Bike taxi', body: 'One seat, for short trips through traffic.', field: 'bg-marigold text-coal' },
  { kind: 'auto', path: '/services/auto-rickshaw', name: 'Auto-rickshaw', body: 'Three seats and a fare you know before you get in.', field: 'bg-[#12593a] text-white on-dark' },
  { kind: 'economy', path: '/services/car-booking', name: 'Car', body: 'Everyday, premium, electric and intercity cars.', field: 'bg-river text-white on-dark' },
  { kind: 'parcel', path: '/services/parcel-delivery', name: 'Parcel', body: 'A rider takes your package across the city.', field: 'bg-[#9c4708] text-white on-dark' },
];

export default async function Home() {
  const city = (await cities())?.[0];
  const trip = defaultTrip(city);
  const fares = await sampleFares(city);
  return (
    <>
      <JsonLd data={{ '@graph': [organisation, { '@type': 'WebSite', url: SITE_URL, name: 'Navuka', publisher: { '@id': organisation['@id'] } }] }} />
      <div className="on-dark bg-[var(--s-sky)] text-white">
        <div className={cx(WRAP, 'relative z-10 grid items-start gap-x-14 gap-y-8 pt-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]')}>
          <div className="lg:pt-6"><h1 className="text-[clamp(2.5rem,6.2vw,4.25rem)] font-bold leading-[1.02]">Know the fare before you ride</h1>
            <p className="mt-5 max-w-lg text-xl">Bikes, autos, cars and parcels in {city?.name ?? 'Bengaluru'}. You see every charge before you book, and the fare you agree to is the fare you pay, plus any extra waiting.</p>
            <div className="mt-7 flex flex-wrap gap-3"><Go href="/download" kind="sun">Get the app</Go><Go href="/drive" kind="onDark">Drive with us</Go></div></div>
          <div>{city && trip ? <FareFinder places={city.places} initial={fares} trip={trip} /> : <div className="rounded-2xl bg-raised p-5 text-ink"><NoData /></div>}</div>
        </div>
        <CityScene className="mt-2 h-[clamp(13rem,27vw,27rem)] lg:-mt-32" />
      </div>

      <Section title="Choose how you travel">
        <ul className="grid gap-4 sm:grid-cols-2">{SERVICES.map((s) => <li key={s.path} className={cx('group relative grid min-h-56 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] overflow-hidden rounded-2xl', s.field)}>
          <div className="p-6"><h3 className="text-2xl font-bold"><Link href={s.path} className="after:absolute after:inset-0 group-hover:underline underline-offset-4">{s.name}</Link></h3><p className="mt-2">{s.body}</p></div>
          <Vehicle kind={s.kind} onMarigold={s.kind === 'bike'} className="mb-3 mr-4 w-full max-w-60 self-end justify-self-end transition-transform duration-300 motion-safe:group-hover:translate-x-1.5" /></li>)}</ul>
      </Section>

      <Section title="From booking to arrival" className="bg-tint">
        <Steps items={[
          { title: 'Set your trip', body: 'Choose a pickup and a destination. Add up to three stops, or schedule the ride up to 7 days ahead.' },
          { title: 'Compare fares', body: 'Each vehicle type shows its full fare. Open it to see the base fare, distance, time and tax.' },
          { title: 'Check, then board', body: 'Match the number plate, get in, and give the driver your 4-digit code. The trip cannot start without it.' },
          { title: 'Pay your way', body: 'Cash, UPI, card or wallet. If an online payment fails, try again or pay in cash.' },
        ]} />
      </Section>

      <Section className="on-dark bg-river text-white" title="What the app does for your safety" lead={<p className="text-white/90">And what it does not do. In danger, call {city?.emergency_number ?? '112'} first.</p>}>
        <Facts items={[
          { title: 'Your trip needs your code', body: 'The driver can start only with the code on your screen, so the wrong car cannot take your trip.' },
          { title: 'Someone can follow along', body: 'Share a link that shows the driver, the plate and the position. It ends an hour after the trip.' },
          { title: 'SOS reaches our support team', body: 'It does not reach the police or an ambulance. The app says so, and offers a button to call them.' },
        ]} />
        <p className="mt-8"><Link href="/safety" className="font-semibold underline underline-offset-4">Read how each safety feature works</Link></p>
      </Section>

      <section className="bg-marigold text-coal"><div className={cx(WRAP, 'grid items-end gap-x-12 md:grid-cols-2')}>
        <div className="py-12 sm:py-16"><h2 className="text-[clamp(1.625rem,3.4vw,2.25rem)] font-bold">Drive with your own bike, auto or car</h2><p className="mt-3 max-w-lg text-lg">See what a trip pays before you accept it. Start your registration here, then add your documents in the driver app.</p><div className="mt-6"><Link href="/drive" className="inline-flex min-h-12 items-center rounded-lg bg-coal px-5 font-semibold text-white hover:bg-coal/90">Start your registration</Link></div></div>
        <Vehicle kind="auto" className="w-full max-w-md justify-self-center" />
      </div></section>
    </>
  );
}
