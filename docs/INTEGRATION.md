# Testing a checkout with ZecGuard

## Choose independent inputs

Start with a public testnet order in your order system. Save the **original expected ZIP-321 URI** as a text fixture. Take the other input from the customer-facing renderer after the template, encoding and QR generation steps. A saved QR image tests more of this path than a string taken before the renderer.

Do not generate the expected invoice from the QR being tested. If both inputs share the same bug, the comparison can succeed. In particular, use an address and amount from the test order or a separately reviewed fixture. When the two URI strings are identical, ZecGuard decodes the request but withholds the comparison verdict. This can also happen with separately produced files. Different strings do not prove independent origin: use the checkout or merchant order record, not the observed request, for the reference.

## Run it in a test job

After `npm ci`, run the following from this repository. Replace the request path with the PNG produced by your own checkout and the invoice path with your separate fixture.

```sh
node src/cli.ts --request public/examples/match.png --invoice public/examples/invoice.txt --network test
```

The default test-runner behavior of failing on any nonzero exit code is appropriate here. A missing or textually identical invoice is a distinct, unsuccessful outcome (exit 3; no comparison verdict). The executable also supplies `--help`. Prefer `node src/cli.ts` to a package manager wrapper if another program consumes stdout as JSON.

The included split image returns exit 1. Its complete report, formatted for readability, is

```json
{
  "schema": "zecguard/v1",
  "status": "mismatch",
  "network": "test",
  "outputs": 2,
  "warnings": ["MULTIPLE", "TRANSPARENT"],
  "expectedOutputs": 1,
  "differences": [
    { "kind": "amount", "actual": 0, "expected": 0 },
    { "kind": "extra", "actual": 1 }
  ]
}
```

The numbers in `actual` and `expected` are ZIP-321 **indexes**. Index 0 denotes a field without a suffix. Index 1 corresponds to `address.1` and `amount.1`. Missing and extra lines have an index on just one side. An invalid request returns a controlled error code and, when known, the input side. The CLI omits user-provided paths and parser messages from its own reports.

The [internal order-pairing rehearsal](evidence/checkout-qa.md) records the historical outcomes on its pinned build; its identical-link control is now a decode-only result without a comparison verdict. Both input families come from the same demo; this is not evidence of an external integration.

Avoid storing unredacted production QR images as build artifacts. Even the reduced report includes the network, counts and indexes. Keep runtime warnings and application-level policy separate. A merchant that requires shielded destinations can add its own assertion about `TRANSPARENT` or `TRANSPARENT_FALLBACK` in addition to checking for a match.

## How the comparison works

1. [Image preflight](../src/qr/limits.ts) reads the dimensions before calling WebAssembly. [PNG validation](../src/qr/png.ts) verifies chunk checksums, raster size and opacity. A worker isolates browser decoding, and switching inputs terminates an active read. [Decoding](../src/qr/decode.ts) checks the symbol bytes and rejects detected competing codes.
2. [Request parsing](../src/core/request.ts) applies size and interoperability limits, then delegates to the ZIP-321 library for syntax, Zcash addresses, network possibilities, amounts and memo decoding. Unsupported required features cause an error. Unknown optional fields remain part of the comparison.
3. [Invoice comparison](../src/core/compare.ts) matches every complete payment exactly once. Payment order and index spelling do not change the verdict. Amounts are `bigint` zatoshis. Memo values are compared byte by byte, including trailing zeroes. Base58 addresses remain case sensitive. A parsed Bech32 or Bech32m address can use a fully uppercase presentation.
4. The remaining lines are paired to explain differences. A different explanation for ambiguous duplicate lines cannot produce a match. A complete trusted invoice requires an amount for every output. A request with an omitted amount never gets an invented total.
5. [Inspection](../src/core/inspect.ts) returns the full in-memory result to the interface. Use `redact` before logging. Do not log the original object.

## Local TypeScript use

Run this example in an ES module at the repository root with Node.js 24. The import path targets the checked-out source. The project is private in npm and does not require an npm publication.

```ts
import { readFile } from 'node:fs/promises';
import { inspect, redact } from './src/core/inspect.ts';
import { unwrapTextLink } from './src/core/text-input.ts';
import { decodeImageBytes } from './src/qr/node.ts';

const request = await decodeImageBytes(await readFile('public/examples/split.png'));
const invoice = unwrapTextLink(await readFile('public/examples/invoice.txt', 'utf8'));
const result = inspect(request, { invoice, network: 'test' });
console.log(JSON.stringify(redact(result)));
if (result.status !== 'match') process.exitCode = 1;
```

For unknown files, use the CLI, which bounds reads before allocating the full input and handles decoder failures. A valid QR can still contain an invalid payment URI. Only the comparison result states whether it matches.

## Privacy and deployment boundary

The portable build has a hash-based script and stylesheet policy. Its bundled worker loads local WebAssembly. Production HTML disallows outbound connections, form submissions and changes to the document base. A user can still choose to open an external documentation link. Hosts serving the static directory should keep HTTPS and apply appropriate HTTP headers, including a frame restriction. Vite preview headers in [the configuration](../vite.config.ts) apply only to that preview server.

The browser cannot establish the integrity of the device, extensions, deployment host or reference invoice. Check the wallet’s own confirmation screen separately. There is no telemetry, signing service or network proxy in the app.
