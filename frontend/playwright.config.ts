import { defineConfig, devices } from '@playwright/test';

/**
 * Browser checks that unit tests can't cover (layout at phone width). They
 * drive the locally installed Chrome, so no browser download is needed, and
 * expect `make dev` to be running. Not part of CI.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    channel: 'chrome',
  },
  projects: [
    {
      name: 'mobile-375',
      use: { ...devices['iPhone 13 Mini'], viewport: { width: 375, height: 812 }, browserName: 'chromium', channel: 'chrome' },
    },
  ],
});
