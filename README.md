# ZecGuard

**Developer Tools & Infrastructure · Zcash Build Weekend Kazakhstan 2026**

An offline checkout QA tool. A Zcash QR can show the correct total but request money for the wrong recipient. ZecGuard compares the actual PNG or ZIP-321 link with a separately trusted invoice and shows what changed before a release.

## Try it in under a minute (no install)

1. On GitHub, open [release/ZecGuard.html](release/ZecGuard.html) in the revision you are reviewing. Click **Download raw file** (the download arrow) and save it as **ZecGuard.html**.
2. Open the downloaded file in Chrome. No Node, npm, server, wallet, account, or internet connection is needed after download.
3. **Scroll down to Try an example.** Click **Extra recipient**: both totals are **0.05 ZEC**, but the result is **Invoice mismatch**. Click **Matching invoice** for the positive control.

![Actual offline testnet result: both totals are 0.05 ZEC; ZecGuard flags a changed amount and an extra recipient.](docs/evidence/media/testnet-invoice-mismatch.png)

## 1. Team

- **Name:** Awaiting the participant's confirmation for the submitted version.
- **Role:** Solo participant. Chose the checkout QA problem and example, directed the build and reviews, and is responsible for the presentation and submission.

**Pre-event work:** The prototype, autonomous HTML, CLI, synthetic examples, automated checks and checkout rehearsal were prepared before Build Weekend. This draft does not claim work performed during the event.

**AI and reuse:** OpenAI Codex generated substantial parts of the design, code, tests and documentation under the participant's direction. The participant chose the workflow and priorities. ZecGuard reuses a ZIP-321 library, ZXing and other packages, and published ZecDev vectors. See [third-party and license notices](licenses/README.md) and the [vectors' MIT license](tests/vectors/LICENSE). Notices are bundled in the standalone HTML.

## 2. Project Description

**For:** Developers testing a Zcash checkout before release.

Supply the request customers would see and supply the expected invoice from a trusted independent source. ZecGuard checks each output, not just the total. The CLI can fail a release check; the browser shows the changed field. Without an invoice, the app only decodes the request. Do not derive the reference from the QR under test.

## 3. Zcash Integration

- **ZIP-321:** ZecGuard uses [Zcash Payment Request URIs](https://zips.z.cash/zip-0321) and decodes local PNGs with ZXing WASM. The browser and CLI share the inspection code. They compare recipients, network policy, integer zatoshis, memo bytes and supported optional fields.
- **Privacy:** The portable app reads inputs locally with no server or stored inspection history. Anyone holding a request can read its embedded ZIP-321 memo. The on-screen report shows supplied terms to the user; downloaded JSON omits addresses, amounts, memo text, labels, messages and raw inputs but includes result metadata. The local device, extensions, clipboard and downloaded files are outside this protection.
- **What was verified:** [Independent Rust agreement](docs/evidence/zip321-interop.md) ran pinned librustzcash zip321 0.11.0 against the existing published fixture corpus. Two of those testnet URIs also passed the actual offline UI and CLI in decode-only mode. This did not test a wallet or an independently generated external QR.
- **Checkout result:** A [reproducible staging checkout simulation](docs/evidence/checkout-rehearsal.md) used an independently prepared test order ledger, not the QR, as the reference source. Two ordinary QR files decoded; both correct pairs matched; the wrong-order QR failed on the amount alone. This is not a live merchant integration or evidence of adoption.

## 4. Installation

**Want to try it?** Use the [download steps above](#try-it-in-under-a-minute-no-install). The standalone file already contains its dependencies.

**Want to build or use the CLI?** Use Node 24 (or Node 22.18 or newer on the 22.x line). With npm registry access or a populated npm cache, run:

    npm ci --ignore-scripts --no-audit --no-fund
    npm run build

The output is release/ZecGuard.html. No API key, wallet, environment file, node service or database is required.

## 5. Running the Project

Open the built HTML locally. For development, npm run dev starts the local Vite interface.

From the repository root, use test files with the CLI:

    node src/cli.ts --request public/examples/match.png --invoice public/examples/invoice.txt --network test
    node src/cli.ts --request public/examples/split.png --invoice public/examples/invoice.txt --network test

The expected exits are **0 match, 1 mismatch, 2 invalid, 3 decoded without an invoice**. The request may be a supported PNG or a ZIP-321 text file; the CLI invoice is text. In URI text, one final LF or CRLF is allowed; the app does not trim other whitespace or change QR bytes.

## 6. Testing

For the bundled test data, request **match.png** matches **invoice.txt**. **split.png** requests the same total but changes 0.05 ZEC to 0.04 ZEC on the first output and adds a 0.01 ZEC output. These are packaged test examples, not independently generated merchant records.

    npm run verify:judge
    npm run test:offline

The first command checks all four CLI outcomes and exact redacted JSON. The second opens the built portable file offline in a locally installed supported Chrome/Chromium. See [verification and browser setup](docs/QA-EVIDENCE.md), the [pinned Rust commands](docs/evidence/zip321-interop.md) and the [staging checkout rehearsal](docs/evidence/checkout-rehearsal.md).

## 7. Project Limitations

- Match means agreement with the supplied invoice, not ownership, signing, payment, or settlement. A wrong reference can make the result misleading.
- Request images must be opaque, static, non-interlaced PNGs, up to 8 bits per channel, 5 MiB, 12 megapixels and 6,000 pixels per side. Export JPEG as PNG; renaming does not convert it. Use a single clear QR. The scanner can miss obscured symbols.
- ZEC only. An ambiguous transparent development address can be compatible with testnet and regtest. The network setting is a constraint, not proof that a chain was used.
- The manual invoice form represents one output. Use a ZIP-321 invoice link for multiple outputs or fields the manual form does not represent. Never enter secrets or fund the examples.

## 8. Demo

- **Application:** [Download the ready-to-open HTML](release/ZecGuard.html) using the GitHub file view as described above. No hosted version is required.
- **Telegram demo video:** Pending the participant's recording, posting and confirmed URL. Nothing has been submitted.
- [Recording and submission checklist](docs/SUBMISSION-HANDOFF.md).
