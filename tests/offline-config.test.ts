import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const config = new URL('../playwright.offline.config.ts', import.meta.url);

function readBrowserConfig(executable: string) {
  return spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `import config from ${JSON.stringify(config.href)}; console.log(JSON.stringify(config.use));`,
    ],
    {
      encoding: 'utf8',
      env: { ...process.env, ZECGUARD_CHROME_PATH: executable },
    },
  );
}

test('explicit absolute executable is passed to Playwright without a competing channel', () => {
  const result = readBrowserConfig(process.execPath);
  assert.equal(result.status, 0, result.stderr);
  const use = JSON.parse(result.stdout);
  assert.equal(use.launchOptions.executablePath, process.execPath);
  assert.equal(use.channel, undefined);
});

test('relative, absent, and directory browser paths fail configuration before any launch', () => {
  for (const invalid of [
    '',
    'relative-browser',
    join(process.execPath, 'absent'),
    dirname(process.execPath),
  ]) {
    const result = readBrowserConfig(invalid);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /ZECGUARD_CHROME_PATH must name a trusted executable browser/);
    assert.equal(result.stdout, '');
  }
});
