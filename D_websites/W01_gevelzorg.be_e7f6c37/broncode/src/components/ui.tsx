import Link from 'next/link';
import type { ReactNode } from 'react';
import { JsonLd } from './json-ld';
import { site } from '@/lib/config';

export function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d={diagonal ? 'M5 19 19 5M5 5h14v14' : 'M4 12h16m-6-6 6 6-6 6'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Button({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={`button${secondary ? ' button-secondary' : ''}`} href={href}>
      {children}
      <Arrow />
    </Link>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="eyebrow">
      <span />
      {children}
    </p>
  );
}
export function CTA() {
  return (
    <section className="cta">
      <div className="wrap cta-inner">
        <div>
          <Eyebrow>Uw plannen, helder in beeld</Eyebrow>
          <h2>
            Tijd om uw gevel
            <br />
            opnieuw te bekijken?
          </h2>
          <p>
            Vertel ons wat u wilt herstellen of veranderen. We bekijken de mogelijkheden en de
            informatie die nodig is voor uw offerte.
          </p>
        </div>
        <div className="cta-actions">
          <Button href="/offerte">Vraag uw offerte aan</Button>
          <Link href="/offerte/uitgebreid" className="text-link">
            Deel uw project in detail <Arrow />
          </Link>
        </div>
      </div>
    </section>
  );
}
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const linked = [{ label: 'Home', href: '/' }, ...items.filter((i) => i.href)];
  return (
    <>
      <nav className="breadcrumbs wrap" aria-label="Broodkruimelnavigatie">
        <ol>
          <li>
            <Link href="/">Home</Link>
          </li>
          {items.map((item, i) => (
            <li key={i}>
              {item.href ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span aria-current="page">{item.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            ...linked.map((i, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: i.label,
              item: new URL(i.href!, site.url).toString(),
            })),
            ...(items.length && !items[items.length - 1].href
              ? [
                  {
                    '@type': 'ListItem',
                    position: linked.length + 1,
                    name: items[items.length - 1].label,
                  },
                ]
              : []),
          ],
        }}
      />
    </>
  );
}
