import { test, expect } from './fixtures';

test('origineel merk, verfijnde navigatie en verplichte ontwerpbeelden', async ({
  page,
  isMobile,
}, info) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: isMobile ? 390 : 1440, height: 1000 });
  const directory = `artifacts/huisstijl/${info.project.name}`;
  const shots = [
    ['homepage', '/'],
    ['diensten', '/diensten'],
    ['kalei', '/diensten/kalei'],
    ['gevelreiniging', '/diensten/gevelreiniging-impregnatie'],
    ['steenstrips', '/diensten/steenstrips-gevelisolatie'],
    ['betonherstel', '/diensten/betonherstel'],
  ];
  for (const [name, path] of shots) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await page.evaluate(() => document.fonts.ready);
    const brand = page.locator('header img');
    await expect(brand).toHaveAttribute('src', '/images/merk/gevelzorg-origineel.jpg');
    await brand.evaluate((image) => (image as HTMLImageElement).decode());
    for (const image of await page.locator('main img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => (element as HTMLImageElement).decode());
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBeTruthy();
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await page.screenshot({ path: `${directory}/${name}.png` });
  }
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
  if (isMobile) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await nav.locator('summary').click();
  await expect(nav.locator('.mega-menu')).toBeVisible();
  await page.screenshot({ path: `${directory}/navigatie.png` });
  await page.keyboard.press('Escape');
  if (isMobile) {
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  } else {
    await expect(nav.locator('summary')).toBeFocused();
    await nav.locator('summary').click();
    await page.mouse.click(30, 850);
    await expect(nav.locator('details')).not.toHaveAttribute('open');
  }
  await page.locator('main .cta').screenshot({ path: `${directory}/offerte-uitnodiging.png` });
  await page.locator('footer img').evaluate((image) => (image as HTMLImageElement).decode());
  await page.locator('footer').screenshot({
    path: `${directory}/footer.png`,
    style: '.header, .mobile-enquiry { visibility: hidden !important; }',
  });
});
