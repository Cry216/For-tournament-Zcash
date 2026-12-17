# ZecGuard

An offline payment inspector and command-line test for **Zcash checkout developers**.

A checkout can show the correct **0.05 ZEC** total while asking for **0.04 ZEC** to the store and **0.01 ZEC** to a second address. ZecGuard compares the actual QR image or payment link with a separately supplied invoice and points to the changed fields.

**Category** · Developer Tools & Infrastructure · Zcash Build Weekend Kazakhstan 2026

## Quick judge check

The comparison uses two separate inputs: the checkout QR and the reference invoice from the order system. Both bundled QR examples request a total of 0.05 ZEC; only the matching example agrees with the invoice on where that amount goes.

1. Run `npm ci` and `npm run build` with Node 24 (or 22.18+ on the 22.x line).
2. Open `release/ZecGuard.html` directly in a current browser, without a server. In **Try an example**, select **Matching invoice** for an expected match, then choose **Extra recipient** for an expected mismatch with the same total. Follow section 6 below to upload the original test QR and independently supply the invoice, rather than just selecting examples.
3. The CLI commands in section 5 give the same result: **0 / match** and **1 / mismatch**. A match is agreement with the reference, not evidence of ownership or settlement. Use only the bundled test data.
4. Run `npm run verify:judge` for the four-case CLI check. With a local browser installed, run `npm run test:offline` after building to check the stand-alone HTML without a server. The [build identity, outcomes and browser setup](docs/QA-EVIDENCE.md) keep these checks separate.

## 1. Team

- **Name** — [participant name pending before submission]
- **Role** — Solo participant. Chose the checkout verification use case, the demo scenario and the project direction. Responsible for verifying the result, explaining the code and submitting the project.

**Work before the event.** The local prototype, TypeScript checks, React interface, command-line tool, public test examples, offline packaging, automated tests, Rust interoperability checks and demo materials were prepared in advance. This revision describes the pre-event work only.

**AI assistance.** OpenAI Codex generated substantial parts of the design, implementation, tests, documentation and demo tooling under the participant’s direction. Separate AI reviews exercised the parser, QR reader, CLI and interface. The rehearsal uses synthetic English narration. External code and fixtures are credited below.

## 2. Project Description

A merchant usually has two representations of a payment. The order system knows what was invoiced. A checkout component converts those details to a link or image. A bug in that last step can change an amount, add an output or lose a memo without changing the displayed total.

1. Supply the checkout link or an image of the actual QR.
2. Supply an independently trusted invoice link, or a single address, amount and optional text memo. Choose the expected network when known.
3. Inspect the address types, exact totals and differences. Each invoice line must be matched once. Without a reference, the tool reports **Request decoded** and makes no claim of agreement.
4. Download a reduced JSON report or use the CLI exit status in a checkout test.

