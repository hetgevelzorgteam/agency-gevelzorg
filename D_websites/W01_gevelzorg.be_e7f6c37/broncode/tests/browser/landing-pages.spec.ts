import { test, expect } from './fixtures';
import fs from 'node:fs/promises';
import { serviceSlugs } from '../../src/lib/service-catalog';
test('alle 18 landingspagina’s hebben een direct formulier met juiste dienst en bereikbaar contact', async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const results = [];
  for (const slug of serviceSlugs) {
    await page.goto('/diensten/' + slug);
    const form = page.getByRole('form', { name: 'Korte offerteaanvraag op deze dienst' });
    await expect(form).toBeVisible();
    await expect(form.getByLabel('Gewenste dienst')).toHaveValue(slug);
    await expect(page.locator('.contact-strip a[href="tel:+32470987076"]')).toBeVisible();
    await expect(page.locator('.compact-extended')).toHaveAttribute(
      'href',
      '/offerte/uitgebreid?dienst=' + slug,
    );
    await form.locator('button[type="submit"]').click();
    await expect(form.getByRole('alert')).toContainText('Controleer');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      slug,
    ).toBe(true);
    results.push({
      slug,
      selected: await form.getByLabel('Gewenste dienst').inputValue(),
      inlineForm: true,
    });
  }
  await fs.mkdir('artifacts/afwerking', { recursive: true });
  await fs.writeFile(
    `artifacts/afwerking/formulieren-${info.project.name}.json`,
    JSON.stringify(results, null, 2),
  );
});
test('zoeken begrijpt de gewone woorden van klanten', async ({ page }) => {
  for (const [query, slug] of [
    ['kalei', 'kalei'],
    ['betonrot', 'betonherstel'],
    ['voegen vernieuwen', 'uitslijpen-hervoegen'],
    ['gevel verven', 'gevelcoatings'],
  ]) {
    await page.goto('/diensten?q=' + encodeURIComponent(query));
    await expect(page.locator('.directory-links a[href="/diensten/' + slug + '"]')).toBeVisible();
  }
});
test('aangepaste foto’s, rustige beeldpresentatie, omleidingen en cookievoorkeuren', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.hero-image img')).toHaveAttribute('src', /residentie-leuven/);
  await expect(page.locator('main figcaption')).toHaveCount(0);
  await page.goto('/diensten/afwerking-isolatie');
  await expect(page.locator('main img').first()).toHaveAttribute('src', /afwerking-resultaat/);
  await page.goto('/kalei-werken');
  await expect(page).toHaveURL(/\/diensten\/kalei$/);
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await expect(page.getByRole('dialog')).toContainText('geen optionele meetcookies');
  expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);
  await page.getByRole('button', { name: 'Alleen noodzakelijk' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
