import { test, expect } from '@playwright/test';
import service from '../../content/services/elastisch-voegwerk.json' with { type: 'json' };
test('lokale beheerinterface leest de repositorycontent', async ({ page }) => {
  await page.goto('/keystatic');
  await page
    .getByRole('list', { name: 'Collections' })
    .getByRole('link', { name: 'Diensten', exact: true })
    .click();
  const item = page.getByRole('rowheader', { name: 'elastisch-voegwerk', exact: true });
  await expect(item).toBeVisible({ timeout: 30000 });
  await item.click();
  await expect(page.getByRole('textbox', { name: /^Inleiding/ })).toHaveValue(
    service.intro,
    { timeout: 30000 },
  );
});
