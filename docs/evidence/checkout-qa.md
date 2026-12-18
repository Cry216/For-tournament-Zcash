# Internal rehearsal: test order pairing

**This is an in-house rehearsal, not evidence of an external checkout, adoption or live processing.** An independent reviewer used the actual CLI in a clean checkout at `703d822521f49530f27d3b261e96b7e900f512f6`, with Node 24.24.0. Its portable HTML SHA-256 was `f2ee4469c787182683220b417b331059f57415f1983f6f0f21765263f133405a`. The PNGs and references already existed under `public/examples/`; they are from the same fixture family, not separate order-system exports. Nothing was rendered or modified for this review.

The table is a historical receipt for the exact build above. On the current build, the B/B identical-link row returns exit 3 / inspected without a paired verdict. The valid A/A comparison and the wrong-order mismatch are unaffected.

From the root, use `node src/cli.ts --request <request.png> --network test`; when the row names a reference, add `--invoice <reference.txt>`. Replace the placeholders with the matching file paths below. Use only the existing public fixtures; never fund them.

| Check | Request | Reference | Expected and observed |
| --- | --- | --- | --- |
| Decode A | `public/examples/match.png` | none | Exit 3 / `inspected`, no agreement verdict |
| Decode B | `public/examples/amount.png` | none | Exit 3 / `inspected`, no agreement verdict |
| A against A | `public/examples/match.png` | `public/examples/invoice.txt` | Exit 0 / `match` |
| B against B | `public/examples/amount.png` | `public/examples/amount.txt` | Exit 0 / `match`; warning `IDENTICAL_INPUTS` (the QR decodes to exactly the same URI as the reference fixture) |
| B against A (ordinary test file mix-up) | `public/examples/amount.png` | `public/examples/invoice.txt` | Exit 1 / `mismatch`, only `amount` differs |

B against B is a positive equality control, not evidence of an independently sourced reference. The two decode checks reported both requests as valid but could not answer whether each was for the expected order. Asking that different question stopped the mispaired test order. The five commands finished without repository changes. One-run CLI elapsed ranges were 355–371 ms (decode) and 316–401 ms (comparison), including process startup. This is not user task time, sustained performance, a browser run, or a savings estimate.

**Where external validation stopped.** The two documented valid presets at [ZEC Invoice Preflight](https://github.com/panagot/ZCASH-INVOICE-preflight/blob/263fa59ebdd8e51302d235959e6fa92f2679c226/docs/REVIEWER.md) use mainnet; its handoff and QR use the same invoice. The [Zucchini reference checkout](https://github.com/zucchini-wallet/dapp-sdk/tree/main/examples/wallet-checkout) requires a testnet receiver and wallet and does not supply the needed self-contained pair of test orders. Neither system was executed. For an external proof, use pre-existing authorized testnet artifacts from a renderer plus separately sourced test order records. The internal rehearsal does not establish an external integration or market demand.
