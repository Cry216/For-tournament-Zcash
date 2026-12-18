import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const html = new URL('../release/ZecGuard.html', import.meta.url).href;
const sampleInvoice = new URL('../public/examples/invoice.txt', import.meta.url);

for (const [name, width, height] of [
  ['desktop', 1366, 768],
  ['phone', 390, 844],
] as const) {
  test(
    'one-click testnet examples are visible and Back keeps the draft: '.concat(name),
    async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await context.setOffline(true);
      const networkRequests: string[] = [];
      context.on('request', (request) => {
        if (/^https?:/.test(request.url())) networkRequests.push(request.url());
      });
      await page.goto(html);
      const matching = page.getByRole('button', { name: /^Matching invoice/ });
      const extra = page.getByRole('button', { name: /^Extra recipient/ });
      await expect(matching).toBeInViewport({ ratio: 1 });
      await expect(extra).toBeInViewport({ ratio: 1 });

      const draft = page.getByLabel('Paste a ZIP-321 payment link');
      const invoice = page.getByLabel('Invoice link');
      const realExample = await readFile(sampleInvoice, 'utf8');
      const expectedNetwork = page.getByLabel('Expected network');
      await expect(page.getByRole('button', { name: 'Invoice link', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await draft.fill(realExample.concat('\n'));
      await invoice.fill(realExample);
      await expectedNetwork.selectOption('main');
      await extra.focus();
      await extra.press('Enter');
      await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeInViewport();
      await expect(page.locator('.metrics .money')).toHaveText(['0.05 ZEC', '0.05 ZEC']);

      await page.getByRole('button', { name: 'Back to my inputs' }).click();
      await expect(extra).toBeFocused();
      await expect(draft).toHaveValue(realExample.concat('\n'));
      await expect(invoice).toHaveValue(realExample);
      await expect(expectedNetwork).toHaveValue('main');
      await matching.click();
      await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeInViewport();
      await expect(page.locator('#report-memo-status')).toHaveText('Memo matches');
      await expect(page.locator('.memo-details')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(networkRequests).toEqual([]);
    },
  );
}

test('invoice guidance makes an unavailable comparison clear', async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(html);
  const draft = page.getByLabel('Paste a ZIP-321 payment link');
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  await expect(page.getByText(/With no invoice, this only decodes the request/)).toBeVisible();
  const uri = await readFile(sampleInvoice, 'utf8');
  await draft.fill(uri);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();
  await expect(page.locator('#report-memo-status')).toHaveCount(0);

  await page.getByRole('button', { name: 'Add an invoice' }).click();
  await expect(page.getByLabel('Invoice link')).toBeFocused();
  await page.getByLabel('Invoice link').fill(uri);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Independent invoice needed' })).toHaveAttribute(
    'aria-describedby',
    /\breport-identical-inputs\b/,
  );
  await expect(page.locator('.verdict')).toContainText('The links are identical');
  await expect(page.locator('.summary.inspected.source-caution')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toHaveCount(0);
  await expect(page.getByText('Invoice total', { exact: true })).toHaveCount(0);
  await expect(page.locator('.memo-details')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const report = await download;
  expect(JSON.parse(await readFile(await report.path(), 'utf8'))).toEqual({
    schema: 'zecguard/v1',
    status: 'inspected',
    network: 'test',
    outputs: 1,
    warnings: ['IDENTICAL_INPUTS'],
  });
  await page.getByRole('button', { name: 'Replace invoice' }).click();
  await expect(page.getByLabel('Invoice link')).toBeFocused();
});

test('manual and URI modes retain separate inputs; memo status does not reveal content', async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.goto(html);
  const uri = await readFile(sampleInvoice, 'utf8');
  const recipient = uri.slice(6).split('?')[0] ?? '';
  const knownMemo = 'Ordinary alternate QA note';
  const invoice = page.getByLabel('Invoice link');
  const draft = page.getByLabel('Paste a ZIP-321 payment link');
  const manual = page.getByRole('button', { name: 'Enter details' });
  const link = page.getByRole('button', { name: 'Invoice link', exact: true });
  const submit = page.getByRole('button', { name: 'Inspect payment' });
  await draft.fill(uri);
  await invoice.fill(uri);
  await manual.click();
  await page.getByLabel('Recipient address').fill(recipient);
  await page.getByLabel('Amount').fill('0.05');
  await page.getByLabel('Memo', { exact: true }).fill(knownMemo);
  await page.getByRole('button', { name: /^Matching invoice/ }).click();
  await page.getByRole('button', { name: 'Back to my inputs' }).click();
  await expect(manual).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Recipient address')).toHaveValue(recipient);
  await expect(page.getByLabel('Amount')).toHaveValue('0.05');
  await expect(page.getByLabel('Memo', { exact: true })).toHaveValue(knownMemo);
  await link.click();
  await expect(invoice).toHaveValue(uri);
  await manual.click();
  await expect(page.getByLabel('Memo', { exact: true })).toHaveValue(knownMemo);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Invoice mismatch' })).toBeVisible();
  await expect(page.locator('#report-memo-status')).toHaveText('Memo differs');
  await expect(page.locator('.diff-row')).toHaveCount(1);
  await expect(page.getByText(knownMemo, { exact: true })).toHaveCount(0);
  await expect(page.locator('.memo-details')).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await expect(draft).toBeFocused();
  await draft.fill('zcash:'.concat(recipient, '?amount=0.05'));
  await page.getByLabel('Memo', { exact: true }).fill('');
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Invoice matches' })).toBeVisible();
  await expect(page.locator('#report-memo-status')).toHaveCount(0);
});
