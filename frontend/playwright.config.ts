import { defineConfig, devices } from '@playwright/test';

/**
 * Browser checks that unit tests can't cover. They drive the locally installed
 * Chrome, so no browser download is needed. Not part of CI.
 *
 * - `make e2e` runs against `make dev` (must already be running).
 * - `make e2e-prod` builds and starts a production frontend on :3001 and runs
 *   the same checks there. Some bugs only show in production: dev's Strict
 *   Mode mounts components twice, which can hide them.
 */
const prod = !!process.env.E2E_PROD;
const prodPort = 3001; // allowed by the backend's default CORS origins

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${prod ? prodPort : 3000}`,
    channel: 'chrome',
  },
  webServer: prod
    ? [
        {
          // Reuses `make dev`'s backend if it is up.
          command: 'cd ../backend && ../.venv/bin/python -m uvicorn main:app --port 8000',
          url: 'http://localhost:8000/',
          reuseExistingServer: true,
        },
        {
          command: `npx next build && npx next start -p ${prodPort}`,
          url: `http://localhost:${prodPort}/`,
          env: { NEXT_DIST_DIR: '.next-e2e' },
          reuseExistingServer: false,
          timeout: 240_000,
        },
      ]
    : undefined,
  projects: [
    {
      name: 'mobile-375',
      use: { ...devices['iPhone 13 Mini'], viewport: { width: 375, height: 812 }, browserName: 'chromium', channel: 'chrome' },
    },
  ],
});
