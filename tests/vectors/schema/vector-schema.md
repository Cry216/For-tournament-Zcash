# ZIP-321 conformance vector schema

Each file under `vectors/valid/` and `vectors/invalid/` is a JSON array of
vector objects. All vectors within a directory tree share one of the two
shapes below. Vector `name` values are `snake_case` and unique across the
**entire** corpus (not just within one file), so a vector can always be
addressed unambiguously as e.g. `spec_valid_multi_recipient` regardless of
which file it lives in.

## Valid vector shape (`vectors/valid/*.json`)

```json
{
  "name": "spec_valid_multi_recipient",
  "description": "one transparent + one sapling recipient with unicode memo (spec example 2)",
  "uri": "zcash:?address=tmEZ...&amount=123.456&address.1=ztestsapling1...&amount.1=0.789&memo.1=VGhp...",
  "network": "test",
  "payments": [
    { "index": 0, "address": "tmEZ...", "amountZat": 12345600000, "memoBase64": null, "label": null, "message": null, "other": [] },
    { "index": 1, "address": "ztestsapling1...", "amountZat": 78900000, "memoBase64": "VGhp...", "label": null, "message": null, "other": [] }
  ],
  "canonicalUri": null,
  "oracleSkip": false,
  "oracleSkipReason": null
}
```

Field semantics:

- `uri` -- the exact ZIP-321 URI string, byte-for-byte. This is the primary
  input a conformance test feeds to both the Rust oracle and the
  Swift/Kotlin implementations under test.
- `network` -- one of `"main"`, `"test"`, `"regtest"`. This is the network
  context the vector is intended to be interpreted under; it is independent
  of what any embedded address happens to encode (see the wrong-network
  vector in `vectors/invalid/addresses.json` for a case where the two
  deliberately disagree).
- `payments` -- an array of payment objects, one per distinct `paramindex`
  present in the URI (including the empty paramindex, represented as
  `index: 0`), ordered by ascending index. `paramindex` values need not be
  sequential or include 0 (see ZIP-321 "URI Semantics"), so a payments array
  is not guaranteed to start at 0 or have no gaps.
  - `index` -- the payment index; `0` denotes the empty `paramindex`.
  - `address` -- the recipient address string, exactly as it appears in the
    URI (no transformation).
  - `amountZat` -- the amount in zatoshis as an integer (1 ZEC =
    100_000_000 zatoshis), or `null` if no `amount` parameter is present at
    that index. Always computed with exact integer arithmetic from the
    decimal ZEC string -- never via floating point.
  - `memoBase64` -- the `memo` parameter's value exactly as it appears in
    the URI (the base64url-without-padding string, not decoded), or `null`
    if no `memo` parameter is present. Note the difference between `null`
    (no memo parameter at all) and `""` (a `memo=` parameter present with an
    empty value, which decodes to a valid zero-length memo).
  - `label` / `message` -- the **decoded** (percent-decoded) string values
    of the `label`/`message` parameters, or `null` if absent. As with
    `memoBase64`, an empty string (`""`) is distinct from `null`.
  - `other` -- an array of `[name, decodedValue]` pairs for every
    unrecognized, non-`req-`-prefixed parameter at that index, in the order
    encountered. Values are percent-decoded per the `otherparam` grammar.
- `canonicalUri` -- always `null` in this repository as committed. A later
  task populates this field from the Rust reference implementation's
  `TransactionRequest::to_uri()` output for each vector's parsed request, to
  support round-trip conformance checks. Consumers should treat a `null`
  here as "not yet verified", not as "no canonical form exists".
- `oracleSkip` / `oracleSkipReason` -- see "Oracle-skipped vectors" below.

## Invalid vector shape (`vectors/invalid/*.json`)

```json
{
  "name": "spec_invalid_missing_base_address",
  "description": "missing a payment address at the empty paramindex",
  "uri": "zcash:?amount=3491405.05201255&address.1=ztestsapling1...&amount.1=5740296.87793245",
  "network": "test",
  "error": "recipientMissing",
  "oracleSkip": false,
  "oracleSkipReason": null
}
```

