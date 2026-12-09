import { test, expect } from './fixtures';
import { serviceGroups, serviceSlugs } from '../../src/lib/service-catalog';
import audit from '../../content/media-audit.json' with { type: 'json' };

test('alle 22 diensten en rubrieken hebben een gecontroleerde beeldpresentatie', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: isMobile ? 390 : 1440, height: isMobile ? 1000 : 1050 });
  const pages = [
    ...serviceSlugs.map((slug) => ({
      path: '/diensten/' + slug,
      name: slug,
      pending: audit.find((item) => item.slug === slug)?.status === 'tijdelijke beeldplaats',
    })),
    ...serviceGroups.map((group) => ({
      path: '/diensten/' + group.slug,
      name: group.slug,
      pending: false,
    })),
  ];
  for (const item of pages) {
    const response = await page.goto(item.path);
    expect(response?.status(), item.path).toBe(200);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('h1')).toHaveCount(1);
    if (item.pending) await expect(page.locator('.photo-pending')).toBeVisible();
    for (const image of await page.locator('main img').all()) {
      expect(await image.getAttribute('alt'), item.path).toBeTruthy();
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => (element as HTMLImageElement).decode());
      expect(
        await image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
        item.path,
      ).toBeGreaterThan(0);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      item.path,
    ).toBeTruthy();
    const gallery = page.locator('main .article-illustration, main .service-gallery .photograph');
    for (let index = 0; index < (await gallery.count()); index++) {
      await gallery.nth(index).screenshot({
        path: `artifacts/beeldaudit/${isMobile ? 'mobiel' : 'desktop'}/${item.name}-detail-${index}.png`,
      });
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({
      path: `artifacts/beeldaudit/${isMobile ? 'mobiel' : 'desktop'}/${item.name}.png`,
    });
  }
});
