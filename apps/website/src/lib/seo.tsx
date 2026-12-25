import type { Metadata } from 'next';
import { company } from './company';
import { SITE_URL } from './site';

const IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'Navuka: bikes, autos, cars and parcels, with a road and city drawn behind them' };
export const meta = (path: string, title: string, description: string, more: Metadata = {}): Metadata => ({
  title: path === '/' ? { absolute: title } : title, description, alternates: { canonical: path },
  openGraph: { type: 'website', siteName: company.name, locale: 'en_IN', url: path, title, description, images: [IMAGE] },
  twitter: { card: 'summary_large_image', title, description, images: [IMAGE.url] }, ...more,
});
export const absolute = (path: string) => `${SITE_URL}${path === '/' ? '' : path}`;
/** Structured data. "<" is escaped so that no text can close the script element. */
export const JsonLd = ({ data }: { data: Record<string, unknown> }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') }} />;
export const organisation = { '@type': 'Organization', '@id': `${SITE_URL}/#company`, name: company.name, url: SITE_URL, logo: `${SITE_URL}/icon-512.png`, ...(company.legalName ? { legalName: company.legalName } : {}), ...(company.address ? { address: company.address } : {}), ...(company.supportEmail ? { email: company.supportEmail } : {}) };
