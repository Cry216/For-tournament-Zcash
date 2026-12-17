import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspect, type Options, redact } from '../src/core/inspect.ts';

const a =
  'ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez';
const b =
  'ztestsapling1n65uaftvs2g7075q2x2a04shfk066u3lldzxsrprfrqtzxnhc9ps73v4lhx4l9yfxj46sl0q90k';
const t = 'tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU';
const ua =
  'u1l8xunezsvhq8fgzfl7404m450nwnd76zshscn6nfys7vyz2ywyh4cc5daaq0c7q2su5lqfh23sp7fkf3kt27ve5948mzpfdvckzaect2jtte308mkwlycj2u0eac077wu70vqcetkxf';
const single = `zcash:${a}?amount=0.05`;
const split = `zcash:${a}?amount=0.04&address.9=${t}&amount.9=0.01`;
const ref = { invoice: single };
function invalid(uri: string, code: string, options?: Options, source = 'request') {
  const result = inspect(uri, options);
  assert.equal(result.status, 'invalid');
  assert.equal(result.issue.code, code);
  assert.equal(result.issue.source, source);
}

test('a valid but unreferenced request never earns an invoice match', () => {
  assert.equal(inspect(single).status, 'inspected');
  const result = inspect(`zcash:${t}`);
  assert.equal(result.status, 'inspected');
  assert.equal(result.request.network, 'test-or-regtest');
  assert.equal(result.request.total, undefined);
  assert.ok(result.warnings.includes('AMOUNT_OPEN'));
  assert.ok(result.warnings.includes('TRANSPARENT'));
});

test('wallet interop policy rejects JS-only syntax on either side, without folding addresses', () => {
  for (const raw of [
    single.replace('amount', 'AMOUNT'),
    single.replace('zcash:', 'ZCASH:'),
    `${single}&Memo=YQ`,
    `${single}&`,
    `${single}&&label=X`,
    single.replace('?', '?&'),
    `${single}&future`,
  ]) {
    invalid(raw, 'WALLET_SYNTAX', ref);
    invalid(single, 'WALLET_SYNTAX', { invoice: raw }, 'invoice');
  }
  assert.equal(inspect(single.replace(a, a.toUpperCase()), ref).status, 'match');
  assert.equal(inspect(`zcash:${a}?`).status, 'inspected');
});

test('equivalent decimals, indexed form and parameter order match; a single zatoshi differs', () => {
  assert.equal(
    inspect(`zcash:?amount.7=000.05000000&address.7=${a.toUpperCase()}`, ref).status,
    'match',
  );
  const result = inspect(`${single}000001`, ref);
  assert.equal(result.status, 'mismatch');
  assert.equal(result.request.total, 5000001n);
  assert.deepEqual(
    result.diffs.map((d) => d.kind),
    ['amount'],
  );
  const noValue = inspect(`zcash:${a}`, ref);
  assert.equal(noValue.status, 'mismatch');
  assert.deepEqual(
    noValue.diffs.map((d) => d.kind),
    ['amount'],
  );
});

test('an unchanged total cannot hide an added payment or a substituted address', () => {
  const result = inspect(split, ref);
  assert.equal(result.status, 'mismatch');
  assert.equal(result.request.total, result.invoice.total);
  assert.equal(result.request.outputs[1]?.index, 9);
  assert.deepEqual(result.diffs.map((d) => d.kind).sort(), ['amount', 'extra']);
  assert.deepEqual(result.warnings.sort(), ['MULTIPLE', 'TRANSPARENT']);
  const swapped = inspect(single.replace(a, b), ref);
  assert.equal(swapped.status, 'mismatch');
  assert.deepEqual(
    swapped.diffs.map((d) => d.kind),
    ['address'],
  );
  const missing = inspect(single, { invoice: split });
  assert.equal(missing.status, 'mismatch');
  assert.ok(missing.diffs.some((d) => d.kind === 'missing'));
});

test('output comparisons are unordered, one-to-one, and preserve duplicate multiplicity', () => {
  const two = `${single}&address.5=${a}&amount.5=0.07`;
  const reordered = `zcash:?address.2=${a}&amount.2=0.07&address.1=${a}&amount.1=0.05`;
  assert.equal(inspect(two, { invoice: reordered }).status, 'match');
  assert.equal(inspect(two, { invoice: two.replace('0.07', '0.05') }).status, 'mismatch');
  const changed = inspect(reordered, ref);
  assert.equal(changed.status, 'mismatch');
  assert.deepEqual(changed.diffs, [{ kind: 'extra', actual: 2 }]);
  assert.equal(inspect(`${single}&address.2=${a}&amount.2=0`, ref).status, 'mismatch');
});

test('manual invoices are structured fields, not fragments to concatenate into a URI', () => {
  const data = { address: a, amount: '0.05' };
  assert.equal(inspect(single, { invoice: data }).status, 'match');
  invalid(single, 'INVALID_ADDRESS', { invoice: { ...data, address: `${a}?amount=3` } }, 'invoice');
  invalid(single, 'INVALID_AMOUNT', { invoice: { ...data, amount: '0.05&memo=QQ' } }, 'invoice');
  invalid(single, 'INVALID_AMOUNT', { invoice: { ...data, amount: '' } }, 'invoice');
  invalid(single, 'INVOICE_AMOUNT_REQUIRED', { invoice: `zcash:${a}` }, 'invoice');
  invalid(single, 'INVALID_URI', { invoice: '' }, 'invoice');
});