A real compatibility example is documented in the [Zodl iOS 3.7.2 release notes, MOB-1348](https://github.com/zodl-inc/zodl-ios/blob/main/CHANGELOG.md#372-build-1). An earlier implementation handled only the first recipient, and that release changed it to reject multi-recipient links. This historical change illustrates why testing a whole request matters. The split invoice here is a synthetic regression case.

## 3. Zcash Integration

- [ZIP 321 payment URIs](https://zips.z.cash/zip-0321) are parsed with [zcash-zip321](https://github.com/lopeselio/zcash-zip321). Address checks cover transparent P2PKH and P2SH, TEX, Sapling and [Unified Addresses](https://zips.z.cash/zip-0316). A Unified Address can contain several receiver types.
- The [application policy](src/core/request.ts) checks network consistency, bounds the request, rejects unsupported assets and reports privacy-relevant receiver types. The [comparison](src/core/compare.ts) uses integer zatoshis, matches repeated lines one for one, and checks exact memo bytes, labels, messages and optional fields.
- The browser and CLI share the [inspection and report code](src/core/inspect.ts). The [QR reader](src/qr/decode.ts) supplies local WebAssembly bytes to [ZXing](https://github.com/Sec-ant/zxing-wasm). A separate [Rust test suite](interop/tests/zip321.rs) runs the public examples through [librustzcash zip321 0.11.0](https://docs.rs/zip321/0.11.0/zip321/).
- The checkout and the invoice must have independent origins. Comparing the same untrusted source with itself cannot detect a replacement. Even a valid address checksum says nothing about its owner.

**Privacy.** The production app processes inputs in local memory. It does not store inspection history or call a server to check payments. The stand-alone HTML includes its fonts, reader and examples. The source QR or link already contains the memo, in a format anyone holding the request can decode. The report omits raw links, addresses, amounts, memo contents, labels, messages and arbitrary parameter values. Network, counts, warning codes, difference types and output indexes can still be sensitive. Clipboard contents, downloaded files, browser extensions and the operating system remain outside this boundary.

## 4. Installation

Use Node.js 24 or Node.js 22.18+ on the 22.x line and npm. From the project root, run

```sh
npm ci
npm run build
```

The first install needs access to the npm registry or an existing package cache. The browser application has no account, wallet, API key, environment file, node or database requirement. The separate Rust checks are optional.

## 5. Running the Project

**Offline.** Open the generated `release/ZecGuard.html` in a recent browser. It also works when copied to a directory by itself. The interface supports English, Russian and Kazakh.

**Local preview.** Run `npm run preview` and open the local URL printed by Vite. The static files are in `dist/`. For development only, `npm run dev` enables Vite hot reload. Use the built version to test offline operation.

**Command line.** These commands use public testnet inputs. The second command intentionally exits with status 1.

```sh
node src/cli.ts --request public/examples/match.png --invoice public/examples/invoice.txt --network test
node src/cli.ts --request public/examples/split.png --invoice public/examples/invoice.txt --network test
```

Use files for the inputs so the shell command contains no payment URI. The request can be an opaque PNG or text file. The invoice must be a text file. Both text files contain one UTF-8 ZIP-321 URI without a BOM. The CLI and browser URI fields accept a single final LF or CRLF; other whitespace is not removed. The manual invoice fields and decoded QR text are not normalized. Use `--network main`, `test` or `regtest`. Omitting the flag asks the parser to determine compatible networks.

| Exit | JSON status | Interpretation |
| --- | --- | --- |
| 0 | `match` | Every payment agrees with the supplied reference. Review any warnings. |
| 1 | `mismatch` | Both inputs parsed, but their payment details differ. |
| 2 | `invalid` | Input, file, network, policy, decoder or usage error. |
| 3 | `inspected` | The request parsed without a reference. |

The CLI prints one JSON object for an inspection. A nonzero status lets an ordinary test runner stop a checkout release. See the [integration example and trust boundary](docs/INTEGRATION.md).

## 6. Testing

**A one-minute check.** Open **Developer kit**. Download the invoice and two QR files, or use [the same fixtures](public/examples/). In **Inspector** select Testnet and QR image. Load `match.png`, choose **Invoice link**, paste the contents of `invoice.txt` and run the check. Select **Edit inputs**, remove the image and load `split.png` without changing the invoice.

| Input against `invoice.txt` | Expected observation |
| --- | --- |
| `match.png` | One 0.05 ZEC Sapling output. The different URI spelling still matches. |
| `split.png` | Two 0.05 ZEC totals. Output 0 changed to 0.04 ZEC. Output 1 adds 0.01 ZEC to a transparent address. |
| `amount.png` | A single amount changes from 0.05 to 0.5 ZEC. |
| `match.png` with Mainnet selected | Wrong-network error. |
| Any example without an invoice | Decoded details only. No match verdict. |

**Browser-free reviewer check.** Run `npm run verify:judge` after installation. It checks all four CLI exit paths and requires the exact redacted JSON for the bundled public inputs. See [the copyable checkout CI step](docs/CI-CHECK.md). It is not a browser test.

**Only the stand-alone browser.** After building, run `npm run test:offline` to test the local HTML with Playwright offline mode, without Vite or a server. You need an installed Chrome or Playwright Chromium. The portable checks include pasted and dropped URI text, PNG support and a JPEG refusal. The clipboard test uses an isolated browser context. For a manual check, open the generated HTML after switching offline. Use the two QR files and the separate invoice as above, export JSON on the mismatch, then reload and check that the prior result is not restored. A manual check is not the same as a Playwright network/storage audit.

**Evidence by build.** See [exact HTML hashes, source commits, browser runner options and verified outcomes](docs/QA-EVIDENCE.md). The two-case Windows evidence for original QA V2 is distinct from current-hash verification.

**Automated checks.** Run `npm test` for the application core, all 51 [pinned external vectors](THIRD_PARTY_ZIP321.md), real QR images and CLI tests. The named-pipe regression runs only on POSIX systems.

For full verification use a locally installed Chrome or download the pinned Playwright Chromium once.

```sh
npx playwright install chromium
npm run verify
```

The verification command runs lint, unit and integration tests, strict type checks, a production build and real browser checks. The browser suite uses loopback port 4237. It checks offline QR decoding and downloads, redaction, malformed input, clipboard recovery, keyboard use, mobile widths and the portable file.

**Optional independent reference check.** With a working Rust 1.91+ toolchain and platform linker, run

```sh
cargo test --locked --manifest-path interop/Cargo.toml
```

This checks the four URI fixtures, all 51 external cases and a parser disagreement about uppercase field names. The Rust parser accepts the two empty requests and a well-formed address whose network conflicts with the caller’s choice. ZecGuard rejects all three under its own policy. See [reference results](THIRD_PARTY_ZIP321.md).

## 7. Project Limitations

- The result describes the inputs. It cannot establish ownership, sender identity, payment settlement, available funds, fees or what a particular wallet will sign. There is no transaction creation or signing. No live wallet test is claimed.
- ZEC only. Unsupported required features, unknown Unified Address receivers and Sprout fail the check. Transparent development addresses may be valid on both testnet and regtest. Network selection is a constraint, never proof that a chain was used.
- Maximum 16,384 printable ASCII characters per URI, 2,048 per address, 128 payments and 512 decoded bytes per memo. Use lowercase standard keys and a lowercase scheme. Rejecting ambiguous syntax can exclude links accepted by a more permissive parser.
- One clear QR per image. The limit is 5 MiB, 12 megapixels and 6,000 pixels per side. Use an opaque, static, non-interlaced PNG with up to 8 bits per channel. For JPEG or another format, export a new PNG first; changing the file extension does not convert it. A JPEG within the file-size limit produces the CLI error code `IMAGE_PNG_ONLY` (exit 2). Detected competing codes and structured-append fragments are rejected. A scanner can miss obscured symbols. The image checks do not authenticate the artwork.
- The manual reference represents one recipient. For multiple recipients, binary or empty memos, labels or extension fields, use the original invoice URI. Pairing unmatched duplicate lines is diagnostic and can have more than one valid explanation.
- Never enter wallet secrets. Use public test data for demonstrations. Never fund the example addresses.

## 8. Demo

- **Telegram video** — [pending publication in the Submission topic during the event]
- **Application** — Run the offline build from section 5. No public deployment is required for this version.
- [Walkthrough and recording script](docs/DEMO.md) · [Participant plan in Russian](docs/PLAN_RU.md)

### Reuse and licenses

The demo uses public [ZecDev examples with their MIT license](tests/vectors/LICENSE). Build scripts include dependency notices in `dist/THIRD-PARTY-NOTICES.txt` and in the portable file. See [credits and license sources](licenses/README.md).
