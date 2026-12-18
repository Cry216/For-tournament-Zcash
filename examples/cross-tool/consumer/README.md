# Copyable testnet checkout release gate

This is a **staged consumer CI integration**, not an external business deployment. The script has no npm dependencies of its own. It consumes the test checkout PNG your renderer produced and an *independent structured order export*. It creates a temporary reference URI, runs the actual ZecGuard CLI from your reviewed checkout, and deletes the reference. Only controlled CI status, reason, warning codes and difference kinds go to stdout.

Copy checkout-gate.mjs into your staging QA project and use this as a local CI step (with your repository's actual paths):

    node qa/checkout-gate.mjs --zecguard /path/to/reviewed/ZecGuard --orders qa/order-export.json --order QA-204 --request qa/rendered.png

The ZecGuard checkout must already have its pinned npm dependencies installed. The separate [sample order export](../authority/orders.json) documents the testnet-only subset this example accepts: recipients, integer zatoshi amounts and optional memo text. Export this from your trusted test order system first. Do not reconstruct it from the rendered QR. The adapter doesn't replace an order system or support every ZIP-321 invoice feature.

- **0 / match:** the release step passes. This is a comparison of terms, not proof of origin. Confirm that the reference came from the order export.
- **1 / mismatch:** block release; the response names what differs.
- **2 / invalid or missing reference:** block release. Leaving out the order is not decode-only success.
- **3 / not compared:** block release. No comparison verdict is a non-pass. The gate also refuses older inspector reports that say match but carry the identical-input warning.

## Observed local CI control

The [consumer test](../../../tests/consumer-gate.test.ts) starts in a fresh directory outside ZecGuard, copies only the portable gate script, independent order export and the two QR artifacts, and launches the real inspector from its separate installed checkout. No GitHub Actions runner or outside merchant was involved.

| Checkout PNG | Staging order ID or reference | Result |
| --- | --- | --- |
| QA-204 | QA-204 | 0 / match |
| QA-205 | QA-205 | 0 / match |
| QA-205 | QA-204 | 1 / mismatch; one amount difference |
| QA-204 | Not supplied | 2 / missing reference |
| QA-204 | QA-206 (no corresponding row) | 2 / invalid reference |

The table above runs the real CLI with ordinary staged orders. A separate consumer contract test uses synthetic report stubs to verify that both a current inspected result and a legacy match carrying the identical-input warning fail closed. It does not run a checkout or decode a QR in the stub.

Both ordinary PNGs independently decoded to valid requests in the [cross-tool evidence](../../../docs/evidence/cross-tool-proof.md). The extra operation proved here is a fail-closed release step driven by an order ID and an existing structured export, without a human having to compose the reference URI. Of one staged mispairing, one was blocked; the two right-order controls were not blocked. This does not measure a merchant's workflow, production reliability, market demand or time savings.

Run the tested local gate exercise from ZecGuard:

    node --test tests/consumer-gate.test.ts

The gate uses Node's temporary directory to create the private reference file. If the system temporary disk is full or not writable, the gate blocks instead of skipping the comparison. On Linux or macOS choose a writable folder on a disk with space; no cache or user data needs to be deleted:

    mkdir -p /path/on/a/free/disk/zecguard-tmp
    TMPDIR=/path/on/a/free/disk/zecguard-tmp node --test tests/consumer-gate.test.ts

This recovery was checked using the same ordinary test order: the gate blocked with an unusable temporary path, then matched with a writable TMPDIR. Use the same writable TMPDIR for the actual gate command in CI. On Windows set TEMP and TMP in the process environment beforehand.