test('memo bytes, presence, invisible padding, text fields and extra parameters are compared', () => {
  const text = 'Кофе ☕';
  const memo = Buffer.from(text).toString('base64url');
  const request = `${single}&memo=${memo}`;
  assert.equal(
    inspect(request, { invoice: { address: a, amount: '0.050', memo: text } }).status,
    'match',
  );
  for (const other of [
    single,
    `${single}&memo=`,
    `${single}&memo=QQ`,
    `${single}&memo=${Buffer.from(`${text}\0`).toString('base64url')}`,
  ]) {
    const r = inspect(request, { invoice: other });
    assert.equal(r.status, 'mismatch');
    assert.deepEqual(
      r.diffs.map((d) => d.kind),
      ['memo'],
    );
  }
  assert.equal(inspect(`${single}&memo=`, ref).status, 'mismatch');
  assert.equal(inspect(`${single}&memo=_w`, { invoice: `${single}&memo=_g` }).status, 'mismatch');
  for (const suffix of ['&label=Other', '&message=Other', '&future=Other']) {
    assert.equal(inspect(single + suffix, ref).status, 'mismatch');
  }
  assert.equal(
    inspect(`${single}&foo=a&bar=b`, { invoice: `${single}&bar=b&foo=a` }).status,
    'match',
  );
});

test('address networks, checksum, mixed network and ambiguous transparent development address', () => {
  invalid(single, 'WRONG_NETWORK', { network: 'main' });
  invalid(`${single.slice(0, -13)}q?amount=0.05`, 'INVALID_ADDRESS');
  invalid(`${single}&address.1=${ua}`, 'WRONG_NETWORK');
  const main = inspect(`zcash:${ua}?amount=1`);
  assert.equal(main.status, 'inspected');
  assert.equal(main.request.network, 'main');
  assert.equal(main.request.outputs[0]?.addressInfo.kind, 'unified');
  assert.ok(main.warnings.includes('TRANSPARENT_FALLBACK'));
  assert.ok(!main.warnings.includes('TRANSPARENT'));
  assert.equal(inspect(`zcash:${t}`, { network: 'regtest' }).status, 'inspected');
  const diffNet = inspect(single, { invoice: `zcash:${ua}?amount=0.05` });
  assert.equal(diffNet.status, 'mismatch');
  assert.ok(diffNet.diffs.some((d) => d.kind === 'network'));
});

test('the output limit never truncates a batch to an apparently valid subset', () => {
  const batch =
    'zcash:?' +
    Array.from({ length: 128 }, (_, i) => `address.${i + 1}=${t}&amount.${i + 1}=0.1`).join('&');
  const r = inspect(batch);
  assert.equal(r.status, 'inspected');
  assert.equal(r.request.outputs.length, 128);
  invalid(`${batch}&address.129=${t}&amount.129=0.1`, 'INPUT_TOO_LARGE', { invoice: batch });
});

test('reject malformed, duplicate, ambiguous, huge, and mixed-value inputs', () => {
  invalid('https://shop.test/checkout', 'INVALID_URI');
  invalid(`zcash://${a}`, 'INVALID_URI');
  invalid(`${single}&amount=0.05`, 'DUPLICATE_PARAM');
  invalid(`${single}&amount.1=0.01`, 'MISSING_ADDRESS');
  invalid(`${single}&req-extra=x`, 'UNSUPPORTED_REQUIRED_PARAM');
  invalid(`${single}&memo=QQ==`, 'INVALID_MEMO');
  invalid(`${single}&memo=QR`, 'INVALID_MEMO');
  invalid(`${single}&memo=${Buffer.alloc(513).toString('base64url')}`, 'INVALID_MEMO');
  assert.equal(
    inspect(`${single}&memo=${Buffer.alloc(512).toString('base64url')}`).status,
    'inspected',
  );
  for (const amount of ['.5', '-2', '1e5', '1.000000001', '0,01', '21000000.00000001']) {
    invalid(`zcash:${a}?amount=${amount}`, 'INVALID_AMOUNT');
  }
  invalid(`zcash:${a}?amount=21000000&address.1=${b}&amount.1=0.00000001`, 'TOTAL_TOO_LARGE');
  invalid(`zcash:${'A'.repeat(50000)}`, 'INPUT_TOO_LARGE');
  invalid(`zcash:${'X'.repeat(5000)}`, 'INPUT_TOO_LARGE');
  invalid(`${single}\n`, 'INVALID_URI');
  invalid(`${single} `, 'INVALID_URI');
});

test('non-printing text is flagged and reports contain only allowlisted facts', () => {
  const secret = 'PRIVATE-CUSTOMER';
  const uri = `${single}&memo=c2VjcmV0&label=${secret}%E2%80%AE&message=Hi&hidden=${secret}`;
  const r = inspect(uri, ref);
  assert.equal(r.status, 'mismatch');
  assert.ok(r.warnings.includes('INVISIBLE_TEXT'));
  assert.ok(r.warnings.includes('EXTENSIONS'));
  for (const result of [
    r,
    inspect(`${uri}&req-${secret}=secret`),
    inspect(uri, { invoice: `zcash:${secret}` }),
  ]) {
    const report = JSON.stringify(redact(result));
    for (const value of [secret, a, 'hidden', '0.05', 'c2VjcmV0', 'secret', '5000000', 'zcash:']) {
      assert.ok(!report.includes(value), value);
    }
    assert.equal(JSON.parse(report).status, result.status);
  }
});
