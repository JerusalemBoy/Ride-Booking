import Link from 'next/link';
import { company } from '@/lib/company';
import { FOOTER, POLICIES } from '@/lib/pages';
import { SITE_LIVE } from '@/lib/site';
import { Logo, WRAP } from './parts';

export const Footer = () => (
  <footer className="on-dark bg-river-deep text-white">
    <div className={`${WRAP} grid grid-cols-2 gap-x-6 gap-y-10 py-12 lg:grid-cols-[1.5fr_repeat(4,1fr)]`}>
      <div className="max-lg:col-span-2"><p className="flex items-center gap-2.5 text-2xl font-bold"><Logo />Navuka</p>
        <p className="mt-3 max-w-xs text-white/85">Bikes, autos, cars and parcels, starting in Bengaluru.</p>
        {!SITE_LIVE && <p className="mt-3 max-w-xs text-white/85">Navuka holds no transport licence yet and does not carry passengers.</p>}</div>
      {FOOTER.map((g) => <nav key={g.title} aria-label={g.title}><h2 className="font-semibold">{g.title}</h2><ul className="mt-2">{g.links.map((l) => <li key={l.path}><Link href={l.path} className="inline-block py-1.5 text-white/85 underline-offset-4 hover:text-white hover:underline">{l.label}</Link></li>)}</ul></nav>)}
    </div>
    <div className="border-t border-white/20"><div className={`${WRAP} flex flex-wrap justify-between gap-x-8 gap-y-3 py-6 text-white/85`}>
      <p>© 2026 {company.legalName ?? company.name}{company.address ? `, ${company.address}` : ''}</p>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">{POLICIES.map((l) => <li key={l.path}><Link href={l.path} className="underline-offset-4 hover:text-white hover:underline">{l.label}</Link></li>)}</ul>
    </div></div>
  </footer>
);
