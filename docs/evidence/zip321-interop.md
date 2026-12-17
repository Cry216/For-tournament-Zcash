# ZIP-321: known-corpus proof and remaining boundary

The public ZecDev fixture file [at `f76de74ac483b9c75dbbfa1ffc40ca170a0892be`](https://github.com/zecdev/zcash-zip321-test-vectors/blob/f76de74ac483b9c75dbbfa1ffc40ca170a0892be/vectors/valid/spec-examples.json) is byte-identical to its copy in this repository. The file SHA-256 is `000e0d3183d3002978430f738ff902a69ba9574277884884eecff8232e30dfae`. It contains the existing benign `spec_valid_multi_recipient` testnet vector, with two outputs. It was already covered by the pinned corpus; the extra check confirms lineage and that the named case actually ran, not additional coverage.

```sh
node --test --test-name-pattern '^ZecDev / spec_valid_multi_recipient$' tests/vectors.test.ts
```

Observed: 1 selected, 1 passed, 0 failed. The inspected output fields equal the benign upstream fixture's documented values. The complete suite still checks 51 upstream cases plus one inventory control. That is not 51 valid payment requests.

- **Fresh Rust independent-engine execution: `NOT RUN`.** The checkout pins `zip321` 0.11.0 and includes the command below. This environment had no Rust/Cargo preinstalled. The official Rust 1.91.1 manifest checksum verified, but its component downloads timed out. No substitute or silent fallback was used.
- **New external runtime interoperability: not established.** [ZEC Invoice Preflight at `263fa59…`](https://github.com/panagot/ZCASH-INVOICE-preflight/blob/263fa59ebdd8e51302d235959e6fa92f2679c226/README.md) is a separate single-payment implementation, but its available documented valid presets use mainnet. [Zerynex at `256a09e…`](https://github.com/Oluwa-Laughter/zerynex/blob/256a09e8eab5fa11df9fb17c9c91ca9350155ea3/src/payments.rs#L443-L469) is a separate implementation with the same known multi-output example; treating it as new data would count the same vector twice. Neither implementation was executed or used to interact with a live checkout. The [internal pairing test](checkout-qa.md) is distinct and does not change this status.

When an installed supported Rust toolchain and linker are available, the existing benign valid-corpus check is:

```sh
cargo test --locked --manifest-path interop/Cargo.toml --test zip321 valid_corpus_preserves_payment_fields -- --exact
```

Require the result to say that one test ran; a zero-test filter is not positive evidence. Keep reference-parser semantics separate from the application's network and invoice policy. No wallet, private inputs, funds, or node are needed by these fixture checks.
