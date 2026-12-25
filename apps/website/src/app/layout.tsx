import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { SITE_LIVE, SITE_URL } from '@/lib/site';
import './globals.css';

const anek = localFont({ src: '../fonts/AnekLatin.woff2', weight: '100 800', variable: '--font-anek', display: 'swap' });
export const metadata: Metadata = { metadataBase: new URL(SITE_URL), title: { default: 'Navuka', template: '%s | Navuka' }, applicationName: 'Navuka', robots: SITE_LIVE ? undefined : { index: false, follow: false }, formatDetection: { telephone: false } };
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#07191d' }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={anek.variable} data-scroll-behavior="smooth"><body>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-marigold focus:px-4 focus:py-3 focus:text-coal">Skip to the content</a>
      {!SITE_LIVE && <aside aria-label="Notice" className="bg-marigold px-5 py-2 text-center font-medium leading-snug text-coal">Demonstration. Navuka is not open for rides, and the prices are samples.</aside>}
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      <Footer />
    </body></html>
  );
}
