import Link from 'next/link';
import type { ReactNode } from 'react';
import { company } from '@/lib/company';
import { date } from '@/lib/format';
import { absolute, JsonLd } from '@/lib/seo';

export const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
export const WRAP = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
export const Logo = ({ className = 'size-9' }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden><rect width="64" height="64" rx="15" fill="#0b5563" /><circle cx="32" cy="20" r="8" fill="#ffb02e" /><path d="M11 32c5 3 12.5 4.5 21 4.5S48 35 53 32c-1.5 12-9.5 20-21 20S12.5 44 11 32Z" fill="#fff" /></svg>
);

const BUTTON = 'inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-center font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60';
export const buttonClass = {
  main: `${BUTTON} bg-brand text-on-brand hover:bg-brand/90`,
  sun: `${BUTTON} bg-marigold text-coal hover:bg-[#ffc25c]`,
  quiet: `${BUTTON} border border-current hover:bg-tint/60`,
  onDark: `${BUTTON} border border-white/60 text-white hover:bg-white/10`,
};
export const Go = ({ href, kind = 'main', children }: { href: string; kind?: keyof typeof buttonClass; children: ReactNode }) => <Link href={href} className={buttonClass[kind]}>{children}</Link>;

const TONES = { river: 'bg-river text-white on-dark', marigold: 'bg-marigold text-coal', auto: 'bg-[#12593a] text-white on-dark', clay: 'bg-[#9c4708] text-white on-dark', plain: 'bg-page text-ink' };
export type Tone = keyof typeof TONES;
/** The top of an inner page. The drawing stands on the lower edge of the colour. */
export function Top({ title, lead, tone = 'river', art, children, path, parent }: { title: string; lead: ReactNode; tone?: Tone; art?: ReactNode; children?: ReactNode; path: string; parent?: { path: string; label: string } }) {
  const crumbs = [{ path: '/', label: 'Home' }, ...(parent ? [parent] : []), { path, label: title }];
  return (
    <div className={TONES[tone]}>
      <JsonLd data={{ '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: absolute(c.path) })) }} />
      <div className={cx(WRAP, 'grid items-end gap-x-12', !!art && 'md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]')}>
        <div className={cx('py-10 sm:py-14', !!art && 'self-center max-md:pb-6')}>
          {parent && <p className="mb-3"><Link href={parent.path} className="underline underline-offset-4">{parent.label}</Link></p>}
          <h1 className="text-[clamp(2.125rem,5vw,3.25rem)] font-bold">{title}</h1>
          <div className="mt-4 max-w-xl text-lg">{lead}</div>
          {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
        </div>
        {art && <div className="flex items-end justify-center self-end">{art}</div>}
      </div>
    </div>
  );
}
export const Section = ({ title, lead, children, className, id }: { title?: string; lead?: ReactNode; children?: ReactNode; className?: string; id?: string }) => (
  <section id={id} className={cx('py-12 sm:py-16', className)}><div className={WRAP}>{title && <h2 className="max-w-3xl text-[clamp(1.625rem,3.4vw,2.25rem)] font-bold">{title}</h2>}{lead && <div className="mt-3 max-w-2xl text-soft">{lead}</div>}{(title || lead) && children ? <div className="mt-8">{children}</div> : children}</div></section>
);
/** A list of short facts in columns, set on rules rather than in boxes. */
export const Facts = ({ items, cols = 3 }: { items: { title: string; body: ReactNode }[]; cols?: 2 | 3 }) => (
  <dl className={cx('grid gap-x-10 gap-y-8 sm:grid-cols-2', cols === 3 && 'lg:grid-cols-3')}>{items.map((i) => <div key={i.title} className="border-t-2 border-current pt-4"><dt className="text-xl font-semibold leading-snug">{i.title}</dt><dd className="mt-2 opacity-90">{i.body}</dd></div>)}</dl>
);
/** Steps that really happen in order. */
export const Steps = ({ items }: { items: { title: string; body: ReactNode }[] }) => (
  <ol className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{items.map((s, i) => <li key={s.title}><span aria-hidden className="num flex size-11 items-center justify-center rounded-full bg-marigold text-lg font-bold text-coal">{i + 1}</span><h3 className="mt-4 text-xl font-semibold">{s.title}</h3><p className="mt-1.5 opacity-90">{s.body}</p></li>)}</ol>
);
export const Missing = ({ what }: { what: string }) => <span className="rounded bg-marigold px-1.5 py-0.5 text-coal">{what} not set yet</span>;
export const NoData = () => <p role="status" className="rounded-lg border border-line p-5">Prices and cities cannot be loaded right now. Reload the page in a minute.</p>;

/** Policy pages share a layout: a notice while unapproved, a contents list, and the text. */
export function Policy({ title, path, lead, sections }: { title: string; path: string; lead: string; sections: { id: string; title: string; body: ReactNode }[] }) {
  return (
    <>
      <Top title={title} path={path} lead={lead}><p className="opacity-90">Last changed on {date(company.policiesUpdatedOn)}</p></Top>
      {!company.policiesApprovedOn && <div className="bg-marigold text-coal"><p className={cx(WRAP, 'py-4 font-medium')}>This is a draft. No lawyer has reviewed it, and it is not in force. It must be completed and approved before Navuka opens.</p></div>}
      <div className={cx(WRAP, 'grid gap-x-14 gap-y-10 py-12 lg:grid-cols-[15rem_minmax(0,1fr)]')}>
        <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start"><h2 className="font-semibold">On this page</h2><ul className="mt-2">{sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="block py-1 text-soft hover:text-ink hover:underline">{s.title}</a></li>)}</ul></nav>
        <article className="prose">{sections.map((s) => <section key={s.id} aria-labelledby={s.id} className="[&>*+*]:mt-4 first:[&>h2]:mt-0"><h2 id={s.id}>{s.title}</h2>{s.body}</section>)}</article>
      </div>
    </>
  );
}
