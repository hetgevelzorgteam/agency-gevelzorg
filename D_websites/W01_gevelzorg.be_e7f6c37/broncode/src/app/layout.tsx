import type { Metadata } from 'next';
import { site } from '@/lib/config';
import localFont from 'next/font/local';
import './design.css';
const displayFont = localFont({
  src: '../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  variable: '--font-display',
  display: 'swap',
});
const bodyFont = localFont({
  src: '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  variable: '--font-body',
  display: 'swap',
});
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'GevelZorg | Gevelrenovatie en afwerking', template: '%s | GevelZorg' },
  description:
    'Van gevelreiniging en nauwkeurig herstel tot een nieuwe afwerking of gevelisolatie. Ontdek de mogelijkheden voor uw woning of gebouw.',
  robots: site.indexing
    ? { index: true, follow: true }
    : { index: false, follow: false, nocache: true },
  openGraph: { type: 'website', locale: 'nl_BE', siteName: 'GevelZorg' },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="nl-BE"
      data-scroll-behavior="smooth"
      className={`${displayFont.variable} ${bodyFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
