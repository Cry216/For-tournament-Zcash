import { existsSync } from 'node:fs';
import { chromium, defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4237';
export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL,
    channel: existsSync(chromium.executablePath()) ? undefined : 'chrome',
    viewport: { width: 1366, height: 900 },
    reducedMotion: 'reduce',
    locale: 'en-US',
  },
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4237 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
});
