import { type SpawnSyncReturns, spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Locator, test } from '@playwright/test';

const fixture = (name: string) => new URL(`../public/examples/${name}`, import.meta.url);
const html = new URL('../release/ZecGuard.html', import.meta.url).href;
const invoice = await readFile(fixture('invoice.txt'), 'utf8');
const request = await readFile(fixture('match.txt'), 'utf8');

async function textTransfer(field: Locator, text: string, mode: 'paste' | 'drop') {
  return field.evaluate(
    (element: HTMLTextAreaElement | HTMLInputElement, { text, mode }) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const options = { bubbles: true, cancelable: true };
      const event =
        mode === 'paste'
          ? new ClipboardEvent('paste', { ...options, clipboardData: data })
          : new DragEvent('drop', { ...options, dataTransfer: data });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    },
    { text, mode },
  );
}

test.beforeEach(async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(html);
  await page.getByLabel('Expected network').selectOption('test');
});

test('portable submit handles one HTML textarea terminator and preserves required invoice diagnostics', async ({
  page,
}) => {
  const candidate = page.getByLabel('Paste a ZIP-321 payment link');
  const expected = page.getByLabel('Invoice link');
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  const matched = page.getByRole('heading', { name: 'Invoice matches' });
  await page.getByRole('button', { name: 'Invoice link' }).click();
  await candidate.fill(`${request}\r\n`);
  await expected.fill(`${invoice}\n`);
  await expect(candidate).toHaveValue(`${request}\n`); // HTML textarea DOM CRLF normalization.
  await submit.click();
  await expect(matched).toBeVisible();
  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await expect(candidate).toBeFocused();
  for (const invalid of ['\n', ' ', `${invoice}\n\n`]) {
    await expected.fill(invalid);
    await submit.click();
    await expect(page.getByRole('alert')).toContainText('Check the trusted invoice');
    await expect(matched).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Request decoded' })).toHaveCount(0);
  }
  await expected.fill(invoice.split('?')[0] ?? '');
  await submit.click();
  await expect(page.getByRole('alert').locator('code')).toHaveText('amount');
  await expect(matched).toHaveCount(0);
  await expected.fill(invoice);
  await submit.click();
  await expect(matched).toBeVisible();
});

test('portable clipboard event and drop replace selected URI text and never join manual or two URI lines', async ({
  page,
}) => {
  const candidate = page.getByLabel('Paste a ZIP-321 payment link');
  const expected = page.getByLabel('Invoice link');
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  const matched = page.getByRole('heading', { name: 'Invoice matches' });
  await page.getByRole('button', { name: 'Invoice link' }).click();

  await candidate.fill('old entry');
  await candidate.selectText();
  expect(await textTransfer(candidate, `${request}\r\n`, 'paste')).toBe(true);
  await expect(candidate).toHaveValue(request);
  await expect
    .poll(() => candidate.evaluate((element: HTMLTextAreaElement) => element.selectionStart))
    .toBe(request.length);

  await expected.fill('old invoice');
  await expected.selectText();
  expect(await textTransfer(expected, `${invoice}\n`, 'drop')).toBe(true);
  await expect(expected).toHaveValue(invoice);
  await submit.click();
  await expect(matched).toBeVisible();
  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await expect(candidate).toBeFocused();

  await expected.selectText();
  expect(await textTransfer(expected, `${invoice}\r\n${invoice}`, 'paste')).toBe(true);
  await expect(expected).toHaveValue(`${invoice}\n${invoice}`);
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Check the trusted invoice');
  await expect(matched).toHaveCount(0);

  await expected.selectText();
  expect(await textTransfer(expected, '\r\n', 'paste')).toBe(true);
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Check the trusted invoice');
  await expect(page.getByRole('heading', { name: 'Request decoded' })).toHaveCount(0);

  await candidate.selectText();
  expect(await textTransfer(candidate, `${request}\n${request}`, 'drop')).toBe(true);
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Check the payment request');
  await expect(matched).toHaveCount(0);
  await candidate.selectText();
  expect(await textTransfer(candidate, `${request}\n`, 'paste')).toBe(true);
  await expected.fill(invoice);
  await submit.click();
  await expect(matched).toBeVisible();
  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await expect(candidate).toBeFocused();

  await page.getByRole('button', { name: 'Enter details' }).click();
  const amount = page.getByLabel('Amount');
  await amount.fill('0.05');
  await amount.selectText();
  expect(await textTransfer(amount, '0.05\n', 'paste')).toBe(true);
  await expect(amount).toHaveValue('');
  await expect(submit).toBeDisabled();
});

