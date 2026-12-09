import Link from 'next/link';
import { Wordmark } from './wordmark';
import { site } from '@/lib/config';
import { CookieSettings } from './measurement';
export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div>
          <Link href="/" aria-label="GevelZorg, homepage">
            <Wordmark />
          </Link>
          <p>
            Zorgvuldig gevelwerk.
            <br />
            Van eerste beoordeling tot eindcontrole.
          </p>
          <p className="footer-fine">
            Handelsnaam: {site.tradingName}.
            <br />
            Belgisch vakmanschap voor particuliere
            <br />
            eigenaars, bedrijven en appartementsgebouwen.
          </p>
        </div>
        <div>
          <h2>Ontdek GevelZorg</h2>
          <Link href="/diensten">Onze diensten</Link>
          <Link href="/gevelrenovatie">Gevelrenovatie & herstel</Link>
          <Link href="/projecten">Projecten</Link>
          <Link href="/regios">Onze regio’s</Link>
        </div>
        <div>
          <h2>Goed om te weten</h2>
          <Link href="/over-ons">Over ons</Link>
          <Link href="/werkwijze">Onze werkwijze</Link>
          <Link href="/kennisbank">Kennisbank</Link>
          <Link href="/voor-wie">Voor wie we werken</Link>
        </div>
        <div>
          <h2>Uw project bespreken</h2>
          <Link href="/contact">Contact</Link>
          <Link href="/offerte">Eenvoudige aanvraag ↗</Link>
          <Link href="/offerte/uitgebreid">Uitgebreide aanvraag ↗</Link>
          {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
          {site.phone && <a href={`tel:${site.phone.replace(/[^+\d]/g, '')}`}>{site.phone}</a>}
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>
          © {new Date().getFullYear()} GevelZorg{site.preview && ' · Ontwerpvoorstel'}
        </span>
        <div>
          <Link href="/privacy">Privacy</Link>
          <Link href="/cookies">Cookies</Link>
          <CookieSettings />
          <Link href="/beeldverantwoording">Fotografie</Link>
          <span>Met aandacht voor uw gevel.</span>
        </div>
      </div>
    </footer>
  );
}
