import { defineConfig, devices } from '@playwright/test'

const PORT = 8137

/**
 * End-to-end tests of the production build: yarn build:production && yarn test:e2e
 * They use the Chromium of Playwright ("npx playwright install chromium", once), or any other one given in CHROMIUM_PATH.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 90000,
  expect: { timeout: 20000 },
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1500, height: 900 },
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH }
  },
  webServer: {
    command: `node scripts/serve-local.js --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI
  }
})
