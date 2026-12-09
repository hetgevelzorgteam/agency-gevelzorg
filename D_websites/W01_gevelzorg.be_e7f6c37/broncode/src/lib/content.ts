import { promises as fs } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';

export type Section = { heading: string; text: string };
export type Photo = {
  image: string;
  alt: string;
  caption: string;
  position?: string;
  positionMobile?: string;
  role?: 'resultaat' | 'detail' | 'uitvoering';
};
export type Entry = {
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  intro: string;
  sections: Section[];
  faqs: { question: string; answer: string }[];
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  imagePosition?: string;
  imagePositionMobile?: string;
  imageLayout?: 'split' | 'portrait' | 'panorama';
  imagePending?: string;
  gallery?: Photo[];
  related?: string[];
  published?: boolean;
  highlights?: string[];
  contactTitle?: string;
  contactText?: string;
  contactLabel?: string;
};
export type Group = 'services' | 'pages' | 'regions' | 'articles' | 'projects';
export const listContent = cache(async (group: Group): Promise<Entry[]> => {
  const dir = path.join(process.cwd(), 'content', group);
  const files = await fs.readdir(dir).catch(() => [] as string[]);
  return Promise.all(
    files
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map(async (file) => {
        const value = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
        return { ...value, slug: file.replace(/\.json$/, '') } as Entry;
      }),
  );
});
export async function getContent(group: Group, slug: string) {
  return (await listContent(group)).find((entry) => entry.slug === slug);
}
export const serviceOrder = [
  'elastisch-voegwerk',
  'gevelreiniging-impregnatie',
  'kalei',
  'gevelcoatings',
  'uitslijpen-hervoegen',
  'steenstrips-gevelisolatie',
  'industriele-reiniging',
  'dak-oprit-terrasreiniging',
];
export const regionOrder = [
  'oost-vlaanderen',
  'west-vlaanderen',
  'antwerpen',
  'vlaams-brabant',
  'brussel',
  'henegouwen',
];
export const sortBy = (entries: Entry[], order: string[]) =>
  [...entries].sort(
    (a, b) =>
      (order.includes(a.slug) ? order.indexOf(a.slug) : 999) -
      (order.includes(b.slug) ? order.indexOf(b.slug) : 999),
  );
export const labels: Record<string, string> = {
  diensten: 'Diensten',
  regios: 'Regio’s',
  kennisbank: 'Kennisbank',
  projecten: 'Projecten',
  voor: 'Voor wie',
};
export function routeFor(group: Group, slug: string) {
  return `${{ services: '/diensten', pages: '', regions: '/regios', articles: '/kennisbank', projects: '/projecten' }[group]}/${slug}`;
}
