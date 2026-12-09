import Image from 'next/image';
import Link from 'next/link';
import type { Entry } from '@/lib/content';
import { Arrow, Button, Eyebrow } from './ui';

export function ServiceFinder() {
  return (
    <section className="service-finder" aria-labelledby="finder-title">
      <div className="wrap finder-inner">
        <div>
          <Eyebrow>Uw gevelvraag is het vertrekpunt</Eyebrow>
          <h2 id="finder-title">Wat wilt u aanpakken?</h2>
          <p>Kies wat bij uw gebouw past. De juiste techniek hoeft u nog niet te kennen.</p>
        </div>
        <div>
          <div className="question-links">
            <Link href="/diensten/reiniging-behandeling">
              Mijn gevel opfrissen <Arrow />
            </Link>
            <Link href="/diensten/renovatie-restauratie">
              Voegen of geveldelen herstellen <Arrow />
            </Link>
            <Link href="/diensten/afwerking-isolatie">
              Een nieuwe afwerking of isolatie <Arrow />
            </Link>
            <Link href="/diensten/reiniging-onderhoud">
              Dak, oprit of bedrijf onderhouden <Arrow />
            </Link>
          </div>
          <form action="/diensten" method="get" className="service-quick-search">
            <label htmlFor="find-service">Liever zoeken op een werkzaamheid?</label>
            <div>
              <input
                id="find-service"
                name="q"
                placeholder="Bijvoorbeeld kalei of betonherstel"
                maxLength={120}
              />
              <button type="submit">
                Zoeken <Arrow />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

export function ServicePreviews({
  entries,
  compact = false,
}: {
  entries: Entry[];
  compact?: boolean;
}) {
  return (
    <div className={`result-previews${compact ? ' result-previews--compact' : ''}`}>
      {entries.map((entry) => (
        <Link className="result-preview" href={'/diensten/' + entry.slug} key={entry.slug}>
          {entry.image && (
            <div className="result-preview-image">
              <Image
                src={entry.image}
                alt={entry.imageAlt || entry.title}
                fill
                sizes="(max-width: 700px) 82vw, 30vw"
              />
            </div>
          )}
          <div className="result-preview-heading">
            <h3>{entry.title}</h3>
            <Arrow diagonal />
          </div>
          <p>{entry.highlights?.slice(0, 2).join(' · ') || entry.intro}</p>
          <span className="text-link">
            Ontdek de mogelijkheden <Arrow />
          </span>
        </Link>
      ))}
    </div>
  );
}

export function ContactMoment({
  service,
  title,
  text,
  label,
  extended = false,
}: {
  service?: string;
  title?: string;
  text?: string;
  label?: string;
  extended?: boolean;
}) {
  const query = service ? '?dienst=' + encodeURIComponent(service) : '';
  return (
    <section className="contact-moment" aria-label="Uw gevelvraag bespreken">
      <div>
        <Eyebrow>Een volgende stap voor uw gevel</Eyebrow>
        <h2>{title || 'Benieuwd naar de mogelijkheden voor uw gebouw?'}</h2>
        <p>
          {text ||
            'Vertel wat u wilt vernieuwen en waar het gebouw ligt. Met een korte beschrijving en enkele foto’s kunnen we uw vraag beter begrijpen.'}
        </p>
      </div>
      <div className="contact-moment-actions">
        <Button
          href={
            service && !extended
              ? '#dienstaanvraag'
              : (extended ? '/offerte/uitgebreid' : '/offerte') + query
          }
        >
          {label || 'Leg uw plannen voor'}
        </Button>
        <Link href={'/offerte/uitgebreid' + query} className="text-link">
          Meer projectinformatie delen <Arrow />
        </Link>
      </div>
    </section>
  );
}

const ownImages = [
  {
    id: 'baksteen',
    image: '/images/diensten/uitslijpen-hervoegen/hero.webp',
    alt: 'Bakstenen woning uit de eigen GevelZorg renovatiecollectie',
    title: 'Het karakter van baksteen',
    text: 'Steenkleur, het voegbeeld en de aansluitingen bepalen samen de uitstraling van een woning.',
  },
  {
    id: 'lichte-woning',
    image: '/images/rubrieken/reiniging.webp',
    alt: 'Lichte bakstenen woning uit de eigen GevelZorg gevelreinigingscollectie',
    title: 'Een verzorgde lichte gevel',
    text: 'Rustige gevelvlakken en heldere details brengen de architectuur van een woning naar voren.',
  },
  {
    id: 'geveldetail',
    image: '/images/diensten/minerale-wassing/hero.webp',
    alt: 'Natuurstenen raamdetail uit de eigen GevelZorg renovatiecollectie',
    title: 'Oog voor het geveldetail',
    text: 'Bij een karaktervol gebouw verdienen metselwerk, natuursteen en de aansluiting rond ramen elk aandacht.',
  },
];
export function OwnProjectSelection({ full = false }: { full?: boolean }) {
  return (
    <section
      className={'own-selection' + (full ? ' own-selection--full' : '')}
      aria-label="Eigen GevelZorg beeldselectie"
    >
      {!full && (
        <div className="section-heading">
          <div>
            <Eyebrow>Uit onze eigen beeldcollectie</Eyebrow>
            <h2>Gevels en details van dichtbij.</h2>
          </div>
          <div>
            <p>Een blik op onze renovatiebeelden en gevelreinigingsbeelden.</p>
            <Link href="/projecten" className="text-link">
              Bekijk de beeldselectie <Arrow />
            </Link>
          </div>
        </div>
      )}
      <div className="own-project-grid">
        {ownImages.map((photo) => (
          <article id={photo.id} key={photo.id}>
            <Link href={'/projecten#' + photo.id}>
              <div className="own-project-image">
                <Image
                  src={photo.image}
                  alt={photo.alt}
                  fill
                  sizes="(max-width: 700px) 100vw, 32vw"
                />
              </div>
              <h3>{photo.title}</h3>
            </Link>
            <p>{photo.text}</p>
          </article>
        ))}
      </div>
      {full && (
        <p className="collection-note">
          Elke gevel heeft zijn eigen materialen, details en voorbereiding. Vertel ons welke
          uitstraling u wilt behouden of veranderen, zodat we de mogelijkheden voor uw gebouw kunnen
          bespreken.
        </p>
      )}
    </section>
  );
}
