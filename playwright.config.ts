import { defineConfig } from '@playwright/test';

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim();
const localPort = Number(process.env.PLAYWRIGHT_PORT || 4179);
const baseURL = externalBaseURL
  ? externalBaseURL.replace(/\/+$/, '')
  : `http://127.0.0.1:${localPort}`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: {
    timeout: 12_000,
  },
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL,
    headless: true,
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: externalBaseURL
    ? undefined
    : {
        command: `pnpm exec vite --port ${localPort} --strictPort --host 127.0.0.1`,
        url: `http://127.0.0.1:${localPort}`,
        reuseExistingServer: false,
        timeout: 30_000,
      },
});
