'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@/lib/events';
import { measurementPath } from '@/lib/measurement';
import { serviceSlugs } from '@/lib/service-catalog';
type Consent = { analytics: boolean; advertising: boolean };
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}
const ga = process.env.NEXT_PUBLIC_GA4_ID || '';
const ads = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '';
const enabled = process.env.NEXT_PUBLIC_MEASUREMENT_ENABLED === 'true';
const hasAnalytics = enabled && /^G-[A-Z0-9]+$/.test(ga);
const label = process.env.NEXT_PUBLIC_ADS_LEAD_LABEL || '';
const hasAds = enabled && /^AW-\d+$/.test(ads) && /^[A-Za-z0-9_-]+$/.test(label);
const validLabel = (value: string) => (/^[A-Za-z0-9_-]+$/.test(value) ? value : '');
const callLabel = validLabel(process.env.NEXT_PUBLIC_ADS_CALL_LABEL || '');
const whatsappLabel = validLabel(process.env.NEXT_PUBLIC_ADS_WHATSAPP_LABEL || '');
const active = hasAnalytics || hasAds;
export function Measurement() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState<Consent>({ analytics: false, advertising: false });
  const loaded = useRef(false);
  const chosen = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem('gz:consent:v1');
        if (raw) {
          const saved = JSON.parse(raw);
          if (Date.now() - saved.at < 180 * 86400000) {
            chosen.current = true;
            setConsent({
              analytics: saved.analytics === true,
              advertising: saved.advertising === true,
            });
          }
        }
      } catch {
        /* Geen toestemming bij onleesbare voorkeur. */
      }
      if (active && !chosen.current) setOpen(true);
    }, 0);
    const show = () => setOpen(true);
    window.addEventListener('gevelzorg:privacy-settings', show);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('gevelzorg:privacy-settings', show);
    };
  }, []);
  useEffect(() => {
    const analytics = hasAnalytics && consent.analytics;
    const advertising = hasAds && consent.advertising;
    if (!analytics && !advertising) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag ||= function () {
      // Google's queue requires the original Arguments object.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    if (!loaded.current) {
      window.gtag('consent', 'default', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      window.gtag('js', new Date());
      const script = document.createElement('script');
      script.async = true;
      script.id = 'gz-google-tag';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + (analytics ? ga : ads);
      document.head.appendChild(script);
      loaded.current = true;
    }
    const settings = {
      page_location: location.origin + measurementPath(path),
      page_referrer: '',
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      allow_enhanced_conversions: false,
    };
    window.gtag('set', settings);
    window.gtag('consent', 'update', {
      analytics_storage: analytics ? 'granted' : 'denied',
      ad_storage: advertising ? 'granted' : 'denied',
      ad_user_data: advertising ? 'granted' : 'denied',
      ad_personalization: 'denied',
    });
    if (analytics) window.gtag('config', ga, settings);
    if (advertising) window.gtag('config', ads, settings);
  }, [consent, path]);
  useEffect(() => {
    if (hasAnalytics && consent.analytics)
      try {
        if (!sessionStorage.getItem('gz:landing'))
          sessionStorage.setItem('gz:landing', measurementPath(path));
      } catch {
        /* Optioneel. */
      }
    const slug = path.split('/')[2] || '';
    if (serviceSlugs.includes(slug)) queueMicrotask(() => track('service_view', 'simple', slug));
    if (hasAnalytics && consent.analytics)
      window.gtag?.('event', 'page_view', {
        send_to: ga,
        page_location: location.origin + measurementPath(path),
        page_path: measurementPath(path),
        page_referrer: '',
      });
  }, [path, consent]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const link = (event.target as Element)?.closest?.('a');
      const href = link?.getAttribute('href') || '';
      if (href.startsWith('tel:')) track('phone_click');
      if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) track('whatsapp_click');
      if (href.startsWith('mailto:')) track('email_click');
    };
    const receive = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (
        !active ||
        !data ||
        ![
          'service_view',
          'phone_click',
          'whatsapp_click',
          'email_click',
          'form_start',
          'generate_lead',
        ].includes(
          data.event,
        )
      )
        return;
      // Alleen de expliciete meetvelden. Geen contactgegevens, vrije tekst of volledige URL.
      if (hasAnalytics && consent.analytics)
        window.gtag?.('event', data.event, {
          send_to: ga,
          service: serviceSlugs.includes(data.service) ? data.service : 'nog-te-bepalen',
          page_path: measurementPath(data.page_path || '/'),
          landing_page: measurementPath(data.landing_page || '/'),
          form_mode: data.mode === 'extended' ? 'extended' : 'simple',
        });
      if (consent.advertising && hasAds) {
        // Primair: geslaagde aanvraag (eenmaal per referentie). Secundair: klik op bellen of WhatsApp.
        if (data.event === 'generate_lead')
          window.gtag?.('event', 'conversion', {
            send_to: ads + '/' + label,
            ...(data.reference ? { transaction_id: data.reference } : {}),
          });
        if (data.event === 'phone_click' && callLabel)
          window.gtag?.('event', 'conversion', { send_to: ads + '/' + callLabel });
        if (data.event === 'whatsapp_click' && whatsappLabel)
          window.gtag?.('event', 'conversion', { send_to: ads + '/' + whatsappLabel });
      }
    };
    document.addEventListener('click', click);
    window.addEventListener('gevelzorg:event', receive);
    return () => {
      document.removeEventListener('click', click);
      window.removeEventListener('gevelzorg:event', receive);
    };
  }, [consent]);
  function save(value: Consent) {
    chosen.current = true;
    setConsent(value);
    setOpen(false);
    try {
      localStorage.setItem('gz:consent:v1', JSON.stringify({ ...value, at: Date.now() }));
      if (!value.analytics) sessionStorage.removeItem('gz:landing');
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0].trim();
        if (
          (!value.analytics && /^_(ga|gid)/.test(name)) ||
          (!value.advertising && /^_gcl/.test(name))
        ) {
          document.cookie = name + '=;Max-Age=0;path=/';
          document.cookie = name + '=;Max-Age=0;path=/;domain=.' + location.hostname;
          if (location.hostname.endsWith('.gevelzorg.be'))
            document.cookie = name + '=;Max-Age=0;path=/;domain=gevelzorg.be';
        }
      }
    } catch {
      /* Weigeren blijft lokaal effectief. */
    }
    if (
      loaded.current &&
      ((consent.analytics && !value.analytics) || (consent.advertising && !value.advertising))
    ) {
      window.gtag?.('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      location.reload();
    }
  }
  if (!open) return null;
  return (
    <section
      className="consent-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
    >
      <h2 id="consent-title">Uw cookievoorkeuren</h2>
      <p>
        {active
          ? 'U kiest zelf of we bezoekstatistieken en advertentieresultaten mogen meten. Zonder toestemming laden we geen Google meetcode.'
          : 'Er zijn momenteel geen optionele meetcookies actief. Essentiële functies, zoals het beveiligde formulier, blijven beschikbaar.'}
      </p>
      <div className="consent-actions">
        <button onClick={() => save({ analytics: false, advertising: false })}>
          Alleen noodzakelijk
        </button>
        {active && (
          <>
            {hasAnalytics && (
              <button onClick={() => save({ analytics: true, advertising: false })}>
                Alleen statistieken toestaan
              </button>
            )}
            {hasAds && (
              <button onClick={() => save({ analytics: hasAnalytics, advertising: true })}>
                {hasAnalytics ? 'Ook advertentiemeting toestaan' : 'Advertentiemeting toestaan'}
              </button>
            )}
          </>
        )}
        <button onClick={() => setOpen(false)}>Sluiten</button>
      </div>
    </section>
  );
}
export function CookieSettings() {
  return (
    <button
      className="cookie-settings"
      onClick={() => window.dispatchEvent(new Event('gevelzorg:privacy-settings'))}
    >
      Cookievoorkeuren
    </button>
  );
}
