import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => new URL(`../public/examples/${name}`, import.meta.url);
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const match = readFileSync(fixture('match.txt'), 'utf8');
const invoice = readFileSync(fixture('invoice.txt'), 'utf8');

test('CLI keeps the single text terminator contract and redacts invalid invoices', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'zg ordinary clips '));
  const run = (requestText: string, invoiceText: string) => {
    writeFileSync(join(cwd, 'request link.txt'), requestText);
    writeFileSync(join(cwd, 'independent invoice.txt'), invoiceText);
    const result = spawnSync(
      process.execPath,
      [
        cli,
        '--request',
        'request link.txt',
        '--invoice',
        'independent invoice.txt',
        '--network',
        'test',
      ],
      { cwd, encoding: 'utf8', timeout: 5000 },
    );
    assert.ifError(result.error);
    assert.equal(result.stderr, '');
    return [result.status, JSON.parse(result.stdout)];
  };
  try {
    for (const ending of ['', '\n', '\r\n']) {
      assert.deepEqual(run(match + ending, invoice + ending), [
        0,
        {
          schema: 'zecguard/v1',
          status: 'match',
          network: 'test',
          outputs: 1,
          warnings: [],
          expectedOutputs: 1,
          differences: [],
        },
      ]);
    }
    for (const entered of ['', '\n', '\r\n', ' ', `${invoice}\n\n`]) {
      assert.deepEqual(run(match, entered), [
        2,
        {
          schema: 'zecguard/v1',
          status: 'invalid',
          source: 'invoice',
          error: 'INVALID_URI',
        },
      ]);
    }
    assert.deepEqual(run(match, invoice.split('?')[0] ?? ''), [
      2,
      {
        schema: 'zecguard/v1',
        status: 'invalid',
        source: 'invoice',
        error: 'INVOICE_AMOUNT_REQUIRED',
      },
    ]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
