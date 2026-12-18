# Staging checkout rehearsal: detect the right QR on the wrong order

**Reproducible checkout simulation. No external checkout or external order-system integration was verified.** The developer's job is to check that the PNG actually shown at checkout requests the terms in a separately trusted order record before releasing that checkout. A readable payment request alone does not verify that it belongs to the intended order.

The test uses a synthetic storefront and two ordinary public-testnet requests. No wallet, node, accounts, keys, funds, settlement, real customers, or production site. Do not fund these addresses.

## Sources fixed before rendering

| Role | Source | Freeze commit | SHA-256 |
| --- | --- | --- | --- |
| Checkout-side price and cart | [Storefront catalog](../../examples/staging-checkout/checkout/catalog.json). The staging renderer uses the two decimal display prices and generates two normal PNGs for the customer-facing pages. It does not use the ledger or the inspector. | 857f520168ff5e69dda239e794419a65f9652bb4 | bf58cec595d76843722145396f7321089d45b3a622c6dbeba6cfd1ddb1e9c542 |
| Trusted expectation in this rehearsal | [QA order ledger](../../examples/staging-checkout/order-ledger/orders.json), separately prepared from the shared staging brief before any PNG was made. It contains order IDs, test network, recipient and integer zatoshi. Memo is deliberately absent in both rows. | ff25b113bb3ebbf02acbd69e4522eb05021095f5 | 37b2a7e643c88fba1b2d655219784fa16fbef6c1e116b3a08e6ce312e22fd14a |

Both sources use the same public Sapling testnet **address only** from the [pinned ZecDev conformance fixture](https://github.com/zecdev/zcash-zip321-test-vectors/blob/f76de74ac483b9c75dbbfa1ffc40ca170a0892be/vectors/valid/spec-examples.json). Neither uses an existing full request from that corpus or a ZecGuard demo image. Their agreement by design reflects the shared staging brief, not independent customer data.

The [ledger export](../../scripts/checkout-rehearsal-export.mjs) reads only the frozen JSON ledger, divides integer zatoshis by 100,000,000 with exact decimal formatting, and writes a plain ZIP-321 URI per order. The end-to-end test verifies that 8,000,000 becomes 0.08 and 12,000,000 becomes 0.12. It creates these reference files first. Neither the checkout renderer nor ZecGuard builds the reference; no value is recovered from any image.

The [staging renderer](../../scripts/checkout-rehearsal-render.mjs) instead reads the independent decimal display catalog, builds the payment URI for each checkout, and uses the existing locked qrcode 1.5.4 dependency to render an opaque PNG. The page has only a local download, not a wallet action. The test downloads the actual displayed artifact in the browser, checks the downloaded bytes against the renderer's PNG, and sends those bytes to ZecGuard. This is not an independent external QR tool or checkout deployment.

## Historical observed outcome

The table below records the older behavior at the documented HTML hash. On the current build, both QA-017/QA-017 and QA-018/QA-018 are decoded without a paired verdict (exit 3), even though the records were prepared separately. The wrong-order mismatch is still flagged.

| QR from checkout | Reference from ledger | Result |
| --- | --- | --- |
| QA-017 | None | 3 / inspected. QR and ZIP-321 request decoded; no comparison. |
| QA-018 | None | 3 / inspected. QR and ZIP-321 request decoded; no comparison. |
| QA-017 | QA-017 | 0 / match, with the identical-input warning. |
| QA-018 | QA-018 | 0 / match, with the identical-input warning. |
| QA-018 | QA-017 | 1 / mismatch. One difference: the amount is 0.12 instead of 0.08. |

The matching URI text was identical in the two paths, so ZecGuard correctly displayed the warning; provenance is established from the files and export/render paths, not from the strings. **Benefit measured: the only staged file mix-up was rejected, and both right-order controls still matched.** Neither decode-only inspection had claimed a pass; those runs did not have an invoice to check. This is not evidence of hours saved, customer demand, wallet behavior or address ownership.

The offline browser showed exactly one difference with both amounts, exported the same redacted object as the CLI, and returned to a match when given QA-017. The test observed no HTTP(S) requests. The checked portable HTML remained byte-identical to phase #2 (SHA-256 f395dcaacf9bb47f38304475071f2ee31fd3cb92c59725defdd55aee36d0f501).

| Generated file | SHA-256 in the test run |
| --- | --- |
| Checkout PNG QA-017 | ae9967c42800e12a646a7b4e96e6d458ab8ca2a3165ad98fe5d7d41e71964cef |
| Checkout PNG QA-018 | 026781f8298a8467a1c1ca8daf85e7863c1b2eba22df11fddc18ba2526721fe5 |
| Ledger reference QA-017 | 402128dc20738e004e02a3cb454e3c12924478edf4ec965a87e90922f6ad6944 |
| Ledger reference QA-018 | 945278f284493456dba756e60c40c3d33305ad7f17290ee62755ba076b7184c0 |

## Reproduce

From a fresh checkout with Node 24 and a trusted installed Chromium (see [browser override](../QA-EVIDENCE.md#repeat-the-checks)):

    npm ci --ignore-scripts --no-audit --no-fund
    npm run build
    npm run test:offline -- --grep 'staging checkout rehearsal'

The check works without a server after the initial package install. For a manual check, use a fresh output folder outside the repository. The POSIX example below intentionally returns exit 1 on the wrong order:

    QA_OUT="$(mktemp -d)"
    node scripts/checkout-rehearsal-export.mjs "$QA_OUT/reference"
    node scripts/checkout-rehearsal-render.mjs "$QA_OUT/storefront"
    node src/cli.ts --request "$QA_OUT/storefront/QA-018.png" --invoice "$QA_OUT/reference/QA-017.txt" --network test

Open the storefront's QA-018.html directly and save the payment PNG to verify the displayed one. In release/ZecGuard.html, choose Testnet, upload that PNG, and paste the independently exported QA-017.txt into Invoice link. Swapping back to QA-017 loads its equal-link control; the current build decodes it but does not issue a paired verdict. Never use the QR's decoded text to construct its trusted reference.

## Why no external deployment claim

- [Zucchini testnet checkout at 20b57b9](https://github.com/zucchini-wallet/dapp-sdk/tree/20b57b90003af43d198c20bc4177e6770ba4a2fe/examples/wallet-checkout) couples ordinary checkout issuance to a wallet challenge and signed invoice; we did not run its wallet path or use keys.
- [Zink at 566786b](https://github.com/KaranSinghBisht/zink/tree/566786b3f0567306bbe3e10f9df321e6d7d351dd) disables QR in the synthetic showcase; its documented working QR flow uses a configured viewing wallet. We did not run it.
- [ZEC Invoice Preflight at 263fa59](https://github.com/panagot/ZCASH-INVOICE-preflight/blob/263fa59ebdd8e51302d235959e6fa92f2679c226/docs/REVIEWER.md) documents mainnet valid presets and a handoff derived from the same invoice. That did not establish an independent testnet order and renderer pair.

These exclusions were based on the published sources, not failed experiments on other people's checkout instances. The rehearsal is a local QA example, not an external integration.
