import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  fullyParallel: false,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1100, height: 800 },
    launchOptions: { channel: 'chrome' },
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'node --import tsx scripts/preview.ts',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false
  }
});
