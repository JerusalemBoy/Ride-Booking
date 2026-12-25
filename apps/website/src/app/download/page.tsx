import Image from 'next/image';
import Link from 'next/link';
import { buttonClass, cx, Section, Top, WRAP } from '@/components/parts';
import { meta } from '@/lib/seo';
import { SITE_LIVE, STORES } from '@/lib/site';
import online from './driver-online.webp';
import pickup from './driver-pickup.webp';
import request from './driver-request.webp';
import fares from './fares.webp';
import ride from './ride.webp';

export const metadata = meta('/download', 'Download the app', 'Get the Navuka passenger app and the Navuka Driver app for Android and iPhone.');

function Stores({ who }: { who: keyof typeof STORES }) {
  const s = STORES[who];
  const list = [['Google Play', s.android], ['the App Store', s.ios]] as const;
  return <div>{(s.android || s.ios) && <div className="mb-3 flex flex-wrap gap-3">{list.map(([name, url]) => url && <a key={name} href={url} className={buttonClass.sun}>Get it on {name}</a>)}</div>}{list.some(([, url]) => !url) && <p className="max-w-md">{!s.android && !s.ios ? 'Not in Google Play or the App Store yet. The download buttons will appear here.' : `Not on ${s.android ? 'the App Store' : 'Google Play'} yet.`}</p>}</div>;
}

export default function Download() {
  return (
    <>
      <Top title="Download the app" path="/download" lead="One app to ride and send parcels. A second one for drivers." art={<div className="flex w-full items-end justify-center gap-4 pt-2 sm:gap-6 md:pt-12"><Image src={fares} alt="The passenger app with a route on a map and a fare for each vehicle type" priority sizes="(min-width: 768px) 200px, 42vw" className="h-auto w-[42%] rounded-t-2xl" /><Image src={ride} alt="The passenger app during pickup, with the driver, the number plate and the trip code" priority sizes="(min-width: 768px) 220px, 48vw" className="h-auto w-[48%] rounded-t-2xl" /></div>}><Stores who="passenger" /></Top>
      <section className="bg-marigold text-coal"><div className={cx(WRAP, 'grid items-end gap-x-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,40rem)]')}><div className="py-12 sm:py-16"><h2 className="text-[clamp(1.625rem,3.4vw,2.25rem)] font-bold">Navuka Driver</h2><p className="mt-3 max-w-xl text-lg">Go online, see what each request pays, and follow your earnings. <Link href="/drive" className="underline underline-offset-4">Register first</Link>, then add your documents in this app.</p>
        {(STORES.driver.android || STORES.driver.ios) ? <div className="mt-6 flex flex-wrap gap-3">{STORES.driver.android && <a href={STORES.driver.android} className="inline-flex min-h-12 items-center rounded-lg bg-coal px-5 font-semibold text-white">Get it on Google Play</a>}{STORES.driver.ios && <a href={STORES.driver.ios} className="inline-flex min-h-12 items-center rounded-lg bg-coal px-5 font-semibold text-white">Get it on the App Store</a>}</div> : <p className="mt-4 font-medium">Not in Google Play or the App Store yet.</p>}
        </div><div className="flex min-w-0 items-end gap-3 sm:gap-5 lg:pt-14">{([[online, 'The driver app, online and waiting for a request'], [request, 'A request in the driver app, with what the driver earns'], [pickup, 'The way to the pickup point in the driver app']] as const).map(([src, alt]) => <Image key={alt} src={src} alt={alt} sizes="(min-width: 1024px) 200px, 31vw" className="h-auto w-1/3 min-w-0 flex-1 rounded-t-xl" />)}</div></div></section>
      <Section title="What you need"><ul className="max-w-2xl list-disc space-y-1.5 pl-5"><li>A phone with Android or iOS and an internet connection.</li><li>A mobile number or an email address, to receive a sign-in code.</li><li>Location is optional for passengers. Drivers need it while they are online.</li></ul></Section>
      {!SITE_LIVE && <Section className="bg-tint" title="Try the demonstration on your computer" lead={<><p>With the project on your computer, run <code className="rounded bg-page px-1.5 py-0.5">npm run demo</code> and <code className="rounded bg-page px-1.5 py-0.5">npm run apps</code>. The passenger app then opens at <a className="link" href="http://localhost:5001">localhost:5001</a> and the driver app at <a className="link" href="http://localhost:5002">localhost:5002</a>.</p><p className="mt-3">Drivers, payments and messages there are simulated.</p></>} />}
    </>
  );
}
