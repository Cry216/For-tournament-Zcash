import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const checkoutCatalog = new URL(
  '../examples/staging-checkout/checkout/catalog.json',
  import.meta.url,
);
const orderLedger = new URL(
  '../examples/staging-checkout/order-ledger/orders.json',
  import.meta.url,
);

async function hash(source: URL) {
  return createHash('sha256')
    .update(await readFile(source))
    .digest('hex');
}
function run(cwd: string, relativeScript: string, ...args: string[]) {
  const env = { ...process.env };
  delete env.NO_COLOR;
  const task = spawnSync(
    process.execPath,
    [fileURLToPath(new URL(relativeScript, import.meta.url)), ...args],
    { cwd, env, encoding: 'utf8', timeout: 10_000 },
  );
  expect(task.error).toBeUndefined();
  expect(task.stderr).toBe('');
  return task;
}

const inspected = {
  schema: 'zecguard/v1',
  status: 'inspected',
  network: 'test',
  outputs: 1,
  warnings: [],
};
const comparison = {
  schema: 'zecguard/v1',
  network: 'test',
  outputs: 1,
  expectedOutputs: 1,
};
const crossed = {
  ...comparison,
  status: 'mismatch',
  warnings: [],
  differences: [{ kind: 'amount', actual: 0, expected: 0 }],
};

test('staging checkout rehearsal detects one ordinary mismatched order that still decodes', async ({
  page,
  context,
}, info) => {
  // Freeze and check both source records, then export the reference first.
  expect(await hash(checkoutCatalog)).toBe(
    'bf58cec595d76843722145396f7321089d45b3a622c6dbeba6cfd1ddb1e9c542',
  );
  expect(await hash(orderLedger)).toBe(
    '37b2a7e643c88fba1b2d655219784fa16fbef6c1e116b3a08e6ce312e22fd14a',
  );
  const cwd = info.outputDir;
  await mkdir(cwd, { recursive: true });
  const externalRequests: string[] = [];
  context.on('request', (request) => {
    if (/^https?:/.test(request.url())) externalRequests.push(request.url());
  });
  const referenceRoot = join(cwd, 'reference');
  const storefrontRoot = join(cwd, 'storefront');
  expect(run(cwd, '../scripts/checkout-rehearsal-export.mjs', referenceRoot).status).toBe(0);
  const refA = join(referenceRoot, 'QA-017.txt');
  const refB = join(referenceRoot, 'QA-018.txt');
  const textA = await readFile(refA, 'utf8');
  const textB = await readFile(refB, 'utf8');
  // Independent receipt controls: 8,000,000 and 12,000,000 zatoshi; only the amount differs.
  expect(textA).toMatch(/^zcash:ztestsapling1[a-z0-9]+\?amount=0\.08\n$/);
  expect(textB).toMatch(/^zcash:ztestsapling1[a-z0-9]+\?amount=0\.12\n$/);
  expect(textB.replace('?amount=0.12', '?amount=0.08')).toBe(textA);

  expect(run(cwd, '../scripts/checkout-rehearsal-render.mjs', storefrontRoot).status).toBe(0);
  await context.setOffline(true);
  const downloaded = new Map<string, string>();
  for (const [id, displayAmount] of [
    ['QA-017', '0.08'],
    ['QA-018', '0.12'],
  ] as const) {
    await page.goto(pathToFileURL(join(storefrontRoot, id.concat('.html'))).href);
    await expect(page.getByRole('heading', { name: 'Staging Bookshop checkout' })).toBeVisible();
    await expect(page.getByText(id, { exact: true })).toBeVisible();
    await expect(page.getByText(displayAmount.concat(' TZEC'), { exact: true })).toBeVisible();
    await expect(page.getByAltText('Payment QR')).toBeVisible();
    const pending = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Save payment QR PNG' }).click();
    const result = await pending;
    const basename = id.concat('.png');
    expect(result.suggestedFilename()).toBe(basename);
    const localPath = join(cwd, basename);
    await result.saveAs(localPath);
    const bytes = await readFile(localPath);
    expect(bytes).toEqual(await readFile(join(storefrontRoot, basename)));
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    downloaded.set(id, localPath);
  }
  const qrA = downloaded.get('QA-017');
  const qrB = downloaded.get('QA-018');
  if (!qrA || !qrB) throw new Error('Expected both normal checkout files');

  const cli = (request: string, reference?: string) => {
    const task = run(
      cwd,
      '../src/cli.ts',
      '--request',
      request,
      '--network',
      'test',
      ...(reference === undefined ? [] : ['--invoice', reference]),
    );
    return [task.status, JSON.parse(task.stdout)];
  };
  expect(cli(qrA)).toEqual([3, inspected]);
  expect(cli(qrB)).toEqual([3, inspected]);
  const matched = {
    ...comparison,
    status: 'match',
    warnings: ['IDENTICAL_INPUTS'],
    differences: [],
  };
  expect(cli(qrA, refA)).toEqual([0, matched]);
  expect(cli(qrB, refB)).toEqual([0, matched]);
  expect(cli(qrB, refA)).toEqual([1, crossed]);

  await page.goto(new URL('../release/ZecGuard.html', import.meta.url).href);
  await page.getByLabel('Expected network').selectOption('test');
  await page.getByRole('button', { name: 'QR image', exact: true }).click();
  const upload = page.locator('input[type=file]');
  await upload.setInputFiles(qrB);
  await expect(page.getByLabel('QR decoded')).toBeVisible();
  await page.getByRole('button', { name: 'Invoice link', exact: true }).click();
  await page.getByLabel('Invoice link').fill(textA);
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await expect(page.locator('.diff-row')).toHaveCount(1);
  await expect(page.locator('.diff-row').getByText('0.08 ZEC', { exact: true })).toBeVisible();
  await expect(page.locator('.diff-row').getByText('0.12 ZEC', { exact: true })).toBeVisible();

  const ready = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const report = await ready;
  expect(report.suggestedFilename()).toBe('zecguard-report.json');
  expect(JSON.parse(await readFile(await report.path(), 'utf8'))).toEqual(crossed);

  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await page.getByRole('button', { name: 'Remove image' }).click();
  await upload.setInputFiles(qrA);
  await expect(page.getByLabel('QR decoded')).toBeVisible();
  await expect(page.getByLabel('Invoice link')).toHaveValue(textA);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  expect(externalRequests).toEqual([]);
});
