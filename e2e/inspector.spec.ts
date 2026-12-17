import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { examples } from '../src/examples.ts';

const address = examples.match.invoice.slice(6).split('?')[0] as string;
const file = (name: string) =>
  fileURLToPath(new URL(`../public/examples/${name}`, import.meta.url));
const payment = (page: Page) => page.getByLabel('Paste a ZIP-321 payment link');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const submit = (page: Page) => button(page, 'Inspect payment').click();

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('equal total with a second recipient fails, exposes both differences and exports only metadata', async ({
  page,
}) => {
  await page.locator('[data-example="split"]').click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeFocused();
  await expect(page.locator('.metrics .money')).toHaveText(['0.05 ZEC', '0.05 ZEC']);
  await expect(page.locator('.diff-row')).toHaveCount(2);
  await expect(page.locator('.diff-row').first()).toContainText('0.04 ZEC');
  await expect(page.locator('.diff-row').last()).toContainText('Extra recipient');
  await expect(page.locator('.diff-row').last()).toContainText('0.01 ZEC');
  await expect(page.locator('details.payment')).toHaveCount(2);
  await expect(page.getByText('INV-042')).toHaveCount(0);
  await page.getByRole('button', { name: /Show memo/ }).click();
  await expect(page.getByText('INV-042')).toBeVisible();
  const ready = page.waitForEvent('download');
  await button(page, 'Export JSON').click();
  const report = await ready;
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
  await button(page, 'New inspection').click();
  await expect(payment(page)).toHaveValue('');
  await expect(page.getByLabel('Recipient address')).toHaveValue('');
});

test('manual invoice compares the memo and a single zatoshi. A missing reference never matches', async ({
  page,
}) => {
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('Paste a Zcash link');
  await payment(page).fill(examples.match.request);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();
  await button(page, 'Add an invoice').click();
  await expect(page.getByLabel('Recipient address')).toBeFocused();
  await page.getByLabel('Recipient address').fill(address);
  await page.getByPlaceholder('0.00').fill('0.05');
  await page.getByPlaceholder('Optional text').fill('INV-042');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  await button(page, 'Edit inputs').click();
  await page.getByPlaceholder('0.00').fill('0.05000001');
  await page.getByPlaceholder('Optional text').fill('INV-043');
  await submit(page);
  await expect(page.locator('.diff-row')).toHaveCount(2);
  await expect(page.locator('.diff-row').first()).toContainText('0.05000001');
  await expect(page.locator('.diff-row').last()).toContainText('Memo');
  await expect(page.getByText('INV-043')).toHaveCount(0);
});

test('a multiline paste in any single line field must never silently join the lines', async ({
  page,
}) => {
  await payment(page).fill(examples.match.request);
  for (const field of [
    page.getByPlaceholder('0.00'),
    page.getByLabel('Recipient address'),
    page.getByPlaceholder('Optional text'),
  ]) {
    await field.evaluate((input) => {
      const data = new DataTransfer();
      data.setData('text/plain', '0.0\r\n5');
      const event = new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      });
      if (input.dispatchEvent(event)) throw new Error('Unsafe multiline paste was not cancelled');
    });
    await expect(page.getByRole('alert')).toContainText('single line');
    await expect(field).toHaveValue('');
  }
});

test('rejects duplicate parameters, wrong network and malformed reference with a usable recovery path', async ({
  page,
}) => {
  const alert = page.getByRole('alert');
  await payment(page).fill(`${examples.match.request}&amount=0.05`);
  await submit(page);
  await expect(alert).toContainText('same parameter twice');
  await payment(page).fill(examples.match.request);
  await page.getByLabel('Expected network').selectOption('main');
  await submit(page);
  await expect(alert).toContainText('network');
  await page.getByLabel('Expected network').selectOption('test');
  await button(page, 'Invoice link').click();
  await page.getByLabel('Invoice link').fill(`zcash:${address}`);
  await submit(page);
  await expect(alert).toContainText('trusted invoice');
  await page.getByLabel('Invoice link').fill(examples.match.invoice);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
});

