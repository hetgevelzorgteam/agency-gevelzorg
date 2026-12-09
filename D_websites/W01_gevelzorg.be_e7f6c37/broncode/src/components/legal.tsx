import { Breadcrumbs, Eyebrow } from './ui';
import { site } from '@/lib/config';
function DraftLegal({ cookies = false }: { cookies?: boolean }) {
  const title = cookies ? 'Cookieverklaring' : 'Privacyverklaring';
  return (
    <>
      <Breadcrumbs items={[{ label: title }]} />
      <section className="page-hero wrap">
        <Eyebrow>Transparant over uw gegevens</Eyebrow>
        <h1>{title}</h1>
        <p className="lead">Concept voor controle vóór de ingebruikname van deze website.</p>
      </section>
      <article className="legal-body wrap">
        <div className="notice">
          <strong>Deze informatie is nog niet definitief.</strong>De verantwoordelijke,
          contactgegevens, verwerkers en bewaartermijnen moeten vóór echte aanvragen gecontroleerd
          en bevestigd worden. Formulierverzending staat standaard uit.
        </div>
        {cookies ? (
          <>
            <h2>Wat deze versie doet</h2>
            <p>
              Deze website laadt standaard geen trackers voor advertenties of analyses. De
              voorbereidende meetevents blijven lokaal in uw browser en versturen geen gegevens. Een
              cookievoorkeuren zijn onderaan de website bereikbaar. Zonder geconfigureerde Google
              accounts en uw toestemming wordt geen optionele meetcode geladen.
            </p>
            <h2>Functionele beveiliging</h2>
            <p>
              Bij actieve aanvragen wordt Cloudflare Turnstile alleen bij het formulier geladen voor
              misbruikpreventie. In de afgeschermde functietest gebruiken we officiële
              testinstellingen. Cloudflare verwerkt de technische gegevens die voor die beveiliging
              nodig zijn. De gekozen inrichting en privacyvoorwaarden moeten vóór activering
              beoordeeld worden. Beheer via GitHub kan uitsluitend voor aangemelde beheerders
              functionele sessiecookies gebruiken.
            </p>
            <h2>Als er later tracking bijkomt</h2>
            <p>
              Voor optionele tracking moet eerst een passende toestemmingsoplossing ingericht
              worden. Voeg daarna de concrete aanbieders, doelen, cookiebenamingen en
              bewaartermijnen toe. Tot die tijd worden geen ongevraagde trackers geladen.
            </p>
          </>
        ) : (
          <>
            <h2>Wie is verantwoordelijk?</h2>
            <dl className="legal-data">
              <dt>Handelsnaam</dt>
              <dd>GevelZorg</dd>
              <dt>Juridische naam</dt>
              <dd>{process.env.LEGAL_NAME || 'Nog te bevestigen vóór publicatie'}</dd>
              <dt>Ondernemingsnummer</dt>
              <dd>{process.env.LEGAL_ENTERPRISE_NUMBER || 'Nog te bevestigen vóór publicatie'}</dd>
              <dt>Bedrijfsadres</dt>
              <dd>{process.env.LEGAL_ADDRESS || 'Nog te bevestigen vóór publicatie'}</dd>
              <dt>Privacycontact</dt>
              <dd>{process.env.PRIVACY_CONTACT_EMAIL || 'Nog te bevestigen vóór publicatie'}</dd>
            </dl>
            <h2>Welke informatie vraagt het formulier?</h2>
            <p>
              De eenvoudige aanvraag vraagt naam, mailadres, een optioneel telefoonnummer, de
              gemeente of postcode, gewenste dienst en toelichting. De uitgebreide route voegt
              projectinformatie en een optioneel PDF document toe. Beide routes bieden optionele
              foto’s. Deel alleen gegevens die nodig zijn om het werk te beoordelen en vermijd
              herkenbare personen of persoonlijke documenten op foto’s.
            </p>
            <h2>Waarvoor worden de gegevens gebruikt?</h2>
            <p>
              De beoogde verwerking is het beantwoorden en voorbereiden van uw aanvraag, het
              beoordelen van het project en het opvolgen van een eventueel voorstel. Het formulier
              schrijft u niet in voor marketing. De toepasselijke rechtsgrond en de concrete
              verantwoordelijke moeten in de definitieve versie worden vastgelegd.
            </p>
            <h2>Opslag, foto’s en dienstverleners</h2>
            <p>
              Na activering worden aanvragen en opgeschoonde foto’s in afgeschermde opslag bewaard.
              PDF documenten blijven privé en worden afzonderlijk gecontroleerd, zonder automatische
              voorvertoning. Foto’s krijgen geen publieke URL. Email dient voor opvolging en een
              ontvangstbevestiging. De voorziene infrastructuur gebruikt Vercel voor hosting,
              private Amazon S3 opslag in een Europese regio, Upstash voor tijdelijke
              misbruikbeperking, Cloudflare Turnstile en de bestaande JouwWeb mailbox voor email.
              Accounts, regio’s, verwerkersafspraken en eventuele internationale doorgiften moeten
              eerst gecontroleerd worden.
            </p>
            <h2>Bewaartermijnen en toegang</h2>
            <p>
              De bewaartermijn voor aanvragen en foto’s is nog vast te leggen op basis van doel en
              toepasselijke verplichtingen. Alleen bevoegde personen mogen toegang krijgen. Vóór
              activering zijn een verwijderprocedure, toegangsbeheer en opvolging van ontvangen
              aanvragen nodig. Tijdelijke misbruikcodes bevatten geen leesbaar internetadres en
              verlopen automatisch.
            </p>
            <h2>Uw verzoek over gegevens</h2>
            <p>
              De definitieve privacyverklaring moet uitleggen hoe u inzage, correctie, verwijdering
              of een ander toepasselijk recht kunt vragen, welke beperkingen kunnen gelden en hoe u
              een klacht bij de bevoegde toezichthouder kunt indienen. Het bevestigde privacycontact
              moet hiervoor vóór ingebruikname beschikbaar zijn.
            </p>
          </>
        )}
        <h2>Controle van dit concept</h2>
        <p>
          Deze tekst is een controleerbaar vertrekpunt voor de werkelijke inrichting. Laat de inhoud
          afstemmen op de bevestigde bedrijfsgegevens, gebruikte diensten en toepasselijke
          verplichtingen voordat de website echte aanvragen ontvangt.
        </p>
      </article>
    </>
  );
}

