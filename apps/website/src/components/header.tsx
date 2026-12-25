'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { MAIN } from '@/lib/pages';
import { Logo, WRAP } from './parts';

export function Header() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const here = (p: string) => (path === p || path.startsWith(`${p}/`) ? 'page' as const : undefined);
  const close = () => { if (menu.current) menu.current.open = false; };
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page">
      <div className={`${WRAP} flex h-[4.25rem] items-center justify-between gap-6`}>
        <Link href="/" onClick={close} className="flex items-center gap-2.5 text-2xl font-bold tracking-tight"><Logo />Navuka</Link>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {MAIN.map((l) => <Link key={l.path} href={l.path} aria-current={here(l.path)} className="py-2 underline-offset-8 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:decoration-marigold aria-[current=page]:decoration-[3px]">{l.label}</Link>)}
          <Link href="/download" className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-semibold text-on-brand hover:bg-brand/90">Get the app</Link>
        </nav>
        <details ref={menu} className="group lg:hidden" onKeyDown={(e) => { if (e.key === 'Escape') { close(); menu.current?.querySelector('summary')?.focus(); } }}>
          <summary className="flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold"><span className="group-open:hidden">Menu</span><span className="hidden group-open:inline">Close</span></summary>
          <nav aria-label="Main" className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-b border-line bg-page px-5 pb-6 pt-2 shadow-lg sm:px-8">
            {[...MAIN, { path: '/contact', label: 'Contact us' }, { path: '/download', label: 'Get the app' }].map((l) => <Link key={l.path} href={l.path} onClick={close} aria-current={here(l.path)} className="block border-b border-line py-3.5 text-xl last:border-0 aria-[current=page]:font-semibold aria-[current=page]:text-brand">{l.label}</Link>)}
          </nav>
        </details>
      </div>
    </header>
  );
}