test('identical input strings remind the user to check the independent source', async ({
  page,
}) => {
  await payment(page).fill(examples.match.invoice);
  await button(page, 'Invoice link').click();
  await page.getByLabel('Invoice link').fill(examples.match.invoice);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  await expect(page.locator('.review-notes')).toContainText('identical');
});

test('the offline production app reads real PNG and JPEG without network or persistent storage', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 128));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const jpeg = await page.evaluate(
    async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      return canvas.toDataURL('image/jpeg', 0.9).slice('data:image/jpeg;base64,'.length);
    },
    (await readFile(file('match.png'))).toString('base64'),
  );
  const requests: string[] = [];
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url());
  });
  await context.setOffline(true);
  await button(page, 'QR image').click();
  await page.locator('input[type="file"]').setInputFiles(file('split.png'));
  await expect(page.getByLabel('QR decoded')).toHaveValue(examples.split.request);
  await button(page, 'Invoice link').click();
  await page.getByLabel('Invoice link').fill(await readFile(file('invoice.txt'), 'utf8'));
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await button(page, 'Edit inputs').click();
  await button(page, 'Remove image').click();
  const bytes = Buffer.from(jpeg, 'base64');
  for (const buffer of [Buffer.concat([bytes, bytes]), bytes.subarray(0, -2)]) {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'ambiguous.jpg',
      mimeType: 'image/jpeg',
      buffer,
    });
    await expect(page.getByRole('alert')).toContainText('static PNG or JPEG');
    await expect(page.getByLabel('QR decoded')).toHaveCount(0);
  }
  await page.locator('input[type="file"]').setInputFiles({
    name: 'order.jpg',
    mimeType: 'image/jpeg',
    buffer: bytes,
  });
  await expect(page.getByLabel('QR decoded')).toHaveValue(examples.match.request);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  expect(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      document.cookie,
      await indexedDB.databases(),
    ]),
  ).toEqual([0, 0, '', []]);
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('failed upload recovers. Switching input during an image read discards the old QR', async ({
  page,
}) => {
  await button(page, 'QR image').click();
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: 'bad.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg onload="alert(1)"/>'),
  });
  await expect(page.getByRole('alert')).toContainText('static PNG or JPEG');
  await input.evaluate(
    (element, data) => {
      const list = new DataTransfer();
      list.items.add(
        new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], 'split.png', {
          type: 'image/png',
        }),
      );
      (element as HTMLInputElement).files = list.files;
      element.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector<HTMLButtonElement>('.segments button')?.click();
    },
    (await readFile(file('split.png'))).toString('base64'),
  );
  await payment(page).fill(examples.match.request);
  await submit(page);
  await expect(page.locator('details.payment')).toHaveCount(1);
  await button(page, 'Edit inputs').click();
  await expect(payment(page)).toHaveValue(examples.match.request);
});

test('rendered parameters are inert and Unicode controls are visible', async ({ page }) => {
  const raw = '<img src="https://example.invalid/a" onerror="alert(1)">';
  await payment(page).fill(
    `${examples.match.request}&label=${encodeURIComponent(raw)}&message=A%E2%80%AEB`,
  );
  await submit(page);
  await expect(page.getByText(raw, { exact: true })).toBeVisible();
  await expect(page.locator('.payments img')).toHaveCount(0);
  await expect(page.locator('.payments')).toContainText('A[U+202E]B');
  await expect(page.locator('.review-notes')).toContainText('invisible characters');
});

test('dialogs, themes and navigation are keyboard-accessible and localized at narrow widths', async ({
  page,
}) => {
  await button(page, 'Guide').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, 'Guide')).toBeFocused();
  await button(page, 'Toggle color theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  };
  for (const [language, width] of [
    ['ru', 320],
    ['kk', 390],
    ['en', 768],
  ] as const) {
    await page.setViewportSize({ width, height: 820 });
    await page.locator('.lang select').selectOption(language);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await fits();
    await page.locator('[data-example="split"]').click();
    await expect(page.locator('.diff-row')).toHaveCount(2);
    await fits();
    await page.locator('.nav button').last().click();
    await expect(page.locator('.files a')).toHaveCount(4);
    await fits();
    await page.locator('.nav button').first().click();
    await page.locator('.result-actions button').click();
  }
});
