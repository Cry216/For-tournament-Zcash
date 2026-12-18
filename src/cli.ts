import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { inspect, type Network, redact } from './core/inspect.ts';
import { unwrapTextLink } from './core/text-input.ts';
import { checkHeader, isImage, MAX_BYTES, QrError } from './qr/limits.ts';

class FileError extends Error {}

function readBounded(path: string) {
  // Opening an idle FIFO for a blocking read would hang before fstat on Unix.
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BYTES) throw new FileError();
    const data = Buffer.alloc(stat.size + 1);
    let count = 0;
    while (count < data.length) {
      const n = readSync(fd, data, count, data.length - count, null);
      if (!n) break;
      count += n;
    }
    if (count !== stat.size) throw new FileError();
    return data.subarray(0, count);
  } finally {
    closeSync(fd);
  }
}

async function readInput(path: string, allowImage: boolean) {
  const data = readBounded(path);
  if (allowImage && isImage(data)) {
    checkHeader(data);
    const { decodeImageBytes } = await import('./qr/node.ts');
    return decodeImageBytes(data);
  }
  // Only text files permit a final line terminator. Do not trim QR input.
  return unwrapTextLink(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data));
}

function argumentsFor(args: string[]) {
  try {
    const { values, tokens } = parseArgs({
      args,
      options: {
        request: { type: 'string' },
        invoice: { type: 'string' },
        network: { type: 'string' },
      },
      tokens: true,
      strict: true,
      allowPositionals: false,
    });
    if (!values.request || values.invoice === '' || tokens.length !== Object.keys(values).length)
      return;
    const network = values.network;
    if (network !== undefined && network !== 'main' && network !== 'test' && network !== 'regtest')
      return;
    return {
      request: values.request,
      invoice: values.invoice,
      network: network as Network | undefined,
    };
  } catch {
    return;
  }
}

function failure(error: string) {
  return { code: 2, report: { schema: 'zecguard/v1', status: 'invalid', error } };
}
async function run(args: string[]) {
  const input = argumentsFor(args);
  if (!input) return failure('USAGE');
  try {
    const uri = await readInput(input.request, true);
    const invoice = input.invoice ? await readInput(input.invoice, false) : undefined;
    const result = inspect(uri, { invoice, network: input.network });
    const codes = { match: 0, mismatch: 1, invalid: 2, inspected: 3 };
    return { code: codes[result.status], report: redact(result) };
  } catch (error) {
    // Never forward file paths, user-controlled values or decoder stack traces to CI.
    return failure(error instanceof QrError ? error.code : 'FILE_READ');
  }
}
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  process.stdout.write(
    [
      'Usage: node src/cli.ts --request path [--invoice path] [--network main|test|regtest]',
      'Request: an opaque PNG or a UTF-8 text file. Invoice: independent ZIP-321 text file.',
      'If your QR image is JPEG, export it as PNG before checking.',
      'Exit 0 match, 1 mismatch, 2 invalid input, 3 decoded without a comparison verdict.',
      '',
    ].join('\n'),
  );
} else {
  const { code, report } = await run(args);
  process.stdout.write(`${JSON.stringify(report)}\n`);
  process.exitCode = code;
}
