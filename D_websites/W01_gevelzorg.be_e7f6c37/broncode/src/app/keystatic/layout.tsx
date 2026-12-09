import Link from 'next/link';
import { cmsEnabled } from '@/lib/cms';
import KeystaticApp from './keystatic';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Inhoudsbeheer | GevelZorg',
  robots: { index: false, follow: false },
};
export default function Layout() {
  return cmsEnabled() ? (
    <KeystaticApp />
  ) : (
    <main className="wrap error-page">
      <h1>Inhoudsbeheer</h1>
      <p>
        Online beheer is nog niet ingericht. De beveiligde GitHub-koppeling moet eerst
        geconfigureerd worden. De instellingen staan in de beheerhandleiding in de repository.
      </p>
      <Link className="button" href="/">
        Terug naar de website
      </Link>
    </main>
  );
}