test('native keyboard paste and Paste button accept a clipboard URI with one final line ending', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const field = page.getByLabel('Paste a ZIP-321 payment link');
  const withEnding = request.concat('\r\n');
  await page.evaluate((text) => navigator.clipboard.writeText(text), withEnding);
  try {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(withEnding);
    await field.fill('old request');
    await field.selectText();
    await field.press('ControlOrMeta+v');
    await expect(field).toHaveValue(request);
    await field.fill('old request');
    await page.getByRole('button', { name: 'Paste', exact: true }).click();
    await expect(field).toHaveValue(request);
    await page.getByRole('button', { name: 'Invoice link' }).click();
    await page.getByLabel('Invoice link').fill(invoice);
    await page.getByRole('button', { name: 'Inspect payment' }).click();
    await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  } finally {
    await page.evaluate(() => navigator.clipboard.writeText(''));
  }
});

test('ordinary JPEG of a shipped image is rejected consistently; its opaque PNG still works', async ({
  page,
}, info) => {
  const bytes = await readFile(fixture('match.png'));
  // Ordinary format conversion of exactly the existing QR; no new codes or payloads.
  const converted = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, bytes.toString('base64'));
  expect(converted).toBeTruthy();
  const jpeg = Buffer.from(converted ?? '', 'base64');
  expect(jpeg.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  const misleadingPngName = info.outputPath('ordinary screenshot.png');
  await writeFile(misleadingPngName, jpeg);
  const env = { ...process.env };
  delete env.NO_COLOR; // Playwright also sets FORCE_COLOR; Node warns when both are present.
  const cli = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('../src/cli.ts', import.meta.url)),
      '--request',
      misleadingPngName,
      '--invoice',
      fileURLToPath(fixture('invoice.txt')),
      '--network',
      'test',
    ],
    { encoding: 'utf8', timeout: 5000, env },
  );
  assertCliJpegRejection(cli);
  await page.getByRole('button', { name: 'QR image' }).click();
  const upload = page.locator('input[type=file]');
  await expect(upload).toHaveAttribute('accept', '.png,image/png');
  await upload.setInputFiles(misleadingPngName);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Export the image as PNG');
  const language = page.locator('.lang select');
  await language.selectOption('ru');
  await expect(alert).toContainText('Сохрани изображение в PNG');
  await language.selectOption('kk');
  await expect(alert).toContainText('Суретті PNG пішімінде сақтап');
  await language.selectOption('en');
  await expect(page.getByLabel('QR decoded')).toHaveCount(0);
  await upload.setInputFiles(fileURLToPath(fixture('match.png')));
  await expect(page.getByLabel('QR decoded')).toHaveValue(request);
  await page.getByRole('button', { name: 'Invoice link' }).click();
  await page.getByLabel('Invoice link').fill(invoice);
  await page.getByRole('button', { name: 'Inspect payment' }).click();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
});

function assertCliJpegRejection(result: SpawnSyncReturns<string>) {
  expect(result.error).toBeUndefined();
  expect(result.stderr).toBe('');
  expect(result.status).toBe(2);
  expect(JSON.parse(result.stdout)).toEqual({
    schema: 'zecguard/v1',
    status: 'invalid',
    error: 'IMAGE_PNG_ONLY',
  });
}
