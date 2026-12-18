import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const source = new URL('../examples/cross-tool/', import.meta.url);
const inspectorRoot = fileURLToPath(new URL('../', import.meta.url));
const schema = 'zecguard-staged-gate/v1';

test('the release gate works from a separate staged consumer CI checkout', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'separate staging consumer '));
  const copy = (relative: string, name: string) =>
    copyFileSync(new URL(relative, source), join(cwd, name));
  try {
    copy('consumer/checkout-gate.mjs', 'checkout-gate.mjs');
    copy('authority/orders.json', 'merchant-export.json');
    copy('generated/QA-204.png', 'observed-204.png');
    copy('generated/QA-205.png', 'observed-205.png');
    writeFileSync(
      join(cwd, 'package.json'),
      JSON.stringify({
        name: 'staged-consumer-release-check',
        private: true,
        type: 'module',
      }),
    );

    const run = (request: string, reference: string[] = []) => {
      const child = spawnSync(
        process.execPath,
        ['checkout-gate.mjs', '--zecguard', inspectorRoot, '--request', request, ...reference],
        { cwd, encoding: 'utf8', timeout: 25_000 },
      );
      assert.ifError(child.error);
      assert.equal(child.stderr, '');
      return [child.status, JSON.parse(child.stdout)];
    };
    const warnings = ['MULTIPLE', 'TRANSPARENT'];
    const approved = { schema, pass: true, reason: 'match', differences: [], warnings };
    const source204 = ['--orders', 'merchant-export.json', '--order', 'QA-204'];
    const source205 = ['--orders', 'merchant-export.json', '--order', 'QA-205'];
    assert.deepEqual(run('observed-204.png', source204), [0, approved]);
    assert.deepEqual(run('observed-205.png', source205), [0, approved]);
    assert.deepEqual(run('observed-205.png', source204), [
      1,
      { schema, pass: false, reason: 'mismatch', differences: ['amount'], warnings },
    ]);
    assert.deepEqual(run('observed-204.png'), [
      2,
      { schema, pass: false, reason: 'missing-reference', differences: [], warnings: [] },
    ]);
    assert.deepEqual(
      run('observed-204.png', ['--orders', 'merchant-export.json', '--order', 'QA-206']),
      [2, { schema, pass: false, reason: 'invalid-reference', differences: [], warnings: [] }],
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('the consumer refuses uncertain references from current and legacy report contracts', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'staged-consumer-contract-'));
  try {
    const mock = join(cwd, 'src');
    mkdirSync(mock);
    const slots = {
      schema: 'zecguard/v1',
      network: 'test',
      outputs: 1,
      warnings: ['IDENTICAL_INPUTS'],
    };
    const cases = [
      [3, { ...slots, status: 'inspected' }],
      [0, { ...slots, status: 'match', expectedOutputs: 1, differences: [] }],
    ] as const;
    // Synthetic report stubs exercise only the adapter contract. No QR is decoded by the stub.
    for (const [exit, report] of cases) {
      writeFileSync(
        join(mock, 'cli.ts'),
        `console.log(${JSON.stringify(JSON.stringify(report))}); process.exitCode = ${exit};\n`,
      );
      const child = spawnSync(
        process.execPath,
        [
          fileURLToPath(new URL('consumer/checkout-gate.mjs', source)),
          '--zecguard',
          cwd,
          '--request',
          fileURLToPath(new URL('generated/QA-204.png', source)),
          '--orders',
          fileURLToPath(new URL('authority/orders.json', source)),
          '--order',
          'QA-204',
        ],
        { cwd, encoding: 'utf8', timeout: 25_000 },
      );
      assert.ifError(child.error);
      assert.equal(child.stderr, '');
      assert.equal(child.status, 3);
      assert.deepEqual(JSON.parse(child.stdout), {
        schema,
        pass: false,
        reason: 'not-compared',
        differences: [],
        warnings: ['IDENTICAL_INPUTS'],
      });
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
