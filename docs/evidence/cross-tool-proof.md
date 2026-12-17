# Offline ZIP-321 evidence: independent Rust producer and PNG encoder

There are two distinct claims. The [existing reference-parser corpus](zip321-interop.md) is public data read by both implementations. The **new** QA-204 and QA-205 requests below were generated independently of ZecGuard, from **synthetic fields**. Neither claim proves compatibility with every wallet or a live merchant deployment.

## What we ran

| Step | Evidence |
| --- | --- |
| Independent parser | Official Rust/Cargo 1.91.1 and librustzcash zip321 0.11.0, using pinned checksums. The existing 22-fixture corpus test and the bundled demo control each ran exactly one selected Cargo test and passed offline. See the [machine-readable receipt](rust-offline-run.json). |
| Independent producer | A [small Rust driver](../../interop/producer/src/main.rs) calls librustzcash Payment::new and TransactionRequest::to_uri on two ordinary testnet orders. It does not call the ZecGuard parser or serializer. The only values reused from the [public ZecDev vector](https://github.com/zecdev/zcash-zip321-test-vectors/blob/f76de74ac483b9c75dbbfa1ffc40ca170a0892be/vectors/valid/spec-examples.json) are the two public testnet addresses. |
| Independent QR | The official [Segno 1.6.6 wheel](https://pypi.org/project/segno/1.6.6/) made each URI into one opaque 455×455 PNG. That tool is independent of both ZecGuard's ZXing reader and its bundled demo renderer. Two offline runs produced byte-identical [URIs and PNGs](../../examples/cross-tool/generated/). The URI/PNG outputs themselves are new synthetic artifacts, **not** official Zcash test vectors. |
| Actual tools | For each PNG, the [offline browser check](../../e2e/cross-tool-qr.spec.ts) asserted decoded URI bytes, each output index, address, integer amount rendered as ZEC, and memo bytes using an [independently prepared ledger](../../examples/cross-tool/authority/orders.json). The real CLI returned the exact redacted report and exit 3, meaning decoded with no invoice; it did not claim a match. Browser HTTP(S) request count was zero. |

The synthetic inputs and expected ledger were frozen in separate Git commits before generation. The ledger was prepared independently to the same written acceptance brief; it was not extracted from a generated URI or PNG. Its independence is a source-path check, not an external customer's records. The first output carries a test memo. The second has no memo. No account, keys, wallet, payment, network transaction, external merchant or customer data was involved.

## Inspect the frozen evidence without Rust

From the project root:

    sha256sum -c docs/evidence/cross-tool-artifacts.sha256
    npm ci --ignore-scripts --no-audit --no-fund
    npm run test:offline -- --grep 'offline cross-tool QR'

The browser tests use the tracked portable HTML, so a new build is not required for this check. With no npm, open that HTML in a supported Chrome/Chromium, choose **Testnet** and upload either PNG in examples/cross-tool/generated/. A decoded request should show two recipients. A trust verdict still requires an independently supplied invoice. See [browser setup](../QA-EVIDENCE.md#repeat-the-checks).

## Regenerate and verify the bytes

Install official Rust and Cargo 1.91.1 and prepare the cache once for each manifest using cargo fetch --locked. Use Python 3.10 or newer and the pinned wheels file from Segno's official release; the renderer verifies its SHA-256 before import. The tested host used Python 3.12.16. Do not download during the actual Rust or PNG step.

    export CARGO_NET_OFFLINE=true
    REPLAY="$(mktemp -d)"
    export CARGO_TARGET_DIR="$REPLAY/target"
    cargo test --offline --locked --manifest-path interop/Cargo.toml --test zip321 valid_corpus_preserves_payment_fields -- --exact
    cargo test --offline --locked --manifest-path interop/Cargo.toml --test zip321 real_demo_has_equal_totals_and_distinct_recipients -- --exact
    cargo run --offline --locked --manifest-path interop/producer/Cargo.toml -- examples/cross-tool/producer-orders.json "$REPLAY/generated"
    python3 scripts/cross-tool-render-qr.py /path/to/segno-1.6.6-py3-none-any.whl "$REPLAY/generated"
    diff -qr examples/cross-tool/generated "$REPLAY/generated"

No code or hashes depend on a wallet or on opening a checkout website. The independent parser, producer, encoder and application reader are distinct verification steps.
