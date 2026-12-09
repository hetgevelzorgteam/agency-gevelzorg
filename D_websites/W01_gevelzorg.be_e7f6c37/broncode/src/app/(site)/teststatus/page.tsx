import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isEnquiryTest, enquiriesReady, mailConfigured } from '@/lib/config';
import { Breadcrumbs, Eyebrow } from '@/components/ui';
export const metadata: Metadata = {
  title: 'Status van de functietest',
  description: 'Actuele configuratie en resterende tests van de afgeschermde GevelZorg preview.',
  alternates: { canonical: '/teststatus' },
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default function TestStatus() {
  if (!isEnquiryTest()) notFound();
  return (
    <>
      <Breadcrumbs items={[{ label: 'Functietest' }]} />
      <section className="wrap page-hero">
        <Eyebrow>Afgeschermde testomgeving</Eyebrow>
        <h1>Wat kunt u nu testen?</h1>
        <p className="lead">
          Deze omgeving gebruikt uitsluitend verzonnen projecten en het goedgekeurde testadres. Een
          opgeslagen aanvraag en een bezorgde e mail zijn afzonderlijke resultaten.
        </p>
      </section>
      <section className="wrap legal-body">
        <dl className="legal-data">
          <dt>Testmodus</dt>
          <dd>{isEnquiryTest() ? 'Actief, uitsluitend Vercel Preview' : 'Niet actief'}</dd>
          <dt>Ontvangst en bijlagen</dt>
          <dd>
            {enquiriesReady()
              ? 'Ingeschakeld. Elke bevestiging volgt pas na private opslag.'
              : 'NOG NIET MOGELIJK: ontvangstconfiguratie ontbreekt.'}
          </dd>
          <dt>Echte mailbezorging</dt>
          <dd>
            {mailConfigured()
              ? 'Aanmelding geconfigureerd; controleer de uitkomst van de daadwerkelijke mailtest.'
              : 'NOG NIET MOGELIJK: JouwWeb mailboxwachtwoord moet nog veilig worden ingesteld.'}
          </dd>
          <dt>Google metingen</dt>
          <dd>
            Meetstructuur voorbereid. Geen Google accountgegevens geconfigureerd; testleads tellen
            niet als commerciële conversies.
          </dd>
          <dt>Bewaarperiode testgegevens</dt>
          <dd>
            Zeven dagen TTL, automatische verwijdering op de eerstvolgende dagelijkse opruimronde.
            Mislukte uploads worden meteen zo goed mogelijk opgeruimd.
          </dd>
          <dt>Productiegebruik</dt>
          <dd>Niet vrijgegeven. De live website blijft op de bestaande hosting.</dd>
        </dl>
        <h2>Zelf een aanvraag testen</h2>
        <p>
          Open een dienst, vul het korte formulier in met een verzonnen project en
          info@gevelzorg.be. Controleer de vooraf gekozen dienst, voeg eventueel een geschikte
          testfoto toe en verstuur. De melding maakt onderscheid tussen private opslag en
          mailacceptatie. Gebruik voor een grotere opdracht de uitgebreide route.
        </p>
        <h2>Wat is nog nodig?</h2>
        <p>
          SMTP acceptatie en werkelijke aankomst in de mailbox worden afzonderlijk gecontroleerd met
          genummerde testaanvragen. Productie CAPTCHA, definitieve privacygegevens, Google
          accounttoegang en veilige publicatie vanuit het CMS blijven afzonderlijke
          lanceringsvoorwaarden.
        </p>
      </section>
    </>
  );
}
