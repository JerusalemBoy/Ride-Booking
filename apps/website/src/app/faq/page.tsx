import Link from 'next/link';
import { cx, Top, WRAP } from '@/components/parts';
import { faq } from '@/content/faq';
import { JsonLd, meta } from '@/lib/seo';

export const metadata = meta('/faq', 'Questions and answers', 'Answers about booking, fares, payment, safety, driving and your account with Navuka.');

export default function Faq() {
  return (
    <>
      <JsonLd data={{ '@type': 'FAQPage', mainEntity: faq.flatMap((g) => g.items).map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })) }} />
      <Top title="Questions and answers" path="/faq" lead={<>Not here? <Link href="/contact" className="underline underline-offset-4">Write to us</Link>.</>} />
      <div className={cx(WRAP, 'space-y-14 py-12 sm:py-16')}>{faq.map((g) => <section key={g.title} className="grid gap-x-12 gap-y-4 lg:grid-cols-[14rem_minmax(0,1fr)]"><h2 className="text-2xl font-bold">{g.title}</h2>
        <div className="border-t border-line">{g.items.map((i) => <details key={i.q} className="group border-b border-line"><summary className="flex items-center justify-between gap-4 py-4 text-lg font-semibold"><h3 className="text-lg leading-snug">{i.q}</h3><svg viewBox="0 0 20 20" className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" /></svg></summary><p className="max-w-2xl pb-5">{i.a}</p></details>)}</div></section>)}</div>
    </>
  );
}
