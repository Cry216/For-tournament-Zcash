import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const html = new URL('../release/ZecGuard.html', import.meta.url).href;
const sampleInvoice = new URL('../public/examples/invoice.txt', import.meta.url);

for (const [name, width, height] of [
  ['desktop', 1366, 768],
  ['phone', 390, 844],
] as const) {
  test(
    'first viewport links to testnet examples without changing input: '.concat(name),
    async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await context.setOffline(true);
      const networkRequests: string[] = [];
      context.on('request', (request) => {
        if (/^https?:/.test(request.url())) networkRequests.push(request.url());
      });
      await page.goto(html);
      const cta = page.getByRole('link', { name: 'Try testnet examples' });
      await expect(cta).toBeInViewport({ ratio: 1 });
      const draft = page.getByLabel('Paste a ZIP-321 payment link');
      const realExample = await readFile(sampleInvoice, 'utf8');
      await draft.fill(realExample);
      await cta.focus();
      await cta.press('Enter');
      await expect(page.getByRole('heading', { name: 'Try an example' })).toBeFocused();
      await expect(draft).toHaveValue(realExample);
      await expect(page.getByRole('heading', { name: 'Invoice matches' })).toHaveCount(0);
      await page.getByRole('button', { name: /^Extra recipient/ }).click();
      await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeInViewport();
      await expect(page.locator('.metrics .money')).toHaveText(['0.05 ZEC', '0.05 ZEC']);
      await page.getByRole('button', { name: /^Matching invoice/ }).click();
      await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeInViewport();
      await expect(page.locator('.memo-details')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(networkRequests).toEqual([]);
    },
  );
}

test('invoice guidance preserves decode-only and surfaces the identical-URI source caution', async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.goto(html);
  const draft = page.getByLabel('Paste a ZIP-321 payment link');
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  await expect(page.getByText(/With no invoice, this only decodes the request/)).toBeVisible();
  const uri = await readFile(sampleInvoice, 'utf8');
  await draft.fill(uri);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();

  await page.getByRole('button', { name: 'Add an invoice' }).click();
  await expect(page.getByLabel('Recipient address')).toBeFocused();
  await page.getByRole('button', { name: 'Invoice link', exact: true }).click();
  await page.getByLabel('Invoice link').fill(uri);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toHaveAttribute(
    'aria-describedby',
    /\breport-identical-inputs\b/,
  );
  await expect(page.locator('.verdict')).toContainText('The links are identical');
  await expect(page.locator('.summary.source-caution')).toBeVisible();
  await expect(page.locator('.memo-details')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const report = await download;
  expect(JSON.parse(await readFile(await report.path(), 'utf8'))).toEqual({
    schema: 'zecguard/v1',
    status: 'match',
    network: 'test',
    outputs: 1,
    warnings: ['IDENTICAL_INPUTS'],
    expectedOutputs: 1,
    differences: [],
  });
});
