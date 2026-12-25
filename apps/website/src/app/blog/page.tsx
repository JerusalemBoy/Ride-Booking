import Link from 'next/link';
import { Top, WRAP } from '@/components/parts';
import { Vehicle } from '@/components/vehicles';
import { posts } from '@/content/blog';
import { date } from '@/lib/format';
import { meta } from '@/lib/seo';

export const metadata = meta('/blog', 'Blog', 'How Navuka works, explained: fares, safety and the way we match rides with drivers.');

export default function Blog() {
  return (
    <>
      <Top title="Blog" path="/blog" lead="How Navuka works, explained by the people who build it." />
      <ul className={`${WRAP} divide-y divide-line py-6 sm:py-10`}>{posts.map((p) => <li key={p.slug} className="group relative grid items-center gap-x-12 gap-y-4 py-8 sm:grid-cols-[minmax(0,1fr)_13rem]"><div><h2 className="text-2xl font-bold sm:text-3xl"><Link href={`/blog/${p.slug}`} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">{p.title}</Link></h2><p className="mt-2 max-w-xl">{p.summary}</p><p className="mt-2 text-soft"><time dateTime={p.published}>{date(p.published)}</time></p></div><Vehicle kind={p.kind} className="hidden h-32 w-full sm:block" /></li>)}</ul>
    </>
  );
}