- `uri`, `network` -- same semantics as the valid shape.
- `error` -- one of the shared error discriminants below, naming the reason
  the URI MUST be rejected.
- `oracleSkip` / `oracleSkipReason` -- see below.

## Error discriminants

These are shared across the Rust oracle and all consumer libraries. They
are a coarser, cross-language-friendly categorization of rejection reasons
than the Rust `Zip321Error`/`PaymentError` enums (several discriminants
below collapse onto the same Rust `ParseError(String)` variant internally,
since the Rust nom-based parser does not always distinguish the semantic
cause of a grammar failure). Assignments below reflect a best effort at the
time this corpus was authored; the later oracle-verification task is
expected to adjudicate and correct any that turn out to be mismatched with
the actual Rust behavior.

| discriminant | meaning |
| --- | --- |
| `invalidBase64` | a `memo` value was not valid base64url (without padding). |
| `memoBytesError` | a decoded memo exceeded 512 bytes or failed a UTF-8 validity check the memo format requires. |
| `transparentMemo` | a `memo` was supplied for a payment whose address cannot receive memos (transparent). |
| `zeroValuedTransparentOutput` | a zero-valued `amount` was requested for a transparent recipient, disallowed by consensus. |
| `tooManyPayments` | the request specified more payments than the format / transaction limits allow. |
| `duplicateParameter` | the same parameter name occurred more than once at the same `paramindex`. |
| `recipientMissing` | a `paramindex` has non-address parameters but no matching `address`/`address.N` parameter. |
| `invalidAddress` | the address string is not a valid encoding of a supported address type (bad checksum, mixed-case bech32, wrong network, Sprout, etc). |
| `unknownRequiredParameter` | a `req-`-prefixed parameter was present that the parser does not recognize. |
| `invalidParamIndex` | a `paramindex` was malformed: leading zero(s), or the numeric value exceeds the permitted range. |
| `amountExceededSupply` | an `amount` parsed to a numeric value but exceeds `MAX_MONEY` (21,000,000 ZEC). |
| `amountInvalid` | an `amount` value is malformed or otherwise not a legal amount (negative, missing whole/fractional part, arithmetic overflow while parsing). |
| `invalidURI` | the URI violates the top-level ZIP-321 grammar itself (illegal percent-encoding placement, `//` authority component, etc), independent of any specific parameter's semantics. |
| `parseError` | a catch-all for structural parse failures not covered by a more specific discriminant above (e.g. the empty string, which has no `zcash:` prefix to even begin parsing). |

## Oracle-skipped vectors

Some vectors encode expectations that the librustzcash `zip321` crate --
used as the Rust reference oracle by the later mechanical-verification task
-- cannot currently adjudicate, either because it does not perform the
check at all (network enforcement) or because it currently accepts input
that ZIP-321 says implementations should reject (Sprout addresses). These
vectors are marked `"oracleSkip": true` with a human-readable
`oracleSkipReason`, and the oracle-verification task should not fail the
corpus build over them -- it should verify everything else about the
vector (URI parses/doesn't parse per the *other* aspects encoded, if
applicable) and leave the skipped assertion for consumer-library-level
tests instead.

As of this writing, two categories are skipped:

1. **Wrong network.** A syntactically and semantically valid testnet
   Sapling address, asserted under `"network": "main"`. librustzcash's
   `zcash_address` crate (which the `zip321` crate uses for address
   parsing) parses addresses network-agnostically at the point where
   ZIP-321 request parsing happens; per the ZIP-321 spec text, checking
   the address against the *expected* network is something the spec says
   an implementation "SHOULD" do when the intended network is known from
   context -- but the Rust reference used here as the oracle does not wire
   that check into `TransactionRequest::from_uri`. Enforcing it is left as
   a consumer-library responsibility.
2. **Sprout addresses.** ZIP-321 states Sprout addresses "MUST NOT be
   supported in payment requests", but the reference `ZcashAddress` type
   parses Sprout address strings successfully (it has a dedicated `Sprout`
   address kind), and the `zip321` crate does not add a check on top to
   reject them. Consumer libraries must add this rejection themselves.
