import { expect, test } from '@playwright/test';
import { examples } from '../src/examples.ts';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter details', exact: true }).click();
  await page.getByLabel('Paste a ZIP-321 payment link').fill(examples.match.request);
  await page
    .getByLabel('Recipient address')
    .fill(examples.match.invoice.slice(6).split('?')[0] as string);
  await page.getByPlaceholder('0.00').fill('0.05');
  await page.getByPlaceholder('Optional text').fill('INV-042');
});
test('replacing an existing amount with a multiline paste cannot leave a stale green verdict', async ({
  page,
}) => {
  const inspect = page.getByRole('button', { name: 'Inspect payment' });
  await inspect.click();
  await expect(page.getByText('Invoice matches')).toBeVisible();
  await page.getByRole('button', { name: 'Edit inputs' }).click();
  const amount = page.getByPlaceholder('0.00');
  await page.evaluate(() => navigator.clipboard.writeText('0.50\n'));
  await amount.selectText();
  await amount.press('ControlOrMeta+v');
  await expect(page.getByRole('alert')).toContainText('single line');
  await page.getByLabel('Expected network').selectOption('test');
  await expect(inspect).toBeDisabled();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await amount.press('Enter');
  await expect(page.getByText('Invoice matches')).toHaveCount(0);
  await amount.fill('0.50');
  await inspect.click();
  await expect(page.getByText('Invoice mismatch')).toBeVisible();
});
test('Paste button on an empty clipboard clears the old request and cannot verify it', async ({
  page,
}) => {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.getByRole('button', { name: 'Paste', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Clipboard unavailable');
  await expect(page.getByLabel('Paste a ZIP-321 payment link')).toHaveValue('');
  await page.getByRole('button', { name: 'Inspect payment' }).click();
  await expect(page.getByText('Invoice matches')).toHaveCount(0);
  await page.evaluate((value) => navigator.clipboard.writeText(value), examples.split.request);
  await page.getByRole('button', { name: 'Paste', exact: true }).click();
  await expect(page.getByLabel('Paste a ZIP-321 payment link')).toHaveValue(examples.split.request);
  await page.getByRole('button', { name: 'Inspect payment' }).click();
  await expect(page.getByText('Invoice mismatch')).toBeVisible();
});
