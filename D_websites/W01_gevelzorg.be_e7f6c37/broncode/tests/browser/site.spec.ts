import { test, expect } from './fixtures';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
async function prepareScreenshot(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  for (const image of await page.locator('main img').all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((element) => (element as HTMLImageElement).decode());
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
  );
}
const pages = [
  '/',
  '/diensten',
  '/diensten/elastisch-voegwerk',
  '/diensten/kalei',
  '/diensten/gevelcoatings',
  '/diensten/betonherstel',
  '/diensten/steenstrips-gevelisolatie',
  '/diensten/renovatie-restauratie',
  '/diensten/reiniging-behandeling',
  '/diensten/afwerking-isolatie',
  '/diensten/reiniging-onderhoud',
  '/gevelrenovatie',
  '/particulieren',
  '/bedrijven',
  '/syndici',
  '/over-ons',
  '/werkwijze',
  '/projecten',
  '/regios',
  '/regios/oost-vlaanderen',
  '/regios/brussel',
  '/kennisbank',
  '/kennisbank/kitvoeg-of-mortelvoeg',
  '/contact',
  '/offerte',
  '/offerte/uitgebreid',
  '/privacy',
  '/cookies',
];
test('belangrijkste pagina’s laden met metadata, één hoofdtitel en zonder horizontale scroll', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(/GevelZorg/);
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBeTruthy();
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
  }
  expect(errors).toEqual([]);
});
test('navigatie en toetsenbordroute werken', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Naar de inhoud' })).toBeFocused();
  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('button', { name: 'Sluiten' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  }
  const navigation = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
  if (isMobile) await navigation.getByRole('link', { name: 'Onze diensten' }).click();
  else {
    await navigation.locator('summary').click();
    await navigation.getByRole('link', { name: 'Alle werkzaamheden' }).click();
  }
  await expect(page).toHaveURL(/\/diensten$/);
  if (isMobile)
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
});
test('formulier meldt fouten en geeft eerlijk aan dat verzending uitstaat', async ({ page }) => {
  await page.goto('/offerte');
  await page.getByRole('button', { name: 'Controleer het voorbeeld' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText(
    'Controleer de aangeduide velden.',
  );
  await expect(page.getByLabel('Mailadres')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel(/^Naam/).fill('Voorbeeld');
  await page.getByLabel('Mailadres').fill('test@example.invalid');
  await page.getByLabel('Postcode of gemeente').fill('9000');
  await page.getByLabel('Gewenste dienst').selectOption('elastisch-voegwerk');
  await page.getByLabel('Korte toelichting').fill('Ik wil mijn gevel laten beoordelen.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Controleer het voorbeeld' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('niet verstuurd of opgeslagen');
  await expect(page.locator('form [role="alert"]')).not.toContainText(
    'aanvraag is veilig ontvangen',
  );
});
test('uitgebreide route toont aanvullende velden en upload blijft veilig uitgeschakeld', async ({
  page,
}) => {
  await page.goto('/offerte/uitgebreid');
  await expect(page.getByLabel('Type opdrachtgever')).toBeVisible();
  await expect(page.getByLabel('Projectfoto’s')).toBeDisabled();
  await expect(
    page.getByText('Maximaal 4 foto’s van elk 1 MB na verkleining:', { exact: false }),
  ).toBeVisible();
});
test('dienstkeuze wordt meegenomen en FAQ is bedienbaar', async ({ page }) => {
  await page.goto('/diensten/elastisch-voegwerk');
  await page.locator('summary').filter({ hasText: 'Kan de oude kit blijven zitten?' }).click();
  await expect(page.getByText('Nieuwe kit over een verouderde', { exact: false })).toBeVisible();
  await page
    .locator('main')
    .getByRole('link', { name: 'Vraag uw offerte aan', exact: true })
    .first()
    .click();
  await expect(page.getByLabel('Gewenste dienst')).toHaveValue('elastisch-voegwerk');
});
test('404, robots en afgeschermd CMS zijn bruikbaar', async ({ page, request }) => {
  const response = await page.goto('/deze-pagina-bestaat-niet');
  expect(response?.status()).toBe(404);
  await page.getByRole('link', { name: 'Naar de homepage →', exact: true }).click();
  await expect(page).toHaveURL('/');
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /');
  expect((await request.get('/api/keystatic/config')).status()).toBe(404);
  await page.goto('/keystatic');
  await expect(
    page.getByText('Online beheer is nog niet ingericht.', { exact: false }),
  ).toBeVisible();
});
test('kernpagina’s doorstaan automatische toegankelijkheidscontrole', async ({ page }) => {
  for (const path of ['/', '/diensten/elastisch-voegwerk', '/offerte', '/offerte/uitgebreid']) {
    await page.goto(path);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(result.violations, path).toEqual([]);
  }
});
test('overzichtspagina’s bewaren visuele referenties', async ({ page }, info) => {
  await page.goto('/');
  await prepareScreenshot(page);
  await page.screenshot({ path: `artifacts/preview-${info.project.name}.png` });
  await page.screenshot({ path: `artifacts/home-${info.project.name}.png`, fullPage: true });
  await page.goto('/diensten/elastisch-voegwerk');
  await page.screenshot({ path: `artifacts/dienst-${info.project.name}.png`, fullPage: true });
  await page.goto('/offerte/uitgebreid');
  await page.screenshot({ path: `artifacts/formulier-${info.project.name}.png`, fullPage: true });
});

test('een gespecialiseerde dienst is vindbaar en kan worden aangevraagd', async ({ page }) => {
  await page.goto('/diensten');
  await page.getByLabel('Zoek een dienst').fill('betonrot');
  await expect(page.locator('.directory-links > a')).toHaveCount(1);
  await page.locator('.directory-links > a').click();
  await expect(page.locator('h1')).toContainText('Betonherstel');
  await page
    .locator('main')
    .getByRole('link', { name: 'Vraag uw offerte aan', exact: true })
    .first()
    .click();
  await expect(page.getByLabel('Gewenste dienst')).toHaveValue('betonherstel');
  await page.getByLabel(/^Naam/).fill('Voorbeeld');
  await page.getByLabel('Mailadres').fill('test@example.invalid');
  await page.getByLabel('Postcode of gemeente').fill('Gent');
  await page.getByLabel('Korte toelichting').fill('Betonschade aan mijn gevel laten beoordelen.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Controleer het voorbeeld' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('niet verstuurd of opgeslagen');
  await expect(page.locator('#service')).toHaveAttribute('aria-invalid', 'false');
});
test('homepage schaalt van kleine telefoon tot groot scherm', async ({ page }, info) => {
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(width),
    ).toBeTruthy();
    const copy = await page.locator('main').innerText();
    expect(copy).not.toMatch(/vier eigen|zes jaar|Femke|camionettes|[—–]|\s-\s/i);
    if (info.project.name === 'desktop')
      await page.screenshot({ path: `artifacts/redesign-${width}.png` });
  }
});

test('het dienstenmenu geeft toegang tot een specialisatie', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  const navigation = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
  await navigation.locator('summary').click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await navigation.locator('a[href="/diensten/betonherstel"]').click();
  await expect(page.locator('h1')).toContainText('Betonherstel');
  if (isMobile)
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
});
test('alle openbare navigatielinks hebben een werkende bestemming', async ({ page, request }) => {
  test.setTimeout(60000);
  const links = new Set<string>();
  for (const path of ['/', '/diensten', '/regios', '/voor-wie', '/kennisbank']) {
    await page.goto(path);
    for (const href of await page
      .locator('a[href^="/"]')
      .evaluateAll((elements) => elements.map((e) => e.getAttribute('href')!)))
      links.add(href);
  }
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
  expect((await request.get('/diensten/renovatie-restauratie/onbestaand')).status()).toBe(404);
});