export function Legal({ cookies = false }: { cookies?: boolean }) {
  if (process.env.PRIVACY_APPROVED !== 'true') return <DraftLegal cookies={cookies} />;
  const title = cookies ? 'Cookieverklaring' : 'Privacyverklaring';
  const contact = process.env.PRIVACY_CONTACT_EMAIL || site.email;
  const retention = Number(process.env.ENQUIRY_RETENTION_DAYS) || 90;
  const botid = process.env.BOT_PROTECTION === 'botid-basic';
  return (
    <>
      <Breadcrumbs items={[{ label: title }]} />
      <section className="page-hero wrap">
        <Eyebrow>Transparant over uw gegevens</Eyebrow>
        <h1>{title}</h1>
        <p className="lead">
          Hoe we uw gegevens gebruiken wanneer u onze website bezoekt of een project voorlegt.
        </p>
      </section>
      <article className="legal-body wrap">
        {cookies ? (
          <>
            <h2>Functionele instellingen</h2>
            <p>
              Uw cookiekeuze wordt lokaal in uw browser bewaard onder gz:consent:v1, maximaal 180
              dagen. Dit is nodig om uw voorkeur te onthouden. U kunt de keuze opnieuw openen via
              Cookievoorkeuren onderaan de website.
            </p>
            <h2>Beveiliging van aanvragen</h2>
            <p>
              {botid ? 'Vercel BotID Basic' : 'Cloudflare Turnstile'} controleert technische
              browsersignalen om geautomatiseerd misbruik te beperken. Deze beveiliging dient voor
              het formulier en wordt niet gebruikt om u reclame te sturen. Een aanvraagsessie
              gebruikt een ondertekend, tijdelijk token. Tijdelijke misbruikcodes bevatten geen
              leesbaar IP adres.
            </p>
            <h2>Statistieken en advertenties</h2>
            <p>
              Optionele meetcode staat standaard uit. Als statistieken of advertentiemeting worden
              aangeboden, laden ze uitsluitend na uw afzonderlijke keuze. U kunt deze keuze steeds
              intrekken. Formulierteksten, contactgegevens en foto’s worden niet naar Google
              Analytics verstuurd. Zonder geconfigureerde accounts en toestemming laadt geen Google
              meetcode.
            </p>
            <h2>Websitebeheer</h2>
            <p>
              Alleen bij een geactiveerde beheerdersaanmelding gebruikt GitHub met Keystatic
              functionele sessiecookies voor het beheer. Die aanmelding is bestemd voor bevoegde
              beheerders en geeft bezoekers geen publicatierechten.
            </p>
          </>
        ) : (
          <>
            <h2>Verantwoordelijke</h2>
            <dl className="legal-data">
              <dt>Handelsnaam</dt>
              <dd>{site.tradingName}</dd>
              <dt>Juridische exploitant</dt>
              <dd>{process.env.LEGAL_NAME}</dd>
              <dt>Ondernemingsvorm volgens de KBO</dt>
              <dd>Natuurlijke persoon, eenmanszaak</dd>
              <dt>Ondernemingsnummer</dt>
              <dd>{process.env.LEGAL_ENTERPRISE_NUMBER}</dd>
              {process.env.LEGAL_ADDRESS &&
                process.env.LEGAL_ADDRESS_POLICY !== 'withheld-by-owner' && (
                  <>
                    <dt>Vestigingsadres</dt>
                    <dd>{process.env.LEGAL_ADDRESS}</dd>
                  </>
                )}
              <dt>Contact voor uw gegevens</dt>
              <dd>
                <a href={'mailto:' + contact}>{contact}</a>
              </dd>
              <dt>Telefoon</dt>
              <dd>
                <a href={site.phoneHref}>{site.phone}</a>
              </dd>
            </dl>
            <h2>Gegevens en doeleinden</h2>
            <p>
              Bij een aanvraag verwerken we uw naam, mailadres, eventuele telefoon, projectlocatie,
              gewenste werkzaamheden en toelichting. U kiest zelf of u foto’s of een PDF toevoegt.
              De uitgebreide route vraagt ook gebouwgegevens, omvang en planning. Vermijd overbodige
              persoonsgegevens, herkenbare personen en persoonlijke documenten.
            </p>
            <p>
              We gebruiken deze informatie om uw vraag te beoordelen, met u contact op te nemen en
              een eventueel voorstel voor te bereiden. Dit zijn stappen op uw verzoek vóór een
              mogelijke overeenkomst. Contact met vertegenwoordigers en de beveiliging van de
              website berusten op het gerechtvaardigde belang van zorgvuldige bedrijfsvoering en
              misbruikpreventie. Een aanvraag schrijft u niet in voor reclame en geeft geen
              automatische prijs of uitvoeringsbelofte.
            </p>
            <h2>Opslag en dienstverleners</h2>
            <p>
              Vercel verzorgt de hosting
              {process.env.ENQUIRY_STORAGE === 'blob' &&
                ' en de afzonderlijke private bestandsopslag in Parijs'}
              . Aanvragen zijn alleen voor bevoegde personen toegankelijk. Foto’s worden opnieuw
              gecodeerd zonder EXIF en GPS en kunnen naar onze zakelijke mailbox worden meegestuurd.
              PDF’s blijven privé en vereisen afzonderlijke beoordeling; ze krijgen geen openbare
              downloadlink of automatische voorvertoning.
            </p>
            <p>
              De bestaande JouwWeb mailbox verwerkt de opvolging en ontvangstbevestiging.{' '}
              {botid ? 'Vercel BotID Basic' : 'Cloudflare Turnstile'} verwerkt technische gegevens
              voor spambeveiliging. De website voert geen automatische AI analyse van uw project
              uit. Internationale verwerking door dienstverleners valt onder hun toepasselijke
              gegevensbeschermingsafspraken en doorgiftewaarborgen.
            </p>
            <h2>Bewaring</h2>
            <p>
              De websiteopslag van aanvragen en bijlagen heeft een maximum van {retention} dagen,
              gevolgd door de opruimronde van de opslagdienst. Correspondentie en gegevens voor een
              verdere opdracht worden afzonderlijk bewaard zolang nodig voor opvolging, uitvoering,
              toepasselijke verplichtingen of een geschil. Tijdelijke beveiligingsgegevens hebben
              een kortere, beperkte geldigheid.
            </p>
            <h2>Uw rechten en contact</h2>
            <p>
              Via <a href={'mailto:' + contact}>{contact}</a> kunt u inzage, verbetering,
              verwijdering, beperking of overdracht vragen, of bezwaar maken waar dat recht geldt.
              We kunnen informatie nodig hebben om uw identiteit veilig te controleren. Een klacht
              kunt u indienen bij de{' '}
              <a
                href="https://www.gegevensbeschermingsautoriteit.be/burger/acties/klacht-indienen"
                target="_blank"
                rel="noreferrer"
              >
                Gegevensbeschermingsautoriteit
              </a>
              .
            </p>
          </>
        )}
      </article>
    </>
  );
}
