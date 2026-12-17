import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

type Order = {
  id: string;
  payments: { address: string; amountZat: number; memoUtf8?: string }[];
};
const authority = new URL('../examples/cross-tool/authority/orders.json', import.meta.url);
const generatorInput = new URL('../examples/cross-tool/producer-orders.json', import.meta.url);
const artifacts = new URL('../examples/cross-tool/generated/', import.meta.url);

function zecText(n: number) {
  const digits = String(n).padStart(9, '0');
  const rest = digits.slice(-8).replace(/0+$/, '');
  return rest ? digits.slice(0, -8).concat('.', rest) : digits.slice(0, -8);
}
function sha256(input: Uint8Array) {
  return createHash('sha256').update(input).digest('hex');
}

test('offline cross-tool QR: Rust-generated normal requests and Segno PNGs match independent expected fields', async ({
  page,
  context,
}) => {
  const expectedSource = await readFile(authority);
  expect(sha256(expectedSource)).toBe(
    'f5659214ecb872187ad01176edb87c3cae5f05f67ddad42f2de67e9c8a32d1c6',
  );
  expect(sha256(await readFile(generatorInput))).toBe(
    'cf91c051d6e4f6dd82de1d5520eb9d2db4f55286e43eb4816c6b6fba0c89d754',
  );
  const ledger = JSON.parse(expectedSource.toString('utf8')) as {
    network: 'testnet';
    orders: Order[];
  };
  expect(ledger.network).toBe('testnet');
  expect(ledger.orders.map((row) => row.id)).toEqual(['QA-204', 'QA-205']);

  await context.setOffline(true);
  const networkRequests: string[] = [];
  context.on('request', (request) => {
    if (/^https?:/.test(request.url())) networkRequests.push(request.url());
  });
  for (const order of ledger.orders) {
    const png = fileURLToPath(new URL(order.id.concat('.png'), artifacts));
    const uri = (await readFile(new URL(order.id.concat('.uri.txt'), artifacts), 'ascii')).replace(
      /\n$/,
      '',
    );
    await page.goto(new URL('../release/ZecGuard.html', import.meta.url).href);
    await page.getByLabel('Expected network').selectOption('test');
    await page.getByRole('button', { name: 'QR image', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles(png);
    await expect(page.getByLabel('QR decoded')).toHaveValue(uri);
    await page.getByRole('button', { name: 'Inspect payment' }).click();
    await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Invoice matches' })).toHaveCount(0);
    const rows = page.locator('details.payment');
    await expect(rows).toHaveCount(order.payments.length);
    for (const [index, expected] of order.payments.entries()) {
      const row = rows.nth(index);
      await expect(
        row.getByText('Output index #'.concat(String(index)), { exact: true }),
      ).toBeVisible();
      await expect(row.locator('.address code')).toHaveText(expected.address);
      await expect(row.locator('summary .money')).toHaveText(
        zecText(expected.amountZat).concat(' ZEC'),
      );
      const reveal = row.getByRole('button', { name: /Show memo/ });
      if (expected.memoUtf8 === undefined) {
        await expect(reveal).toHaveCount(0);
      } else {
        await expect(row.locator('.memo-details')).toHaveCount(0);
        await reveal.click();
        const hex = Buffer.from(expected.memoUtf8, 'utf8').toString('hex');
        await expect(row.locator('.memo-details code')).toHaveText(
          hex.match(/../g)?.join(' ') ?? '',
        );
      }
    }

    const env = { ...process.env };
    delete env.NO_COLOR;
    const cli = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL('../src/cli.ts', import.meta.url)),
        '--request',
        png,
        '--network',
        'test',
      ],
      { encoding: 'utf8', env, timeout: 5000 },
    );
    expect(cli.error).toBeUndefined();
    expect(cli.stderr).toBe('');
    expect(cli.status).toBe(3);
    expect(JSON.parse(cli.stdout)).toEqual({
      schema: 'zecguard/v1',
      status: 'inspected',
      network: 'test',
      outputs: 2,
      warnings: ['MULTIPLE', 'TRANSPARENT'],
    });
  }
  expect(networkRequests).toEqual([]);
});
