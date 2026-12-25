import type { MetadataRoute } from 'next';
import { posts } from '@/content/blog';
import { cities } from '@/lib/api';
import { ALL } from '@/lib/pages';
import { absolute } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const open = (await cities()) ?? [];
  return [...ALL.map((p) => ({ url: absolute(p) })), ...open.map((c) => ({ url: absolute(`/locations/${c.slug}`) })), ...posts.map((p) => ({ url: absolute(`/blog/${p.slug}`), lastModified: p.published }))];
}
