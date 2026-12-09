'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Arrow } from './arrow';
import { Wordmark } from './wordmark';
import { serviceGroups, serviceNames } from '@/lib/service-catalog';
import { site } from '@/lib/config';
export { Wordmark } from './wordmark';
export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const dropdown = useRef<HTMLDetailsElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    if (dropdown.current) dropdown.current.open = false;
  };
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        if (dropdown.current) dropdown.current.open = false;
        if (navigation.current?.contains(document.activeElement)) {
          if (menuButton.current?.getClientRects().length) menuButton.current.focus();
          else dropdown.current?.querySelector('summary')?.focus();
        }
      }
    };
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !navigation.current?.contains(event.target) &&
        !menuButton.current?.contains(event.target)
      ) {
        setOpen(false);
        if (dropdown.current) dropdown.current.open = false;
      }
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);
  return (
    <>
      <div className="contact-strip">
        <div className="wrap">
          <span>Gevelwerken in Oost Vlaanderen en daarbuiten</span>
          <a href={site.phoneHref}>{site.phone}</a>
          <a href={'mailto:' + site.email}>{site.email}</a>
        </div>
      </div>
      <header className="header">
        <div className="wrap header-inner">
          <Link href="/" aria-label="GevelZorg, naar de homepage" onClick={close}>
            <Wordmark priority />
          </Link>
          <button
            className="menu-toggle"
            ref={menuButton}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="main-navigation"
          >
            {open ? 'Sluiten' : 'Menu'}
            <span aria-hidden="true">{open ? '×' : '☰'}</span>
          </button>
          <nav
            ref={navigation}
            id="main-navigation"
            className={`main-nav ${open ? 'is-open' : ''}`}
            aria-label="Hoofdnavigatie"
          >
            <details ref={dropdown} className="services-menu">
              <summary>
                Werkzaamheden
                <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true">
                  <path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </summary>
              <div className="mega-menu">
                <div className="mega-intro">
                  <span>Wat heeft uw gevel nodig?</span>
                  <Link href="/diensten" onClick={close}>
                    Alle werkzaamheden
                    <Arrow />
                  </Link>
                </div>
                <div className="mega-columns">
                  {serviceGroups.map((group) => (
                    <div key={group.slug}>
                      <Link href={`/diensten/${group.slug}`} className="mega-title" onClick={close}>
                        {group.short}
                      </Link>
                      {group.services.map((slug) => (
                        <Link key={slug} href={`/diensten/${slug}`} onClick={close}>
                          {serviceNames[slug]}
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </details>
            <Link href="/diensten" className="mobile-all-services" onClick={close}>
              Onze diensten
            </Link>
            {[
              ['/werkwijze', 'Onze aanpak'],
              ['/voor-wie', 'Voor wie'],
              ['/kennisbank', 'Inzichten'],
              ['/contact', 'Contact'],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                onClick={close}
              >
                {label}
              </Link>
            ))}
            <Link className="button nav-cta" href="/offerte" onClick={close}>
              Vraag uw offerte aan
              <Arrow />
            </Link>
          </nav>
        </div>
      </header>
      {!pathname.startsWith('/offerte') && (
        <nav className="mobile-enquiry" aria-label="Mobiel contact">
          <Link href="/offerte">
            Offerteaanvraag <Arrow />
          </Link>
          <a href={site.phoneHref}>Bel GevelZorg</a>
        </nav>
      )}
    </>
  );
}
