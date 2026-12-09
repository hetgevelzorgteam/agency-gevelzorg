'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Arrow } from './arrow';
import { serviceGroups } from '@/lib/service-catalog';
import { matchesService } from '@/lib/service-search';
type Item = { slug: string; title: string; intro: string; image?: string; imageAlt?: string };
export function ServiceDirectory({
  entries,
  initialGroup = '',
  initialQuery = '',
}: {
  entries: Item[];
  initialGroup?: string;
  initialQuery?: string;
}) {
  const [filter, setFilter] = useState(initialGroup);
  const [query, setQuery] = useState(initialQuery);
  const visible = entries.filter(
    (entry) =>
      (!filter ||
        serviceGroups
          .find((group) => group.slug === filter)
          ?.services.some((slug) => slug === entry.slug)) &&
      matchesService(entry, query),
  );
  return (
    <section className="service-directory wrap">
      <div className="service-controls">
        <div className="service-filters" role="group" aria-label="Filter op soort werkzaamheden">
          <button type="button" aria-pressed={filter === ''} onClick={() => setFilter('')}>
            Alle werkzaamheden
          </button>
          {serviceGroups.map((group) => (
            <button
              key={group.slug}
              type="button"
              aria-pressed={filter === group.slug}
              onClick={() => setFilter(group.slug)}
            >
              {group.short}
            </button>
          ))}
        </div>
        <div className="service-search">
          <label htmlFor="service-search">Zoek een dienst</label>
          <input
            id="service-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Bijvoorbeeld beton of kalei"
          />
        </div>
      </div>
      <p className="search-status" role="status">
        {query ? visible.length + ' passende diensten gevonden.' : ''}
      </p>
      {serviceGroups
        .filter((group) => !filter || group.slug === filter)
        .map((group, index) => {
          const items = visible.filter((entry) =>
            (group.services as readonly string[]).includes(entry.slug),
          );
          if (!items.length) return null;
          return (
            <section className="directory-group" key={group.slug}>
              <div className="directory-group-intro">
                <figure>
                  <Image
                    src={group.image}
                    alt={group.alt}
                    fill
                    sizes="(max-width: 700px) 100vw, 32vw"
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                </figure>
                <h2>{group.title}</h2>
                <p>{group.intro}</p>
              </div>
              <div className="directory-links">
                {items.map((entry) => (
                  <Link key={entry.slug} href={'/diensten/' + entry.slug}>
                    {entry.image && (
                      <span className="directory-thumb">
                        <Image
                          src={entry.image}
                          alt={entry.imageAlt || entry.title}
                          fill
                          sizes="88px"
                        />
                      </span>
                    )}
                    <div>
                      <h3>{entry.title}</h3>
                      <p>{entry.intro}</p>
                    </div>
                    <Arrow diagonal />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      {visible.length === 0 && (
        <div className="no-results">
          <h2>Niet meteen gevonden?</h2>
          <p>
            Probeer een ander woord of beschrijf uw vraag in een aanvraag. U hoeft de technische
            oplossing nog niet te kennen.
          </p>
          <Link href="/offerte" className="button">
            Bespreek uw gevelvraag
            <Arrow />
          </Link>
        </div>
      )}
    </section>
  );
}
