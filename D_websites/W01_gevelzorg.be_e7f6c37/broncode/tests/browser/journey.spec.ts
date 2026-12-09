import { test, expect } from './fixtures';
import fs from 'node:fs/promises';
import { serviceSlugs } from '../../src/lib/service-catalog';

test('klantreis van zoeken naar dienst en beide aanvraagroutes bewaart de keuze', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await page.getByLabel('Liever zoeken op een werkzaamheid?').fill('kalei');
  await page.getByRole('button', { name: 'Zoeken', exact: true }).click();
  await expect(page.getByLabel('Zoek een dienst')).toHaveValue('kalei');
  await page
    .locator('.directory-links')
    .getByRole('link', { name: /Gevel kaleien/ })
    .click();
  await expect(page).toHaveURL(/\/diensten\/kalei$/);
  if (isMobile) {
    const bar = page.getByRole('navigation', { name: 'Mobiel contact' });
    await expect(bar).toBeVisible();
    expect((await bar.boundingBox())?.height).toBeLessThan(85);
  }
  await page.locator('.prose .contact-moment .button').click();
  await expect(page.getByLabel('Gewenste dienst')).toHaveValue('kalei');
  await expect(page.getByLabel('Projectfoto’s')).toBeDisabled();
  await page.locator('.compact-extended').click();
  await expect(page.getByLabel('Gewenste dienst')).toHaveValue('kalei');
  await expect(page.getByLabel('Projectdocument')).toBeDisabled();
  await expect(page.locator('.mail-alternative')).toHaveAttribute(
    'href',
    'mailto:info@gevelzorg.be',
  );
  await expect(page.getByRole('navigation', { name: 'Mobiel contact' })).toHaveCount(0);
});

test('SEO controle doorloopt alle diensten, regio’s, kennisartikelen en hun interne links', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180000);
  const routes = [
    '/',
    '/diensten',
    '/projecten',
    '/offerte',
    '/offerte/uitgebreid',
    ...serviceSlugs.map((s) => '/diensten/' + s),
    ...[
      'oost-vlaanderen',
      'west-vlaanderen',
      'antwerpen',
      'vlaams-brabant',
      'brussel',
      'henegouwen',
    ].map((s) => '/regios/' + s),
    ...['kitvoeg-of-mortelvoeg', 'kalei-of-gevelcoating', 'gevelrenovatie-voorbereiden'].map(
      (s) => '/kennisbank/' + s,
    ),
  ];
  const titles = new Set<string>(),
    descriptions = new Set<string>(),
    links = new Set<string>();
  const results = [];
  for (const path of routes) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    const data = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
      canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
      headings: document.querySelectorAll('h1').length,
      json: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
        JSON.parse(s.textContent || '{}'),
      ),
      links: [...document.querySelectorAll<HTMLAnchorElement>('main a[href^="/"]')].map((a) =>
        a.getAttribute('href')!,
      ),
      overflow: document.documentElement.scrollWidth > innerWidth,
    }));
    expect(data.headings, path).toBe(1);
    expect(data.overflow, path).toBe(false);
    expect(data.description, path).toBeTruthy();
    expect(data.canonical, path).toBeTruthy();
    expect(new URL(data.canonical!).pathname, path).toBe(path);
    expect(titles.has(data.title), path).toBe(false);
    titles.add(data.title);
    expect(descriptions.has(data.description!), path).toBe(false);
    descriptions.add(data.description!);
    expect(data.json.length, path).toBeGreaterThan(0);
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
    data.links.forEach((href) => links.add(href.split(/[?#]/)[0] || '/'));
    results.push({ path, ...data, links: undefined });
  }
  for (const path of links) expect((await request.get(path)).status(), path).toBe(200);
  await fs.mkdir('artifacts/seo', { recursive: true });
  await fs.writeFile(
    `artifacts/seo/${info.project.name}.json`,
    JSON.stringify({ pages: results, internalRoutes: [...links] }, null, 2),
  );
});
