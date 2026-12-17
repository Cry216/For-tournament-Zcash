import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { chromium, defineConfig } from '@playwright/test';

const browserOverride = process.env.ZECGUARD_CHROME_PATH;

function browserExecutable(candidate: string): string {
  try {
    if (isAbsolute(candidate) && statSync(candidate).isFile()) {
      accessSync(candidate, constants.X_OK);
      return candidate;
    }
  } catch {
    // Report the same actionable error without printing a local path.
  }
  throw new Error('ZECGUARD_CHROME_PATH must name a trusted executable browser by absolute path.');
}

export default defineConfig({
  testDir: 'e2e',
  testMatch: [
    'portable.spec.ts',
    'reliability.spec.ts',
    'zip321-interop.spec.ts',
    'checkout-rehearsal.spec.ts',
    'first-run.spec.ts',
    'cross-tool-qr.spec.ts',
  ],
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: {
    channel:
      browserOverride !== undefined || existsSync(chromium.executablePath()) ? undefined : 'chrome',
    launchOptions:
      browserOverride === undefined
        ? undefined
        : { executablePath: browserExecutable(browserOverride) },
    viewport: { width: 1366, height: 900 },
    reducedMotion: 'reduce',
    locale: 'en-US',
  },
});
