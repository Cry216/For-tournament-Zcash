import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const fixtures = 'public/examples';
const invoiceArgs = ['--invoice', `${fixtures}/invoice.txt`];
const schema = 'zecguard/v1';

const cases = [
  {
    id: 'match_with_independent_invoice',
    args: ['--request', `${fixtures}/match.png`, ...invoiceArgs, '--network', 'test'],
    exit: 0,
    expected: {
      schema,
      status: 'match',
      network: 'test',
      outputs: 1,
      warnings: [],
      expectedOutputs: 1,
      differences: [],
    },
  },
  {
    id: 'same_total_different_outputs',
    args: ['--request', `${fixtures}/split.png`, ...invoiceArgs, '--network', 'test'],
    exit: 1,
    expected: {
      schema,
      status: 'mismatch',
      network: 'test',
      outputs: 2,
      expectedOutputs: 1,
      warnings: ['MULTIPLE', 'TRANSPARENT'],
      differences: [
        { kind: 'amount', actual: 0, expected: 0 },
        { kind: 'extra', actual: 1 },
      ],
    },
  },
  {
    id: 'wrong_network',
    args: ['--request', `${fixtures}/match.png`, ...invoiceArgs, '--network', 'main'],
    exit: 2,
    expected: { schema, status: 'invalid', source: 'request', error: 'WRONG_NETWORK' },
  },
  {
    id: 'no_invoice_is_not_a_match',
    args: ['--request', `${fixtures}/match.png`, '--network', 'test'],
    exit: 3,
    expected: { schema, status: 'inspected', network: 'test', outputs: 1, warnings: [] },
  },
];

function inspectFixture({ id, args, exit, expected }) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 15_000,
    maxBuffer: 65_536,
    windowsHide: true,
  });

  // Never copy arbitrary child output or stack traces into this proof report.
  const evidence = { id, expectedExit: exit, actualExit: result.status };
  if (result.error || result.signal)
    return { ...evidence, ok: false, reason: 'cli_failed_to_finish' };
  if (result.stderr !== '') return { ...evidence, ok: false, reason: 'unexpected_stderr' };
  if (result.status !== exit) return { ...evidence, ok: false, reason: 'unexpected_exit' };

  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    return { ...evidence, ok: false, reason: 'non_json_stdout' };
  }
  // An exact expected object, separate from the inspection code, also
  // rejects additional report keys or payment terms appearing in stdout.
  if (!isDeepStrictEqual(report, expected)) {
    return { ...evidence, ok: false, reason: 'unexpected_or_unredacted_report' };
  }
  return { ...evidence, ok: true };
}

const flags = process.argv.slice(2);
if (flags.length > 1 || (flags.length === 1 && flags[0] !== '--json')) {
  console.error('Usage: node scripts/judge-check.mjs [--json]');
  process.exitCode = 2;
} else {
  const results = cases.map(inspectFixture);
  const ok = results.every((result) => result.ok);
  if (flags[0] === '--json') {
    console.log(JSON.stringify({ schema: 'zecguard/judge-smoke/v1', ok, cases: results }));
  } else {
    for (const result of results) {
      const detail = result.ok ? '' : ` (${result.reason})`;
      console.log(
        `${result.ok ? 'PASS' : 'FAIL'} ${result.id}: exit ${result.actualExit ?? 'none'}, expected ${result.expectedExit}${detail}`,
      );
    }
    console.log(`Judge CLI check: ${ok ? 'passed' : 'failed'} (browser not tested here).`);
  }
  process.exitCode = ok ? 0 : 1;
}
