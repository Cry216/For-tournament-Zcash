# ZIP-321: independent parser agreement and evidence limits

This checks the meaning of payment requests, not a wallet, address ownership, use of a chain, or settlement. No accounts, keys, wallet, node or funds are needed. Never fund the example addresses.

## What passed

| Claim | Evidence |
| --- | --- |
| Independent parser agreement | The published [librustzcash zip321 0.11.0](https://crates.io/crates/zip321/0.11.0) executed separately from JavaScript on the same pinned corpus. The dedicated Cargo test ran **1** test covering **22** fixtures in the upstream valid group; the selected JavaScript tests ran **22** tests. For nonempty requests, both compared addresses by output index, amounts as integer zatoshis, memo bytes, label, message and other parameters to the same fixture expectations. |
| Two testnet request entry points | Offline portable HTML and CLI passed **2** scenarios: spec_valid_single_sapling_amount_memo_message and spec_valid_multi_recipient. The UI verified each output's index, address, amount and supplied memo bytes, and the published message in the single-output case. The CLI returned the expected redacted JSON and exit **3** (decoded; no reference invoice) in both. |
| Project demo control | A separate Cargo test ran **1** test over the four existing project URI fixtures. It verified the matching invoice and that the split request retains the sum with different outputs. This is an internal control, not independently produced data. |
| Provenance of the request URIs | All four valid JSON files were fetched for byte comparison from [ZecDev at f76de74ac483b9c75dbbfa1ffc40ca170a0892be](https://github.com/zecdev/zcash-zip321-test-vectors/tree/f76de74ac483b9c75dbbfa1ffc40ca170a0892be/vectors/valid). Each was identical to its already-bundled copy. These are existing public conformance fixtures, not a new dataset or a sample of external customer traffic. |
| Independent QR origin | **NOT RUN.** No qualifying pre-existing independent testnet PNG was verified for these cases. The UI/CLI checks above supply a text URI. Existing project PNGs and the internal order-pairing rehearsal do not establish external QR compatibility or independent checkout data. |

The valid group includes 20 nonempty requests (testnet and one regtest) and two empty requests. Rust accepts both empty objects; ZecGuard intentionally rejects them as NO_PAYMENTS. That is a separate application rule, not parser equivalence for all input. The new run did not rerun the 29 cases in the upstream invalid group or the separate uppercase-amount test. No integration with a wallet, third-party checkout or live network was exercised. The upstream [ZIP-321 standard](https://zips.z.cash/zip-0321) describes the fields; it does not itself verify implementation behavior.

## Pinned inputs and environment

Private runtime base: commit ef47ca3f2230aae4487ea7507eb38eb7a76737f4. The rebuilt portable HTML was byte-identical to that base (SHA-256 f395dcaacf9bb47f38304475071f2ee31fd3cb92c59725defdd55aee36d0f501). The legacy attempt on an earlier checkout could not fetch the Rust components; this is a new run.

- Linux x86_64, Rust and Cargo [1.91.1](https://blog.rust-lang.org/2025/11/10/Rust-1.91.1/), target x86_64-unknown-linux-gnu; Node 24.24.0, Playwright 1.66.0, Chrome Headless Shell 160.0.8195.19.
- Rust compiler revision ed61e7d7e242494fb7057f2657300d9e77bb4fcb; Cargo revision ea2d97820. The official 1.91.1 manifest SHA-256 was 483bb8b271168ee654e3be4f111beefa23b9d0c8b7f4a563a8278978dbe982e5. The official cargo, rustc and rust-std component files matched the manifest checksums and were extracted to a temporary prefix.
- Interop [Cargo.lock](../../interop/Cargo.lock) SHA-256: 0f5d523953e625a8969454b7c391e7043349be93667beb2defbb53be2f9a9ba1. The official ZIP-321 crate archive SHA-256 matched its lock entry, e59a6c6294138d4730a3e8ac5b1fc37260f38b2e3925a54690fa02a4aafbf5a4. All 42 registry archives named in the lock matched their recorded checksums.
- Cargo metadata for the host resolved 36 packages; 21 declared an MSRV, the highest was 1.91, and 15 did not declare one. Rust 1.91.1 compiled the tested target. No dependency or lockfile changed.

| Valid fixture | SHA-256 of both copies |
| --- | --- |
| amounts.json | 5f67f30bd84ef02ba281fca2a013c4efe91e3b7de7033d009acdfd49ab9c491c |
| memos.json | 998a4027004dddd0bf9f96e42c29e77f3b32672d8833155ac41e16f1945a13f1 |
| spec-examples.json | 000e0d3183d3002978430f738ff902a69ba9574277884884eecff8232e30dfae |
| structure.json | 7df626c64d161acacf0b5e419770274f63df987f94964a7eb22de8caec72aad6 |

## Reproduce on a clean checkout

First use the pinned Rust 1.91.1 release and a platform linker. Populate the local package cache before running the offline commands below. This preparatory Cargo step needs network access on a cold cache:

    cargo fetch --locked --manifest-path interop/Cargo.toml

Run with the populated cache. We used Cargo's offline flag and CARGO_NET_OFFLINE=true; this is not a claim that the host lost network connectivity:

    cargo test --offline --locked --manifest-path interop/Cargo.toml --test zip321 valid_corpus_preserves_payment_fields -- --exact
    cargo test --offline --locked --manifest-path interop/Cargo.toml --test zip321 real_demo_has_equal_totals_and_distinct_recipients -- --exact

Only mark a Rust result PASS when each named test shows exactly one test run, passed and exit 0. If the verified toolchain or lock cache is unavailable, record NOT RUN rather than using a different engine. The existing tests read the fixtures directly and assert the parsed objects instead of comparing a checksum of a raw URI.

With the reviewed Node lock and a trusted browser available:

    npm ci --ignore-scripts --no-audit --no-fund
    npm run build
    node --test --test-name-pattern '^ZecDev / (spec_valid_|structure_|memo_|amount_)' tests/vectors.test.ts
    npm run test:offline -- --grep 'ZIP-321 external fixture'

The JS filter selected the 22 cases listed above. The browser starts in an offline context and opens the actual portable file. Its two tests launch the real CLI separately against a local copy of each public URI. See [the browser override](../QA-EVIDENCE.md#repeat-the-checks) for local Chrome installations.
