# Current review evidence

**Portable artifact:** [release/ZecGuard.html](../../release/ZecGuard.html) · SHA-256 **16cdb8f48aa1de461b0cc290d7da90b1ccc747dc0e10197a37d131b015f3ab67**. Download the actual file from the reviewed revision, not a deployment. The public submission, participant name and Telegram URL are still for the owner to confirm.

| What to inspect | What the evidence shows |
| --- | --- |
| [No-build entry](../../README.md#try-it-in-under-a-minute-no-install) | Actual tracked HTML. On the first screen, Try testnet examples goes to the fixtures by keyboard without changing a draft. Extra recipient then Matching invoice is the same packaged 0.05 ZEC story. The screenshots and controls used by the existing storyboard are unchanged. |
| [First-run browser regression](../../e2e/first-run.spec.ts) | Desktop 1366×768 and phone 390×844, shortcut fully visible. With no invoice the request only decodes. Identical strings still give a mathematical match and a source warning, now visible at the verdict. No new exported terms; memo remains hidden by default. |
| [Independent Rust/QR proof](cross-tool-proof.md) | Two actual locked offline Rust test invocations, and two ordinary testnet QR requests generated from new synthetic fields by librustzcash and Segno. The portable UI independently checked recipient indices, amounts and memo bytes; the CLI decoded both with redacted status/exit 3. No network transaction or wallet test. |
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
