import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const anek = localFont({ src: '../fonts/AnekLatin.woff2', weight: '100 800', variable: '--font-anek' });
export const metadata: Metadata = { title: { default: 'Navuka Admin', template: '%s | Navuka Admin' } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={anek.variable}><body>{children}</body></html>;
}
