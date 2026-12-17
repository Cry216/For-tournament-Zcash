import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { examples } from '../src/examples.ts';
import { decodeImageBytes } from '../src/qr/node.ts';

test('standalone file works offline with only its own downloaded fixtures', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 180));
  });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('blob:') && !url.startsWith('data:')) requests.push(url);
  });
  await context.setOffline(true);
  const url = new URL('../release/ZecGuard.html', import.meta.url).href;
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Zcash payment inspector' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => Array.from(document.images).filter((img) => img.naturalWidth > 0).length),
    )
    .toBe(2);
  await page.getByRole('button', { name: 'Developer kit' }).click();
  for (const [name, example] of Object.entries(examples)) {
    const preview = page.locator(`a[download="${name}.png"] img`);
    await preview.evaluate((image) => (image as HTMLImageElement).decode());
    expect(await decodeImageBytes(await preview.screenshot())).toEqual(example.request);
  }
  async function download(name: string) {
    const ready = page.waitForEvent('download');
    await page.locator(`a[download="${name}"]`).click();
    const result = await ready;
    expect(result.suggestedFilename()).toBe(name);
    const bytes = await readFile(await result.path());
    expect(
      bytes.equals(await readFile(new URL(`../public/examples/${name}`, import.meta.url))),
    ).toBe(true);
    return bytes;
  }
  const invoice = (await download('invoice.txt')).toString('utf8');
  const buffer = await download('split.png');
  await download('match.png');
  await download('amount.png');
  await page.getByRole('button', { name: 'Inspector', exact: true }).click();
  await page.getByRole('button', { name: 'QR image' }).click();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'split.png', mimeType: 'image/png', buffer });
  await expect(page.getByLabel('QR decoded')).toHaveValue(examples.split.request);
  await page.getByRole('button', { name: 'Invoice link' }).click();
  await page.getByLabel('Invoice link').fill(invoice);
  await page.getByRole('button', { name: 'Inspect payment' }).click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await expect(page.locator('.diff-row')).toHaveCount(2);
  await page.locator('.lang select').selectOption('kk');
  await page.locator('.lang select').selectOption('ru');
  await expect(page.getByRole('heading', { name: 'Запрос отличается от счёта' })).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests).toEqual([url]);
});

test('portable invoice comparison and exported report leave no observable stored payment data', async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.name));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push('console error');
  });
  context.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('blob:') && !url.startsWith('data:')) requests.push(url);
  });

  await context.setOffline(true);
  const url = new URL('../release/ZecGuard.html', import.meta.url).href;
  const fixture = (name: string) => new URL(`../public/examples/${name}`, import.meta.url);
  await page.goto(url);

  const observedStorage = () =>
    page.evaluate(async () => {
      async function count(read: () => number | Promise<number>) {
        try {
          return await read();
        } catch (error) {
          if (error instanceof DOMException && error.name === 'SecurityError') return 'blocked';
          throw error;
        }
      }

      return {
        local: await count(() => localStorage.length),
        session: await count(() => sessionStorage.length),
        databases:
          typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function'
            ? await count(async () => (await indexedDB.databases()).length)
            : 'not-observable',
        caches:
          typeof caches !== 'undefined'
            ? await count(async () => (await caches.keys()).length)
            : 'not-observable',
      };
    });

  const initial = await observedStorage();
  await test.info().attach('observed-storage-at-start', {
    body: JSON.stringify(initial),
    contentType: 'application/json',
  });
  for (const count of Object.values(initial)) {
    if (typeof count === 'number') expect(count).toBe(0);
  }
  expect(await context.cookies()).toEqual([]);

  const invoice = await readFile(fixture('invoice.txt'), 'utf8');
  const inspect = page.getByRole('button', { name: 'Inspect payment' });
  const chooseImage = async (name: 'match' | 'split') => {
    const filename = `${name}.png`;
    await page.locator('input[type=file]').setInputFiles({
      name: filename,
      mimeType: 'image/png',
      buffer: await readFile(fixture(filename)),
    });
    await expect(page.getByLabel('QR decoded')).toHaveValue(examples[name].request);
  };

  await page.getByLabel('Expected network').selectOption('test');
  await page.getByRole('button', { name: 'QR image' }).click();
  await chooseImage('match');
  await page.getByRole('button', { name: 'Invoice link' }).click();
  await page.getByLabel('Invoice link').fill(invoice);
  await inspect.click();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await page.getByRole('button', { name: 'Remove image' }).click();
  await chooseImage('split');
  await expect(page.getByLabel('Invoice link')).toHaveValue(invoice);
  await inspect.click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await expect(page.locator('.metrics .money')).toHaveText(['0.05 ZEC', '0.05 ZEC']);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const report = await download;
  expect(report.suggestedFilename()).toBe('zecguard-report.json');
  expect(JSON.parse(await readFile(await report.path(), 'utf8'))).toEqual({
    schema: 'zecguard/v1',
    status: 'mismatch',
    network: 'test',
    outputs: 2,
    expectedOutputs: 1,
    warnings: ['MULTIPLE', 'TRANSPARENT'],
    differences: [
      { kind: 'amount', actual: 0, expected: 0 },
      { kind: 'extra', actual: 1 },
    ],
  });
  const after = await observedStorage();
  expect(after).toEqual(initial);
  expect(await context.cookies()).toEqual([]);
  expect(requests).toEqual([url]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Zcash payment inspector' })).toBeVisible();
  await expect(page.getByLabel('Paste a ZIP-321 payment link')).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toHaveCount(0);
  expect(await observedStorage()).toEqual(initial);
  expect(requests).toEqual([url, url]);
  expect(errors).toEqual([]);
});

test('narrow portable verdict names the independent invoice and recovers after ordinary input errors', async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('../release/ZecGuard.html', import.meta.url).href);
  const request = page.getByLabel('Paste a ZIP-321 payment link');
  const inspect = page.getByRole('button', { name: 'Inspect payment' });
  const matching = page.getByRole('heading', { name: 'Invoice matches' });
  const note = page.locator('#report-invoice-source');
  await page.getByLabel('Expected network').selectOption('test');
  await request.fill(examples.match.request);
  await page.getByRole('button', { name: 'Invoice link' }).click();
  await page
    .getByLabel('Invoice link')
    .fill(await readFile(new URL('../public/examples/invoice.txt', import.meta.url), 'utf8'));
  await inspect.click();

  await expect(matching).toBeFocused();
  await expect(matching).toHaveAttribute('aria-describedby', /\breport-invoice-source\b/);
  await expect(page.locator('.verdict').getByText(/Use an independent invoice/)).toBeVisible();
  await expect(note).toBeVisible();
  expect(
    await note.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return left >= 0 && right <= innerWidth && document.documentElement.scrollWidth <= innerWidth;
    }),
  ).toBe(true);

  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await request.fill('');
  await inspect.click();
  await expect(page.getByRole('alert')).toContainText('Paste a Zcash link');
  await expect(matching).toHaveCount(0);
  await expect(note).toHaveCount(0);
  await request.fill('not a payment link');
  await inspect.click();
  await expect(page.getByRole('alert')).toContainText('Check the payment request');
  await expect(matching).toHaveCount(0);
  await request.fill(examples.match.request);
  await inspect.click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(matching).toBeFocused();
  await expect(note).toBeVisible();

  await page.locator('[data-example="split"]').click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await expect(note).toBeVisible();
  await page.getByRole('button', { name: 'New inspection' }).click();
  await request.fill(examples.match.request);
  await inspect.click();
  await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();
  await expect(note).toHaveCount(0);
});
