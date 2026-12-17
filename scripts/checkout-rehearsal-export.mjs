import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const [destination, ...extra] = process.argv.slice(2);
if (!destination || extra.length)
  throw new Error('Usage: node scripts/checkout-rehearsal-export.mjs <reference-output-folder>');
const out = resolve(destination);
const ledger = JSON.parse(
  await readFile(
    new URL('../examples/staging-checkout/order-ledger/orders.json', import.meta.url),
    'utf8',
  ),
);
if (
  ledger.schema !== 'staging-order-ledger/v1' ||
  ledger.network !== 'testnet' ||
  ledger.currency !== 'TZEC'
) {
  throw new Error('This reference exporter accepts only the frozen staging ledger');
}

function amountFromZatoshi(zatoshi) {
  if (!Number.isSafeInteger(zatoshi) || zatoshi <= 0) throw new Error('Expected integer zatoshi');
  const unit = 100_000_000n;
  const n = BigInt(zatoshi);
  const whole = (n / unit).toString();
  const fraction = (n % unit).toString().padStart(8, '0').replace(/0+$/, '');
  return fraction ? whole.concat('.', fraction) : whole;
}

await mkdir(out, { recursive: true });
for (const entry of ledger.orders) {
  if (
    !/^QA-[0-9]{3}$/.test(entry.id) ||
    !/^ztestsapling1[a-z0-9]+$/.test(entry.receiver) ||
    Object.hasOwn(entry, 'memo')
  ) {
    throw new Error('Invalid reference order for the no-memo staging rehearsal');
  }
  // Reference side: independently export only address and integer amount from
  // the ledger. No checkout catalog, QR image, decode result or ZecGuard code.
  const expected = ['zcash:', entry.receiver, '?amount=', amountFromZatoshi(entry.amountZat)].join(
    '',
  );
  await writeFile(join(out, entry.id.concat('.txt')), expected.concat('\n'));
}
