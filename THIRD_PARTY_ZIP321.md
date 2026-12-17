# External interoperability fixtures

The files under [tests/vectors](tests/vectors/) are unmodified copies from the
[ZecDev ZIP-321 test-vector repository at f76de74](https://github.com/zecdev/zcash-zip321-test-vectors/tree/f76de74ac483b9c75dbbfa1ffc40ca170a0892be).
The [MIT license](tests/vectors/LICENSE) is included. The eight files from
upstream `vectors/{valid,invalid}` retain their original names. The
[schema](tests/vectors/schema/vector-schema.md) and [oracle report](tests/vectors/oracle-report.md)
describe the upstream corpus. The separate Rust check below is reproducible from this repository. See the [latest runner scope and external interoperability limits](docs/evidence/zip321-interop.md) for what was actually run.

## Reproduce the comparison

Run `npm test` for the browser and CLI core. With Rust 1.91 or newer and a linker,
run `cargo test --locked --manifest-path interop/Cargo.toml` for the independent
[zip321 0.11.0](https://docs.rs/zip321/0.11.0/zip321/) parser. The suites use the
same public data. No wallet, node or transfer is involved.

| Public cases | Rust reference | ZecGuard |
| --- | --- | --- |
| 20 nonempty valid links | Checks the payment fields against the vectors | Checks the same fields and the expected network |
| 2 empty links | Accepts an empty payment collection | Rejects both as `NO_PAYMENTS` |
| 28 invalid links, including Sprout | Rejects all 28 | Rejects all 28 |
| 1 well-formed testnet address used with a mainnet expectation | Parses the address without the application's network setting | Rejects it as `WRONG_NETWORK` |

The upstream report flags both Sprout and the wrong-network case as outside
its original oracle. The pinned Rust version now explicitly returns
`SproutRecipient(0)`. This is asserted by the test without editing the upstream data.
The application also distinguishes an absent memo from a present zero-byte memo,
compares exact memo bytes and refuses to value custom assets as ZEC.

The [demo regression](interop/tests/zip321.rs) also parses all four text fixtures.
The matching request equals the invoice in Rust. The split request keeps the
5,000,000-zatoshi total with two different recipients and values of 4,000,000
and 1,000,000. The changed-amount request totals 50,000,000. Node tests separately
decode the actual PNGs and compare the resulting payloads with these strings.
This establishes agreement for the tested cases only.

An additional interoperability test changes `amount` to `AMOUNT`. The JavaScript
library recognizes the field, while the pinned Rust parser preserves it as an
extension and leaves the amount unspecified. ZecGuard rejects that spelling on
both sides of a comparison. The original URI is never silently rewritten.

The example addresses in the inspector and the local demonstration come
from the same testnet fixtures. They are public test data. Never fund them.
