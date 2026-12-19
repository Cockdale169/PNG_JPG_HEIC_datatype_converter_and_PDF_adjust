import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:8898',
    channel: process.env.CI ? undefined : 'chrome',
    headless: true,
    acceptDownloads: true
  },
  webServer: {
    command: 'node scripts/server.mjs --port 8898 --host 127.0.0.1',
    url: 'http://127.0.0.1:8898/lite.html',
    reuseExistingServer: !process.env.CI,
    timeout: 15_000
  }
});
