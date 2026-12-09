import { site } from '@/lib/config';
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }}
    />
  );
}
export function OrganizationData() {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Organization',
            '@id': site.url + '/#organisatie',
            name: 'GevelZorg',
            url: site.url,
            email: site.email,
            telephone: site.phone,
            logo: new URL('/images/merk/gevelzorg-origineel.jpg', site.url).href,
            areaServed: [
              'Oost Vlaanderen',
              'West Vlaanderen',
              'Antwerpen',
              'Vlaams Brabant',
              'Brussel',
              'Henegouwen',
            ].map((name) => ({ '@type': 'AdministrativeArea', name })),
          },
          {
            '@type': 'WebSite',
            '@id': site.url + '/#website',
            name: 'GevelZorg',
            url: site.url,
            inLanguage: 'nl-BE',
            publisher: { '@id': site.url + '/#organisatie' },
          },
        ],
      }}
    />
  );
}
