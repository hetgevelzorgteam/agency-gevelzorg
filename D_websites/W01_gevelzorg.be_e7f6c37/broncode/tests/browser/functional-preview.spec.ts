import { test, expect } from './fixtures';
test.skip(
  process.env.RUN_FUNCTIONAL_PREVIEW !== 'true',
  'Alleen expliciet op de afgeschermde functietest uitvoeren.',
);
async function fill(page: import('@playwright/test').Page) {
  await page.goto('/diensten/kalei');
  const form = page.getByRole('form', { name: 'Korte offerteaanvraag op deze dienst' });
  await form.getByLabel(/^Naam/).fill('Test project');
  await form.getByLabel('Mailadres').fill('info@gevelzorg.be');
  await form.getByLabel('Postcode of gemeente').fill('9000');
  await form
    .getByLabel('Korte toelichting')
    .fill('Verzonnen project voor een gecontroleerde gebruikersinteractietest.');
  await form.getByRole('checkbox').check();
  return form;
}
test('dubbelklikken en een nagebootste verbindingsfout geven geen vals succes', async ({
  page,
  baseURL,
}) => {
  let calls = 0;
  await page.route(new URL('/api/aanvraag', baseURL).href, async (route) => {
    calls++;
    await new Promise((r) => setTimeout(r, 500));
    await route.abort('failed');
  });
  const form = await fill(page);
  const button = form.getByRole('button', { name: 'Verstuur testaanvraag' });
  await expect(button).toBeEnabled();
  await button.evaluate((element: HTMLButtonElement) => {
    element.click();
    element.click();
  });
  await expect(form.getByRole('alert')).toContainText('De ontvangst kon niet worden bevestigd');
  expect(calls).toBe(1);
  await expect(form.getByLabel(/^Naam/)).toHaveValue('Test project');
  await expect(form.locator('.success')).toHaveCount(0);
});
test('te grote en ongeschikte bestanden worden vóór verzending uitgelegd', async ({ page }) => {
  const form = await fill(page);
  await form.getByLabel('Projectfoto’s').setInputFiles({
    name: 'te-groot.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(21 * 1024 * 1024),
  });
  await expect(page.locator('#photos-error')).toContainText('20 MB');
  await form.getByLabel('Projectfoto’s').setInputFiles({
    name: 'ongeschikt.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  });
  await expect(page.locator('#photos-error')).toContainText('JPG, PNG of WebP');
});
test('verlopen sessie bewaart de invoer en haalt een nieuw sessietoken', async ({
  page,
  baseURL,
}) => {
  await page.route(new URL('/api/aanvraag', baseURL).href, (route) =>
    route.fulfill({
      status: 400,
      json: {
        ok: false,
        message: 'De beveiligde aanvraagsessie is verlopen. Geen ontvangst bevestigd.',
      },
    }),
  );
  const form = await fill(page);
  const refreshed = page.waitForResponse((r) => r.url().endsWith('/api/aanvraag/token'));
  await form.getByRole('button', { name: 'Verstuur testaanvraag' }).click();
  await refreshed;
  await expect(form.getByRole('alert')).toContainText('sessie is verlopen');
  await expect(form.getByLabel('Korte toelichting')).toHaveValue(/Verzonnen project/);
  await expect(form.locator('.success')).toHaveCount(0);
});
