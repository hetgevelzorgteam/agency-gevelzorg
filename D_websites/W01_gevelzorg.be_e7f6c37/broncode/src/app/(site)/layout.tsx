import Script from 'next/script';
import Link from 'next/link';
import { isEnquiryTest } from '@/lib/config';
import { Measurement } from '@/components/measurement';

const turnstile =
  process.env.NEXT_PUBLIC_BOT_PROTECTION === 'botid-basic'
    ? ''
    : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {isEnquiryTest() && (
        <div className="test-banner">
          Afgeschermde functietest. Alleen verzonnen projectgegevens en het goedgekeurde testadres
          gebruiken. <Link href="/teststatus">Bekijk wat daadwerkelijk getest is.</Link>
        </div>
      )}
      {turnstile && <div id="gz-cfg" data-turnstile={turnstile} hidden />}
      {children}
      <Measurement />
      <Script src="/site.js" strategy="afterInteractive" />
    </>
  );
}
