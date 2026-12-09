import Link from 'next/link';
import { Fragment } from 'react';
import { ContactMoment, ServicePreviews } from './journey';
import { Photograph, PhotoPending } from './photograph';
import { Arrow, Breadcrumbs, Button, CTA, Eyebrow } from './ui';
import { groupForService, serviceNames } from '@/lib/service-catalog';
import { listContent, type Entry } from '@/lib/content';
import { JsonLd } from './json-ld';
import { site } from '@/lib/config';
import { enquiriesReady, isEnquiryTest } from '@/lib/config';
import { EnquiryForm } from './enquiry-form';
export async function ContentPage({
  entry,
  parent,
}: {
  entry: Entry;
  parent?: { label: string; href: string };
}) {
  const category = parent?.href === '/diensten' ? groupForService(entry.slug) : undefined;
  const image = entry.image;
  const request = '/offerte' + (category ? '?dienst=' + entry.slug : '');
  const relatedEntries = category
    ? (await listContent('services'))
        .filter((item) => entry.related?.includes(item.slug))
        .slice(0, 3)
    : [];
  const siblings: readonly string[] = category?.services || [];
  const current = siblings.indexOf(entry.slug);
  const serviceOptions = category
    ? (await listContent('services')).map((item) => ({ value: item.slug, label: item.title }))
    : [];
  return (
    <>
      {category && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: entry.title,
            description: entry.description,
            url: `${site.url}/diensten/${entry.slug}`,
            serviceType: category.title,
            provider: { '@type': 'Organization', name: 'GevelZorg', url: site.url },
            areaServed: { '@type': 'Country', name: 'België' },
          }}
        />
      )}
      <Breadcrumbs
        items={[
          ...(parent ? [parent] : []),
          ...(category ? [{ label: category.short, href: '/diensten/' + category.slug }] : []),
          { label: entry.title },
        ]}
      />
      <section
        className={
          'page-hero wrap ' +
          (image || category
            ? `page-hero-visual service-hero service-hero--${entry.imageLayout || 'split'}`
            : '')
        }
      >
        <div className="service-intro">
          <div className="service-heading">
            <Eyebrow>{category?.short || entry.eyebrow}</Eyebrow>
            <h1>{entry.title}</h1>
          </div>
          <div className="service-summary">
            <p className="lead">{entry.intro}</p>
            {!!entry.highlights?.length && (
              <ul className="service-highlights">
                {entry.highlights.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
            <Button href={request}>Vraag uw offerte aan</Button>
            {category && (
              <p className="service-region">
                Voor uw woning, residentie of bedrijfsgebouw. Actief in{' '}
                <Link href="/regios/oost-vlaanderen">Oost Vlaanderen</Link> en de{' '}
                <Link href="/regios">andere werkgebieden</Link>.{' '}
                <a href="#dienstaanvraag">Stel hier uw vraag.</a>
              </p>
            )}
            {category && (
              <Link className="hero-category-link" href={'/diensten/' + category.slug}>
                Meer over {category.short.toLowerCase()}
                <Arrow />
              </Link>
            )}
          </div>
        </div>
        {image ? (
          <Photograph
            className="service-cover"
            photo={{
              image,
              alt: entry.imageAlt || entry.title,
              caption: entry.imageCaption || '',
              position: entry.imagePosition,
              positionMobile: entry.imagePositionMobile,
            }}
            priority
            sizes={entry.imageLayout === 'panorama' ? '100vw' : '(max-width: 700px) 100vw, 50vw'}
          />
        ) : category ? (
          <PhotoPending
            subject={
              entry.imagePending || `Een relevant gevelbeeld bij ${entry.title.toLowerCase()}.`
            }
          />
        ) : null}
      </section>
      <div className="wrap detail-layout">
        <article className="prose">
          {entry.sections.map((section, index) => (
            <Fragment key={section.heading}>
              <section id={'onderdeel-' + (index + 1)}>
                <h2>{section.heading}</h2>
                <p>{section.text}</p>
                {index === 1 && entry.gallery?.[0] && (
                  <Photograph
                    className="article-illustration"
                    photo={entry.gallery[0]}
                    sizes="(max-width: 700px) 100vw, 65vw"
                  />
                )}
              </section>
              {index === 1 && (category || ['syndici', 'bedrijven'].includes(entry.slug)) && (
                <ContactMoment
                  service={category ? entry.slug : undefined}
                  title={
                    entry.contactTitle ||
                    (entry.slug === 'syndici'
                      ? 'Een gevelrenovatie voor uw residentie voorbereiden?'
                      : undefined)
                  }
                  text={entry.contactText}
                  label={entry.contactLabel}
                  extended={!category}
                />
              )}
            </Fragment>
          ))}
          {(entry.gallery?.length || 0) > 1 && (
            <section className="service-gallery" aria-label="Aanvullende gevelbeelden">
              {entry.gallery!.slice(1).map((photo) => (
                <Photograph
                  key={photo.image}
                  photo={photo}
                  sizes="(max-width: 700px) 100vw, 35vw"
                />
              ))}
            </section>
          )}
          {entry.faqs.length > 0 && (
            <section className="faq">
              <Eyebrow>Uw vragen beantwoord</Eyebrow>
              <h2>Veelgestelde vragen</h2>
              {entry.faqs.map((faq) => (
                <details key={faq.question}>
                  <summary>
                    {faq.question}
                    <span aria-hidden="true">+</span>
                  </summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </section>
          )}
          {category && (
            <section
              className="compact-enquiry"
              id="dienstaanvraag"
              aria-labelledby="dienstaanvraag-title"
            >
              <Eyebrow>Uw project bespreken</Eyebrow>
              <h2 id="dienstaanvraag-title">
                {entry.contactTitle || 'Wat wilt u aan uw gevel laten uitvoeren?'}
              </h2>
              <p>
                Een korte omschrijving is genoeg om te beginnen. De werkzaamheid staat al ingevuld
                en u kunt die aanpassen.
              </p>
              <EnquiryForm
                compact
                extended={false}
                ready={enquiriesReady()}
                testing={isEnquiryTest()}
                selected={entry.slug}
                serviceOptions={[
                  ...serviceOptions,
                  { value: 'nog-te-bepalen', label: 'Nog te bepalen' },
                ]}
              />
            </section>
          )}
          {category && relatedEntries.length > 0 ? (
            <section className="related-preview-section">
              <h2>Ga verder met uw gevel</h2>
              <ServicePreviews entries={relatedEntries} compact />
            </section>
          ) : (
            entry.related &&
            entry.related.length > 0 && (
              <section>
                <h2>Ook relevant voor uw gevel</h2>
                <div className="related-links">
                  {entry.related.map((link) => (
                    <Link key={link} href={link.startsWith('/') ? link : '/diensten/' + link}>
                      {serviceNames[link] || link.split('/').pop()?.replaceAll('-', ' ')}
                      <Arrow />
                    </Link>
                  ))}
                </div>
              </section>
            )
          )}
          {category && (
            <nav className="service-walk" aria-label="Verder door de werkzaamheden">
              {[siblings[current - 1], siblings[current + 1]].map(
                (slug, index) =>
                  slug && (
                    <Link href={'/diensten/' + slug} key={slug}>
                      <span>{index === 0 ? 'Vorige werkzaamheid' : 'Volgende werkzaamheid'}</span>
                      <strong>{serviceNames[slug]}</strong>
                      <Arrow />
                    </Link>
                  ),
              )}
            </nav>
          )}
        </article>
        <aside className="detail-aside">
          <div>
            <Eyebrow>Een voorstel voor uw project</Eyebrow>
            <h2>
              Uw gevelvraag
              <br />
              is het vertrekpunt.
            </h2>
            <p>
              Beschrijf wat u ziet en wat u wilt veranderen. Foto’s en de locatie helpen om een
              passende volgende stap te bepalen.
            </p>
            <Button href={category ? '#dienstaanvraag' : request}>Start uw aanvraag</Button>
            <Link
              href={'/offerte/uitgebreid' + (category ? '?dienst=' + entry.slug : '')}
              className="text-link"
            >
              Liever meer details delen?
              <Arrow />
            </Link>
            <p className="subtle">Eerst uw vraag begrijpen. Daarna een afgebakend voorstel.</p>
            <a className="direct-phone" href={site.phoneHref}>
              {site.phone}
            </a>
            <a href={'mailto:' + site.email}>{site.email}</a>
          </div>
          <nav aria-label="Op deze pagina">
            <h3>Op deze pagina</h3>
            {entry.sections.map((section, index) => (
              <a href={'#onderdeel-' + (index + 1)} key={section.heading}>
                {section.heading}
              </a>
            ))}
          </nav>
        </aside>
      </div>
      <CTA />
    </>
  );
}
