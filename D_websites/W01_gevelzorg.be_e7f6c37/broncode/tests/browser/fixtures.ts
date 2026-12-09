import { test as base, expect } from '@playwright/test';
// Alleen voor geautoriseerde QA van hetzelfde beschermde Preview project.
if (process.env.PLAYWRIGHT_BASE_URL?.endsWith('.vercel.app'))
  try {
    process.loadEnvFile('.env.qa.local');
  } catch {
    /* Een ontbrekend token blijft een toegangsblokkade. */
  }
export const test = base.extend({
  page: async ({ page, baseURL }, runFixture) => {
    if (baseURL?.includes('.vercel.app') && process.env.VERCEL_OIDC_TOKEN) {
      const origin = new URL(baseURL).origin;
      await page.route(origin + '/**', (route) =>
        route.continue({
          headers: {
            ...route.request().headers(),
            'x-vercel-trusted-oidc-idp-token': process.env.VERCEL_OIDC_TOKEN!,
          },
        }),
      );
    }
    await runFixture(page);
  },
});
export { expect };
