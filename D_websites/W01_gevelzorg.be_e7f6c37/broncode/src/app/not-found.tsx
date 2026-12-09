import Script from 'next/script';
import { designPage } from '@/design/pages';

export default function NotFound() {
  return (
    <>
      <div className="design-page" dangerouslySetInnerHTML={{ __html: designPage('/404')?.body || '' }} />
      <Script src="/site.js" strategy="afterInteractive" />
    </>
  );
}
