import { existsSync } from 'node:fs';
import { chromium, defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: 'portable.spec.ts',
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: {
    channel: existsSync(chromium.executablePath()) ? undefined : 'chrome',
    viewport: { width: 1366, height: 900 },
    reducedMotion: 'reduce',
    locale: 'en-US',
  },
});
