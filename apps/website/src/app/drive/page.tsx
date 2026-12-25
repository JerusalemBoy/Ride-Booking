import Link from 'next/link';
import { DriverForm } from '@/components/driver-form';
import { cx, Facts, NoData, Section, Steps, Top, WRAP } from '@/components/parts';
import { Vehicle } from '@/components/vehicles';
import { cities } from '@/lib/api';
import { meta } from '@/lib/seo';

export const metadata = meta('/drive', 'Become a driver', 'Drive with your own bike, auto or car in Bengaluru. See what each trip pays before you accept it. Start your registration online.');

export default async function Drive() {
  const city = (await cities())?.[0];
  const groups = new Map<number, string[]>();
  for (const c of city?.categories ?? []) groups.set(c.commission_percent, [...(groups.get(c.commission_percent) ?? []), c.name.toLowerCase()]);
  return (
    <>
      <Top title="Become a driver" path="/drive" tone="marigold" lead="Use your own bike, auto or car. Choose your hours, and see what each trip pays before you accept it." art={<Vehicle kind="auto" className="w-full max-w-sm" />}><a href="#register" className="inline-flex min-h-12 items-center rounded-lg bg-coal px-5 font-semibold text-white hover:bg-coal/90">Start your registration</a></Top>
      <Section title="What you earn">
        {city ? <><div className="flex flex-wrap gap-x-14 gap-y-6">{[...groups].sort((a, b) => a[0] - b[0]).map(([percent, names]) => <div key={percent}><p className="num text-6xl font-bold text-brand">{100 - percent}%</p><p className="mt-1 max-w-xs">of the fare before tax is yours on {new Intl.ListFormat('en').format(names)} trips. Navuka keeps {percent}%.</p></div>)}</div>
          <p className="mt-6 text-soft">Sample rates for the demonstration.</p></> : <NoData />}
        <div className="mt-10"><Facts items={[{ title: 'The offer shows your share', body: 'Each request shows what you earn, how far the pickup is and how long the trip is. Accept it or decline it.' }, { title: 'Late cancellations pay you', body: 'If a passenger cancels late, the cancellation fee goes to you.' }, { title: 'Every rupee is listed', body: 'See fares, commission, cash you collected and withdrawals, trip by trip, in the app.' }]} /></div>
      </Section>
      <Section className="bg-tint" title="From registration to your first trip"><Steps items={[{ title: 'Register', body: 'Give your number, your name and your vehicle in the form below.' }, { title: 'Add documents', body: 'Upload each one in the driver app, as a clear photo or PDF up to 5 MB.' }, { title: 'We review them', body: 'A person checks every document. If one needs changes, the app says why.' }, { title: 'Go online', body: 'Requests near you appear in the app. We use your location only while you are online.' }]} /></Section>
      <section id="register" className="py-12 sm:py-16"><div className={cx(WRAP, 'grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]')}>
        <div><h2 className="mb-6 text-[clamp(1.625rem,3.4vw,2.25rem)] font-bold">Start your registration</h2><DriverForm /></div>
        <div className="lg:pt-2"><h2 className="text-xl font-semibold">Documents you will need</h2>{city ? <ul className="mt-3 divide-y divide-line border-y border-line">{city.driver_documents.map((d) => <li key={d.name} className="py-2.5">{d.name}{d.requires_expiry && <span className="block text-[.9375rem] text-soft">Must be valid on the day you drive</span>}</li>)}</ul> : <div className="mt-3"><NoData /></div>}<p className="mt-4 text-soft">You need a commercial permit for the vehicle type you choose. Read the <Link href="/driver-terms" className="link">driver terms</Link> before you register.</p></div>
      </div></section>
    </>
  );
}
