import { test, expect } from './fixtures';

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL });

test('Ads zonder GA4 vraagt toestemming en telt alleen een ontvangen aanvraag', async ({
  page,
  baseURL,
}) => {
  test.skip(
    !baseURL ||
      new URL(baseURL).hostname !== '127.0.0.1' ||
      process.env.TEST_ADS_CONSENT !== 'true',
  );
  // Only inspect local commands. No test event may go to Google's servers.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }),
  );
  await page.goto('/offerte');
  await page.getByRole('button', { name: 'Alleen noodzakelijk' }).click();
  await expect(page.locator('#gz-google-tag')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await page.getByRole('button', { name: 'Advertentiemeting toestaan', exact: true }).click();
  await expect(page.locator('#gz-google-tag')).toHaveAttribute(
    'src',
    /gtag\/js\?id=AW-16965880856$/,
  );
  const commands = await page.evaluate(() => {
    for (const event of ['form_start', 'phone_click', 'whatsapp_click', 'test_enquiry_received', 'generate_lead'])
      window.dispatchEvent(
        new CustomEvent('gevelzorg:event', {
          detail: { event, service: 'kalei', email: 'fixture@example.test', reference: 'GZ-FIXTURE-1' },
        }),
      );
    return (window.dataLayer || []).map((row) => Array.from(row as ArrayLike<unknown>));
  });
  expect(commands.filter((c) => c[0] === 'event')).toEqual([
    ['event', 'conversion', { send_to: 'AW-16965880856/d_B9CNaw37kdEJiY-5k_', transaction_id: 'GZ-FIXTURE-1' }],
  ]);
  expect(JSON.stringify(commands)).not.toContain('fixture@example.test');
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await page.getByRole('button', { name: 'Alleen noodzakelijk' }).click();
  await expect(page.locator('#gz-google-tag')).toHaveCount(0);
});
