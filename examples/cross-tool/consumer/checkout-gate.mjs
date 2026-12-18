// Copy this local CI step into a staging consumer. It uses only Node built-ins.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const schema = 'zecguard-staged-gate/v1';
const allowedDifferences = new Set([
  'network', 'extra', 'missing', 'address', 'amount', 'memo', 'label', 'message', 'extensions',
]);

const allowedWarnings = new Set([
  'IDENTICAL_INPUTS', 'MULTIPLE', 'AMOUNT_OPEN', 'TRANSPARENT', 'ZERO_VALUE',
  'EXTENSIONS', 'INVISIBLE_TEXT', 'BINARY_MEMO', 'TRANSPARENT_FALLBACK',
]);

function decision(exit, reason, differences = [], warnings = []) {
  return { exit, report: { schema, pass: exit === 0, reason, differences, warnings } };
}

function referenceFromLedger(path, wanted) {
  if (!statSync(path).isFile() || statSync(path).size > 65_536) throw new Error('Reference file size');
  const ledger = JSON.parse(readFileSync(path, 'utf8'));
  if (ledger.schema !== 'staged-consumer-orders/v1' || ledger.network !== 'testnet') {
    throw new Error('Expected a testnet consumer ledger');
  }
  const matching = ledger.orders.filter((order) => order.id === wanted);
  if (matching.length !== 1) throw new Error('One order is required');
  const payments = matching[0].payments;
  if (!Array.isArray(payments) || payments.length < 1 || payments.length > 4) {
    throw new Error('Unsupported staging reference');
  }
  const params = new URLSearchParams();
  for (const [i, payment] of payments.entries()) {
    if (
      typeof payment.address !== 'string' ||
      !/^(?:ztestsapling1|tm)[a-zA-Z0-9]+$/.test(payment.address) ||
      !Number.isSafeInteger(payment.amountZat) ||
      payment.amountZat <= 0 ||
      payment.amountZat > 2_100_000_000_000_000 ||
      !Object.keys(payment).every((field) => ['address', 'amountZat', 'memoUtf8'].includes(field))
    ) throw new Error('Unsupported staging payment');
    if (i) params.set('address.'.concat(String(i)), payment.address);
    const suffix = i ? '.'.concat(String(i)) : '';
    const unit = 100_000_000n;
    const amount = BigInt(payment.amountZat);
    const decimals = (amount % unit).toString().padStart(8, '0');
    params.set('amount'.concat(suffix), (amount / unit).toString().concat('.', decimals));
    if (Object.hasOwn(payment, 'memoUtf8')) {
      if (typeof payment.memoUtf8 !== 'string' || !payment.address.startsWith('ztestsapling1')) {
        throw new Error('Unsupported memo');
      }
      const bytes = Buffer.from(payment.memoUtf8, 'utf8');
      if (bytes.length > 512) throw new Error('Memo size');
      params.set('memo'.concat(suffix), bytes.toString('base64url'));
    }
  }
  // The checkout generator is not an input to this independent export path.
  return 'zcash:'.concat(payments[0].address, '?', params.toString());
}

function gate(args) {
  let options;
  try {
    options = parseArgs({
      args,
      options: {
        zecguard: { type: 'string' },
        orders: { type: 'string' },
        order: { type: 'string' },
        request: { type: 'string' },
      },
      strict: true,
      allowPositionals: false,
      tokens: true,
    });
  } catch {
    return decision(2, 'usage');
  }
  const { values, tokens } = options;
  if (tokens.length !== Object.keys(values).length) return decision(2, 'usage');
  if (!values.orders || !values.order) return decision(2, 'missing-reference');
  if (!values.zecguard || !values.request) return decision(2, 'usage');
  let invoice;
  try {
    invoice = referenceFromLedger(values.orders, values.order);
  } catch {
    return decision(2, 'invalid-reference');
  }

  let work;
  let verdict;
  try {
    work = mkdtempSync(join(tmpdir(), 'zecguard-consumer-'));
    const expected = join(work, 'expected.txt');
    writeFileSync(expected, invoice.concat('\n'), { mode: 0o600 });
    verdict = compareInCli(values.zecguard, values.request, expected);
  } catch {
    verdict = decision(2, 'inspector-unavailable');
  }
  if (work) {
    try {
      rmSync(work, { recursive: true, force: true });
    } catch {
      verdict = decision(2, 'reference-cleanup-failed');
    }
  }
  return verdict;
}

function compareInCli(zecguard, request, expected) {
  const env = { ...process.env };
  delete env.NO_COLOR;
  const child = spawnSync(process.execPath, [
    resolve(zecguard, 'src', 'cli.ts'),
    '--request', resolve(request),
    '--invoice', expected,
    '--network', 'test',
  ], { encoding: 'utf8', env, timeout: 20_000, maxBuffer: 65_536, windowsHide: true });
  if (child.error || child.signal || child.stderr !== '') return decision(2, 'inspector-unavailable');
  const report = JSON.parse(child.stdout);
  if (report.schema !== 'zecguard/v1') return decision(2, 'unexpected-inspector-report');
  if (child.status === 2 && report.status === 'invalid') return decision(2, 'invalid');
  const { warnings } = report;
  if (!Array.isArray(warnings) || !warnings.every((warning) => allowedWarnings.has(warning))) {
    return decision(2, 'unexpected-inspector-report');
  }
  if (
    child.status === 0 && report.status === 'match' && report.network === 'test' &&
    Array.isArray(report.differences) && report.differences.length === 0
  ) {
    // Older inspectors can report a match with an insufficient-reference warning.
    return warnings.includes('IDENTICAL_INPUTS')
      ? decision(3, 'not-compared', [], warnings)
      : decision(0, 'match', [], warnings);
  }
  if (child.status === 1 && report.status === 'mismatch' && Array.isArray(report.differences)) {
    const differences = report.differences.map((item) => item.kind);
    if (differences.length && differences.every((kind) => allowedDifferences.has(kind))) {
      return decision(1, 'mismatch', differences, warnings);
    }
  }
  if (child.status === 3 && report.status === 'inspected') return decision(3, 'not-compared', [], warnings);
  return decision(2, 'unexpected-inspector-report');
}

const { exit, report } = gate(process.argv.slice(2));
process.stdout.write(JSON.stringify(report).concat('\n'));
process.exitCode = exit;
