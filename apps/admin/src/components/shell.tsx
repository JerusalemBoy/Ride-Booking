'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useData } from '@/lib/api';
import { words } from '@/lib/format';
import { Logo } from './logo';
import { Button, cx, Problem, ToastHost } from './ui';

export interface Me { id: string; full_name: string; email: string; role: string; permissions: string[]; demo_mode: boolean }
const MeContext = createContext<Me | null>(null);
export const useCan = () => { const me = useContext(MeContext); return (p: string) => me?.permissions.includes(p) ?? false; };

const NAV: [string, [string, string, string][]][] = [
  ['Operations', [['/', 'Overview', 'analytics.read'], ['/live', 'Live map', 'rides.read'], ['/rides', 'Rides', 'rides.read'], ['/incidents', 'Safety incidents', 'incidents.manage'], ['/support', 'Support and disputes', 'support.manage']]],
  ['People', [['/drivers', 'Drivers', 'drivers.read'], ['/passengers', 'Passengers', 'users.read']]],
  ['Business', [['/pricing', 'Pricing and availability', 'pricing.read'], ['/promotions', 'Promotions', 'marketing.manage'], ['/payouts', 'Driver payouts', 'finance.read'], ['/audit', 'Audit log', 'audit.read']]],
];

export function Shell({ children }: { children: ReactNode }) {
  const { data: me, error, reload } = useData<Me>('/me');
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (error) return <main className="p-6"><Problem retry={reload}>{error}</Problem></main>;
  if (!me) return <main className="p-6"><div className="skeleton h-40" /></main>;

  const visible = NAV.map(([group, items]) => [group, items.filter(([, , p]) => me.permissions.includes(p))] as const).filter(([, items]) => items.length);
  const all = visible.flatMap(([, items]) => items);
  const here = NAV.flatMap(([, items]) => items).find(([href]) => (href === '/' ? path === '/' : path.startsWith(href)));
  const allowed = !here || me.permissions.includes(here[2]);
  const signOut = async () => { await fetch('/api/session', { method: 'DELETE' }); router.push('/login'); router.refresh(); };

  return <MeContext.Provider value={me}><ToastHost>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-2 focus:rounded-lg focus:bg-surface focus:p-3">Skip to content</a>
    <div className="lg:grid lg:grid-cols-[15.5rem_1fr]">
      <header className="flex items-center justify-between bg-surface px-4 py-3 lg:hidden"><span className="flex items-center gap-2 font-semibold"><Logo className="size-8" />Navuka</span><Button aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</Button></header>
      <aside id="nav" className={cx('bg-surface p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto', open ? 'block' : 'hidden')}>
        <p className="mb-5 hidden items-center gap-2.5 text-xl font-semibold lg:flex"><Logo />Navuka</p>
        <nav aria-label="Main" className="space-y-5">{visible.map(([group, items]) => <div key={group}><p className="mb-1 px-3 text-sm text-soft">{group}</p>
          {items.map(([href, label]) => { const on = here?.[0] === href; return <Link key={href} href={href} aria-current={on ? 'page' : undefined} onClick={() => setOpen(false)} className={cx('flex min-h-10 items-center rounded-lg px-3', on ? 'bg-brand font-medium text-on-brand' : 'hover:bg-raised')}>{label}</Link>; })}</div>)}</nav>
        <div className="mt-6 space-y-2 border-t border-line pt-4 lg:mt-auto"><p className="px-3 leading-tight"><span className="block font-medium">{me.full_name}</span><span className="text-sm text-soft">{words(me.role)}</span></p><Button className="w-full" onClick={signOut}>Sign out</Button></div>
      </aside>
      <main id="main" className="min-w-0">
        {me.demo_mode && <p className="bg-[#ffb02e] px-4 py-2 text-center font-medium text-[#10262b]">Demonstration. Rides, drivers, positions, payments and payouts here are simulated.</p>}
        <div className="mx-auto max-w-7xl p-4 sm:p-6">{allowed ? children : <div className="space-y-4 py-10 text-center"><h1 className="text-2xl font-semibold">Your role does not include this page</h1>{all[0] && <Link className="text-brand underline" href={all[0][0]}>Go to {all[0][1]}</Link>}</div>}</div>
      </main>
    </div>
  </ToastHost></MeContext.Provider>;
}
