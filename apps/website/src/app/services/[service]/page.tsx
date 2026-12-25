import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Facts, Go, NoData, Section, Top } from '@/components/parts';
import { PriceTable } from '@/components/prices';
import { Vehicle } from '@/components/vehicles';
import { services } from '@/content/services';
import { cities } from '@/lib/api';
import { absolute, JsonLd, meta, organisation } from '@/lib/seo';

type Props = { params: Promise<{ service: string }> };
const find = async (p: Props['params']) => { const { service } = await p; return services.find((s) => s.slug === service); };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await find(params);
  return s ? meta(`/services/${s.slug}`, `${s.title} in Bengaluru`, s.description) : {};
}

export default async function ServicePage({ params }: Props) {
  const s = await find(params);
  if (!s) notFound();
  const open = await cities();
  const offered = open?.filter((c) => c.categories.some((x) => s.codes.includes(x.code))) ?? [];
  const others = services.filter((x) => x !== s);
  return (
    <>
      <JsonLd data={{ '@type': 'Service', name: s.title, serviceType: s.title, description: s.description, url: absolute(`/services/${s.slug}`), provider: organisation, areaServed: offered.map((c) => ({ '@type': 'City', name: c.name })) }} />
      <Top title={s.title} path={`/services/${s.slug}`} parent={{ path: '/services', label: 'Services' }} tone={s.tone} lead={s.lead} art={<Vehicle kind={s.kind} onMarigold={s.tone === 'marigold'} className="w-full max-w-sm" />}>
        <Link href="/download" className={`inline-flex min-h-12 items-center rounded-lg px-5 font-semibold ${s.tone === 'marigold' ? 'bg-coal text-white hover:bg-coal/90' : 'bg-marigold text-coal hover:bg-[#ffc25c]'}`}>Get the app</Link><Go href="/pricing" kind={s.tone === 'marigold' ? 'quiet' : 'onDark'}>Check a fare</Go>
      </Top>
      <Section><Facts items={s.facts} /></Section>
      <Section className="bg-tint" title="What it costs" lead={<p>Prices are before tax. In the app you see the whole fare, tax included, before you book.</p>}>
        {!open ? <NoData /> : !offered.length ? <p className="rounded-lg border border-line bg-raised p-5">This service is not open in any city right now.</p> : offered.map((c) => <div key={c.slug} className="[&+div]:mt-10"><h3 className="mb-3 text-xl font-semibold">{c.name}</h3><PriceTable city={c} codes={s.codes} /></div>)}
        {s.permit && <p className="mt-6 max-w-2xl">{s.permit}</p>}
      </Section>
      <Section title="Before you go"><Facts items={s.know} /></Section>
      <Section className="on-dark bg-river text-white" title="Other ways to travel">
        <ul className="grid gap-x-10 gap-y-6 sm:grid-cols-3">{others.map((o) => <li key={o.slug}><Link href={`/services/${o.slug}`} className="group flex items-center gap-4 border-t-2 border-white/60 pt-4"><Vehicle kind={o.kind} className="h-16 w-24 shrink-0" /><span className="text-xl font-semibold underline-offset-4 group-hover:underline">{o.title}</span></Link></li>)}</ul>
      </Section>
    </>
  );
}
