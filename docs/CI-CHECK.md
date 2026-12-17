# One checkout check without a wallet

**When to use it:** release QA, after the checkout has rendered its test QR. Compare that PNG against an expected invoice exported separately from the test order. Do not derive the invoice from the PNG or create both through the same renderer. This tests agreement, not invoice ownership, a wallet signature, a transfer or settlement.

## Reproduce the bundled proof

From the repository root with Node 24:

```sh
npm ci
npm run verify:judge
```

The checker launches the actual CLI on four fixed public test fixtures, asserting the exit code and the whole JSON object for each. Existing examples only: no generated requests and no wallet. Expected CLI exits, in order: **0** match, **1** same-total mismatch, **2** wrong network, **3** decoded with no reference. The checker itself returns **0 only if every assertion passes**, or **1** otherwise; it returns **2** for invalid checker usage. The direct command `node scripts/judge-check.mjs --json` emits one value with outcome flags, not payment data. No browser is exercised by this command.

## Copy this step into your existing local CI script

This is a shell step, not an enabled workflow. First make your test checkout render `qa/checkout-qr.png` and save `qa/expected-invoice.txt` from the separate test order. Pin Node and install the reviewed lockfile once in the job.

```sh
set -eu
npm run verify:judge
node src/cli.ts --request qa/checkout-qr.png --invoice qa/expected-invoice.txt --network test
```

Use a fixed, explicitly supplied test network. A nonzero result on your own screenshot fails your release step; never treat decode-only as success. Try this with public test inputs, not customer invoices. The default CLI report omits payment terms but still includes metadata (such as network, counts, indexes and reason codes). Do not store the original QR or invoice in shared job logs or artifacts. See [integration and trust boundary](INTEGRATION.md).

## Check the complete HTML with a browser

Run `npm run build` and then `npm run test:offline`. It targets the actual generated local HTML, sets the browser context offline before opening the file, and does not start a Vite server. It needs a supported local Chrome or an already installed Playwright Chromium. For a trusted nonstandard browser location, see the [executable override and build evidence](QA-EVIDENCE.md#repeat-the-checks). The evidence attachment distinguishes zero observed storage from APIs blocked or not observable on a local-file origin. It is scoped to that run, not a guarantee about all browsers or the operating system. If you can't run the browser, do **not** call the CLI check proof of complete browser privacy. A manual route is in [the README](../README.md#6-testing).
