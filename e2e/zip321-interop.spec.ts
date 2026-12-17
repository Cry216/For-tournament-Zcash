import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

type ExpectedPayment = {
  index: number;
  address: string;
  amountZat: number | null;
  memoBase64: string | null;
  message: string | null;
};
type SpecVector = {
  name: string;
  network: 'test' | 'regtest';
  uri: string;
  payments: ExpectedPayment[];
};

const vectors = JSON.parse(
  await readFile(new URL('../tests/vectors/valid/spec-examples.json', import.meta.url), 'utf8'),
) as SpecVector[];

function zecFromZatoshi(zatoshi: number): string {
  const digits = String(zatoshi).padStart(9, '0');
  const fraction = digits.slice(-8).replace(/0+$/, '');
  return fraction ? digits.slice(0, -8).concat('.', fraction) : digits.slice(0, -8);
}

for (const [name, warnings] of [
  ['spec_valid_single_sapling_amount_memo_message', []],
  ['spec_valid_multi_recipient', ['MULTIPLE', 'TRANSPARENT']],
] as const) {
  test(`ZIP-321 external fixture: ${name}`, async ({ page, context }, info) => {
    const vector = vectors.find((item) => item.name === name);
    if (vector?.network !== 'test') throw new Error('Expected pinned testnet vector');
    await context.setOffline(true);
    await page.goto(new URL('../release/ZecGuard.html', import.meta.url).href);
    await page.getByLabel('Expected network').selectOption('test');
    await page.getByLabel('Paste a ZIP-321 payment link').fill(vector.uri);
    await page.getByRole('button', { name: 'Inspect payment' }).click();

    await expect(page.getByRole('heading', { name: 'Request decoded' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Invoice matches' })).toHaveCount(0);
    await expect(
      page.locator('.metrics > div').filter({ has: page.getByText('Network', { exact: true }) }),
    ).toHaveText(/^\s*Network\s*Testnet\s*$/);
    const payments = page.locator('details.payment');
    await expect(payments).toHaveCount(vector.payments.length);
    for (const [i, expected] of vector.payments.entries()) {
      if (expected.amountZat === null || !Number.isSafeInteger(expected.amountZat)) {
        throw new Error('Expected an exact published zatoshi amount');
      }
      const payment = payments.nth(i);
      await expect(
        payment.getByText('Output index #'.concat(String(expected.index)), { exact: true }),
      ).toBeVisible();
      await expect(payment.locator('.address code')).toHaveText(expected.address);
      await expect(payment.locator('summary .money')).toHaveText(
        zecFromZatoshi(expected.amountZat).concat(' ZEC'),
      );
      const revealMemo = payment.getByRole('button', { name: /Show memo/ });
      if (expected.memoBase64 === null) {
        await expect(revealMemo).toHaveCount(0);
      } else {
        await revealMemo.click();
        const hex = Buffer.from(expected.memoBase64, 'base64url').toString('hex');
        await expect(payment.locator('.memo-details code')).toHaveText(
          hex.match(/../g)?.join(' ') ?? '∅',
        );
      }
      if (expected.message !== null)
        await expect(payment.getByText(expected.message, { exact: true })).toBeVisible();
    }

    const requestFile = info.outputPath('published-testnet-vector.txt');
    await writeFile(requestFile, vector.uri);
    const env = { ...process.env };
    delete env.NO_COLOR;
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL('../src/cli.ts', import.meta.url)),
        '--request',
        requestFile,
        '--network',
        'test',
      ],
      { encoding: 'utf8', timeout: 5000, env },
    );
    expect(result.error).toBeUndefined();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(3);
    expect(JSON.parse(result.stdout)).toEqual({
      schema: 'zecguard/v1',
      status: 'inspected',
      network: 'test',
      outputs: vector.payments.length,
      warnings,
    });
  });
}
