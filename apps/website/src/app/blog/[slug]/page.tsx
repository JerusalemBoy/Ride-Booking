import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section, Top, WRAP } from '@/components/parts';
import { Vehicle } from '@/components/vehicles';
import { posts } from '@/content/blog';
import { date } from '@/lib/format';
import { absolute, JsonLd, meta, organisation } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));
const find = async (p: Props['params']) => { const { slug } = await p; return posts.find((x) => x.slug === slug); };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await find(params);
  if (!p) return {};
  const m = meta(`/blog/${p.slug}`, p.title, p.summary);
  return { ...m, openGraph: { ...m.openGraph, type: 'article', publishedTime: p.published } };
}

export default async function PostPage({ params }: Props) {
  const p = await find(params);
  if (!p) notFound();
  return (
    <>
      <JsonLd data={{ '@type': 'BlogPosting', headline: p.title, description: p.summary, datePublished: p.published, dateModified: p.published, inLanguage: 'en-IN', image: absolute('/og.png'), mainEntityOfPage: absolute(`/blog/${p.slug}`), author: organisation, publisher: organisation }} />
      <Top title={p.title} path={`/blog/${p.slug}`} parent={{ path: '/blog', label: 'Blog' }} lead={<><p>{p.summary}</p><p className="mt-3 text-base opacity-90"><time dateTime={p.published}>{date(p.published)}</time>, Navuka team</p></>} art={<Vehicle kind={p.kind} className="w-full max-w-xs max-md:hidden" />} />
      <article className={`${WRAP} py-12 sm:py-16`}><div className="prose text-lg [&>h2:first-child]:mt-0">{p.body}</div></article>
      <Section className="bg-tint" title="Read next"><ul className="space-y-3">{posts.filter((x) => x !== p).map((x) => <li key={x.slug}><Link href={`/blog/${x.slug}`} className="link text-xl font-semibold">{x.title}</Link></li>)}</ul></Section>
    </>
  );
}
