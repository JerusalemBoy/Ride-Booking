import type { MetadataRoute } from 'next';
import { SITE_LIVE, SITE_URL } from '@/lib/site';

/** A demonstration should not turn up in search results as if it were a real service. */
export default function robots(): MetadataRoute.Robots {
  return { rules: SITE_LIVE ? { userAgent: '*', allow: '/', disallow: '/api/' } : { userAgent: '*', disallow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` };
}
