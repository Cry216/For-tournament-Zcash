import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inspect, type Network } from '../src/core/inspect.ts';

interface Vector {
  name: string;
  network: Network;
  uri: string;
  error?: string;
  payments?: {
    index: number;
    address: string;
    amountZat: number | null;
    memoBase64: string | null;
    label: string | null;
    message: string | null;
    other: [string, string | null][];
  }[];
}

function vectors(group: string) {
  const base = new URL(`./vectors/${group}/`, import.meta.url);
  return readdirSync(base)
    .filter((n) => n.endsWith('.json'))
    .flatMap((file) => JSON.parse(readFileSync(new URL(file, base), 'utf8')) as Vector[]);
}

const valid = vectors('valid');
const invalid = vectors('invalid');
test('all pinned external fixtures are present', () => {
  assert.equal(valid.length, 22);
  assert.equal(invalid.length, 29);
  assert.equal(new Set([...valid, ...invalid].map((v) => v.name)).size, 51);
});

for (const v of valid) {
  test(`ZecDev / ${v.name}`, () => {
    const r = inspect(v.uri, { network: v.network });
    assert.ok(v.payments);
    if (v.payments.length === 0) {
      // The Rust corpus accepts an empty object. An invoice checker requires a recipient.
      assert.equal(r.status, 'invalid');
      assert.equal(r.issue.code, 'NO_PAYMENTS');
      return;
    }
    assert.equal(r.status, 'inspected');
    assert.equal(r.request.network, v.network);
    assert.deepEqual(
      r.request.outputs.map((p) => ({
        index: p.index,
        address: p.address,
        amountZat: p.amount === undefined ? null : Number(p.amount),
        memoBase64: p.memo === undefined ? null : Buffer.from(p.memo).toString('base64url'),
        label: p.label ?? null,
        message: p.message ?? null,
        other: Object.entries(p.otherParams),
      })),
      v.payments,
    );
  });
}

const expectedErrors: Record<string, string[]> = {
  invalidAddress: ['INVALID_ADDRESS', 'WRONG_NETWORK', 'UNSUPPORTED_ADDRESS', 'INVALID_URI'],
  invalidURI: ['INVALID_URI'],
  parseError: ['INVALID_URI', 'INVALID_PARAM'],
  amountExceededSupply: ['INVALID_AMOUNT'],
  amountInvalid: ['INVALID_AMOUNT'],
  transparentMemo: ['MEMO_NOT_ALLOWED'],
  zeroValuedTransparentOutput: ['ZERO_TRANSPARENT_AMOUNT'],
  recipientMissing: ['MISSING_ADDRESS'],
  invalidParamIndex: ['INVALID_PARAM'],
  duplicateParameter: ['DUPLICATE_PARAM'],
  unknownRequiredParameter: ['UNSUPPORTED_REQUIRED_PARAM', 'INVALID_ASSET', 'UNSUPPORTED_ASSET'],
};

for (const v of invalid) {
  test(`ZecDev / ${v.name}`, () => {
    const r = inspect(v.uri, { network: v.network });
    assert.equal(r.status, 'invalid');
    assert.equal(r.issue.source, 'request');
    assert.ok(v.error && expectedErrors[v.error]?.includes(r.issue.code), r.issue.code);
  });
}
