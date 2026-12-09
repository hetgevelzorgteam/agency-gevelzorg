import Image from 'next/image';
import Link from 'next/link';
import { Arrow, Button, CTA, Eyebrow } from './ui';
import { ContactMoment, OwnProjectSelection, ServiceFinder, ServicePreviews } from './journey';
import { serviceGroups } from '@/lib/service-catalog';
import type { Entry } from '@/lib/content';
import home from '../../content/home.json';

export function Home({ articles, services }: { articles: Entry[]; services: Entry[] }) {
  const featured = [
    'uitslijpen-hervoegen',
    'kalei',
    'steenstrips-gevelisolatie',
    'gevelreiniging-impregnatie',
    'betoncoatings',
    'erker-renovatie-restauratie',
  ]
    .map((slug) => services.find((service) => service.slug === slug)!)
    .filter(Boolean);
  return (
    <div className="customer-journey">
      <section className="hero-scene wrap">
        <figure className="hero-photo">
          <div className="hero-image">
            <Image
              src="/images/sfeer/residentie-leuven.webp"
              alt="Lichte Belgische residentie met verzorgde gevelelementen en balkons in Leuven"
              fill
              sizes="(max-width: 700px) 100vw, 65vw"
              priority
            />
          </div>
        </figure>
        <div className="hero-copy">
          <Eyebrow>Gevelrenovatie, reiniging en afwerking</Eyebrow>
          <h1>
            {home.titleLine1}
            <br />
            <span>
              {home.titleLine2} {home.titleAccent}
            </span>
          </h1>
          <p>{home.intro}</p>
          <div className="hero-actions">
            <Button href="/offerte">Vraag uw offerte aan</Button>
            <Link className="text-link" href="#werkzaamheden">
              Ontdek onze werkzaamheden <Arrow />
            </Link>
          </div>
          <p className="hero-footnote">Voor woningen, residenties en professionele gebouwen.</p>
        </div>
      </section>
      <ServiceFinder />
      <section className="section wrap" id="werkzaamheden">
        <div className="section-heading">
          <div>
            <Eyebrow>Vier ingangen, één zorgvuldige aanpak</Eyebrow>
            <h2>{home.servicesTitle}</h2>
          </div>
          <div>
            <p>{home.servicesIntro}</p>
            <Link href="/diensten" className="text-link">
              Bekijk alle achttien werkzaamheden <Arrow />
            </Link>
          </div>
        </div>
        <div className="category-editorial">
          {serviceGroups.map((group, index) => (
            <Link
              className={'category-feature category-feature-' + (index + 1)}
              href={'/diensten/' + group.slug}
              key={group.slug}
            >
              <figure>
                <div className="category-image">
                  <Image
                    src={group.image}
                    alt={group.alt}
                    fill
                    sizes="(max-width: 700px) 100vw, 55vw"
                  />
                </div>
              </figure>
              <div className="category-text">
                <h3>{group.title}</h3>
                <Arrow diagonal />
                <p>{group.intro}</p>
                <span className="text-link">
                  Verken deze werkzaamheden <Arrow />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="preview-section">
        <div className="wrap">
          <div className="section-heading">
            <div>
              <Eyebrow>Een voorproefje van de mogelijkheden</Eyebrow>
              <h2>Welke gevel spreekt u aan?</h2>
            </div>
            <p>
              Ontdek het verschil tussen een verzorgd voegbeeld, minerale kalei, een nieuwe coating
              en steenstrips. Elke afwerking begint bij uw gebouw.
            </p>
          </div>
          <ServicePreviews entries={featured} />
          <ContactMoment
            title="Ook uw gevel opnieuw laten spreken?"
            text="Vertel wat u wilt behouden en wat u wilt veranderen. U hoeft vooraf nog geen techniek of product te kiezen."
            label="Bespreek uw gevelplannen"
          />
        </div>
      </section>
      <section className="inspiration wrap section">
        <figure>
          <div className="inspiration-image">
            <Image
              src="/images/diensten/kalei/hero.webp"
              alt="Matte gekaleide gevels in het begijnhof van Kortrijk"
              fill
              sizes="(max-width: 700px) 100vw, 55vw"
            />
          </div>
        </figure>
        <div>
          <Eyebrow>Van materiaal naar uitstraling</Eyebrow>
          <h2>{home.aboutTitle}</h2>
          <p>{home.aboutIntro}</p>
          <p>
            Baksteen zichtbaar houden, een zachtere minerale nuance kiezen of kleur en structuur
            toevoegen: het zijn verschillende keuzes, met elk hun eigen voorbereiding.
          </p>
          <div className="inspiration-links">
            <Link href="/diensten/kalei">
              Ontdek minerale kalei <Arrow />
            </Link>
            <Link href="/diensten/gevelcoatings">
              Vergelijk gevelcoatings <Arrow />
            </Link>
            <Link href="/kennisbank/kalei-of-gevelcoating">
              Lees het verschil tussen de afwerkingen <Arrow />
            </Link>
          </div>
        </div>
      </section>
      <section className="collection-section">
        <div className="wrap">
          <OwnProjectSelection />
        </div>
      </section>
      <section className="approach-section">
        <div className="wrap">
          <div className="section-heading">
            <div>
              <Eyebrow>Van uw eerste vraag tot de afwerking</Eyebrow>
              <h2>Een helder traject voor uw gevel.</h2>
            </div>
            <Link href="/werkwijze" className="text-link">
              Zo pakken we het aan <Arrow />
            </Link>
          </div>
          <ol className="project-steps">
            {[
              ['Uw vraag', 'U vertelt wat u wilt aanpakken en waar het gebouw ligt.'],
              [
                'De beoordeling',
                'Uw informatie en, indien nodig, een plaatsbezoek maken de vraag concreet.',
              ],
              [
                'Uw offerte',
                'U ontvangt een voorstel met afgesproken werkzaamheden en een duidelijke afbakening.',
              ],
              [
                'De uitvoering',
                'Voorbereiding, zorgvuldig gevelwerk en controle van de afgesproken afwerking.',
              ],
            ].map(([title, text], index) => (
              <li key={title}>
                <span>0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section wrap audiences">
        <div className="section-heading">
          <div>
            <Eyebrow>Voor uw gebouw en uw situatie</Eyebrow>
            <h2>Een woning vraagt iets anders dan een residentie.</h2>
          </div>
          <p>
            De aanpak sluit aan bij uw gevel, het gebruik van het pand en de mensen die er wonen of
            werken.
          </p>
        </div>
        <div className="audience-grid">
          {[
            [
              'particulieren',
              'Particuliere eigenaars',
              'Uw woning opfrissen, herstellen of een nieuwe uitstraling geven. Ontdek hoe u uw aanvraag kunt voorbereiden.',
            ],
            [
              'syndici',
              'Syndici en vastgoedbeheerders',
              'Een afgebakend voorstel voor de VME, met aandacht voor fasering, bereikbaarheid en bewoners.',
            ],
            [
              'bedrijven',
              'Bedrijven en opdrachtgevers',
              'Reiniging en renovatie afgestemd op de werkzones en de dagelijkse activiteiten op uw site.',
            ],
          ].map(([slug, title, text]) => (
            <Link href={'/' + slug} key={slug}>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="text-link">
                Ontdek de aanpak <Arrow />
              </span>
            </Link>
          ))}
        </div>
        <ContactMoment
          title="Een renovatie voor uw residentie gepland?"
          text="Deel de betrokken geveldelen, de beschikbare projectinformatie en de praktische situatie. Voor een grotere opdracht kunt u meteen de uitgebreide aanvraag gebruiken."
          label="Beschrijf uw residentie"
          extended
        />
      </section>
      <section className="section wrap insights">
        <div className="section-heading">
          <div>
            <Eyebrow>Goed kiezen begint bij begrijpen</Eyebrow>
            <h2>Antwoorden op echte gevelvragen.</h2>
          </div>
          <Link href="/kennisbank" className="text-link">
            Alle inzichten <Arrow />
          </Link>
        </div>
        <div className="insight-grid">
          {articles.map((article) => (
            <Link href={'/kennisbank/' + article.slug} key={article.slug}>
              <span className="insight-topic">{article.eyebrow}</span>
              <h3>{article.title}</h3>
              <p>{article.description}</p>
              <span className="text-link">
                Lees het artikel <Arrow />
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section className="region-teaser wrap">
        <div>
          <Eyebrow>Dicht bij uw gevelproject</Eyebrow>
          <h2>Gevelwerken met Oost Vlaanderen als eerste werkgebied.</h2>
          <p>
            Ook voor projecten in West Vlaanderen, Antwerpen, Vlaams Brabant, Brussel en Henegouwen
            bekijken we uw vraag. Voor passende opdrachten werken we in heel België.
          </p>
          <div className="region-links">
            {[
              ['oost-vlaanderen', 'Oost Vlaanderen'],
              ['west-vlaanderen', 'West Vlaanderen'],
              ['antwerpen', 'Antwerpen'],
              ['vlaams-brabant', 'Vlaams Brabant'],
              ['brussel', 'Brussel'],
              ['henegouwen', 'Henegouwen'],
            ].map(([slug, label]) => (
              <Link key={slug} href={'/regios/' + slug}>
                {label}
              </Link>
            ))}
          </div>
        </div>
        <Link href="/regios" className="text-link">
          Bekijk de werkgebieden <Arrow />
        </Link>
      </section>
      <CTA />
    </div>
  );
}
