import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  timeout: 30000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: process.env.CI
    ? {
        command: 'pnpm start',
        url: 'http://127.0.0.1:3000',
        reuseExistingServer: false,
        timeout: 30000,
      }
    : undefined,
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobiel',
      use: { ...devices['iPhone 13'], deviceScaleFactor: 1, defaultBrowserType: 'chromium' },
    },
  ],
});
