# Current review evidence

**Portable artifact:** [release/ZecGuard.html](../../release/ZecGuard.html) · SHA-256 **1a08f26fd40a6c4507768407f2f7f9c4c213902c53338c2522f3bc028ae17859**. Download the actual file from the reviewed revision, not a deployment. The public submission, participant name and Telegram URL are still for the owner to confirm.

| What to inspect | What the evidence shows |
| --- | --- |
| [No-build entry](../../README.md#try-it-in-under-a-minute-no-install) | Actual tracked HTML. Both checks open directly from the first screen, by click or keyboard. Back to my inputs restores the untouched form. Extra recipient then Matching invoice is the same packaged 0.05 ZEC story, with the recorded QR and Edit inputs controls preserved. |
| [First-run browser regression](../../e2e/first-run.spec.ts) | Desktop 1366×768 and phone 390×844: both primary examples fully visible. Invoice link is the default; Enter details is an explicit alternative. Memo status reports a proven match or clear paired difference without showing contents. With no reference the request is only decoded. No new exported terms. |
| [Independent Rust/QR proof](cross-tool-proof.md) | The two-step replay needs no preinstalled Rust on supported Linux: [verified official preparation followed by two actual locked offline Rust tests](no-preinstalled-rust-run.json), and two ordinary testnet QR requests generated from new synthetic fields by librustzcash and Segno. The portable UI independently checked recipient indices, amounts and memo bytes; the CLI decoded both with redacted status/exit 3. No network transaction or wallet test. |
| [Consumer release gate](../../examples/cross-tool/consumer/README.md) | Runnable local CI step replayed outside the ZecGuard source directory. It exports a reference from a separately frozen structured ledger, passes both correct pairs, blocks one different-amount pairing, and blocks missing and unknown references. This is staged consumer CI, not external adoption. |

For just the tracked artifact and ready examples, no install is needed. On a clean checkout, the following checks are independent of any external merchant service. The last command needs a [trusted local Chrome/Chromium](../QA-EVIDENCE.md#repeat-the-checks).

    sha256sum -c docs/evidence/cross-tool-artifacts.sha256
    npm ci --ignore-scripts --no-audit --no-fund
    npm run lint
    npm run build
    npm run verify:judge
    node --test tests/consumer-gate.test.ts
    npm run test:offline

The [original ZIP-321 corpus receipt](zip321-interop.md), [staging simulation](checkout-rehearsal.md), and [earlier browser receipts](../QA-EVIDENCE.md) are historical records with their own artifact hashes and limits. Not verifying a wallet, external checkout, or production/payment flow is intentional. An external-library QR drawn from our synthetic briefing is not an artifact from an external merchant.
