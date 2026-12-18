# Verification evidence by build

## Current review

Start with the [current evidence index](evidence/README.md) or the [no-install demo](../README.md#try-it-in-under-a-minute-no-install).

The reference-confidence update changes the previous identical-link warning to an inspection without a comparison verdict. A fresh Linux run on this source checked Node 24.24.0 and Chromium 158.0.8127.0: **77 Node**, **15 offline browser** and **4 judge CLI** checks passed. CLI/HTML also agreed on all three shipped external-POS fixture pairs in an offline browser (two matches and one wrong-order mismatch; no HTTP(S) requests). Lint, type checking and deterministic rebuild passed. The browser and CLI did not open a wallet. The historical external-POS capture and replay remain pinned to ZecGuard `f42ec6dca04899aa28856434806f6a8d2cefdebf`; this update reran the comparison against its saved PNGs on the new build, not the archived capture harness on a different revision.

### Previous build receipt

A fresh Linux run used the source from `e68acb220fd0032a359582b60a97a3dfb7c37553`, Node 24.24.0 and Chrome Headless Shell 160.0.8195.19. It checked the tracked [portable HTML](../release/ZecGuard.html) before rebuilding it.

| Check | Result on that revision |
| --- | --- |
| Artifact checksums | All nine listed hashes matched. |
| Full Node suite (`npm test`) | **76 passed**, zero failed or skipped, including the staged consumer gate. |
| Judge CLI (`npm run verify:judge`) | Four cases passed: match (0), mismatch (1), invalid (2) and decode without invoice (3). |
| Offline browser suite (`npm run test:offline`) | **15 passed**, including the first-run desktop and phone paths, testnet QR fixtures, input handling and redacted export. |
| Lint, type check and build | Passed. The rebuilt HTML matched the tracked SHA-256: `1a08f26fd40a6c4507768407f2f7f9c4c213902c53338c2522f3bc028ae17859`. |

The browser checks use the frozen QR files. Rust/Segno generation was not rerun in this review; see the separate [replay evidence](evidence/cross-tool-proof.md). This is not a live wallet, payment or external merchant test.

## Repeat the checks

From the repository root in a fresh checkout with Node 24:

```sh
sha256sum -c docs/evidence/cross-tool-artifacts.sha256
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify:judge
npm run test:offline
npm run lint
npm run build
sha256sum release/ZecGuard.html
```

Use `npm ci --offline --ignore-scripts --no-audit --no-fund` if the matching cache is already present. On PowerShell the HTML hash command is `Get-FileHash release/ZecGuard.html -Algorithm SHA256`. The browser suite tests the tracked HTML before rebuilding and does not require Vite to serve it.

The offline runner uses an installed Playwright Chromium or the standard Chrome channel. For a **trusted** Chrome/Chromium executable already installed at a nonstandard location, specify the absolute path:

```sh
ZECGUARD_CHROME_PATH="/absolute/path/to/approved/chrome" npm run test:offline
```

PowerShell: set `$env:ZECGUARD_CHROME_PATH = 'C:\Path\To\chrome.exe'`, run `npm run test:offline`, then `Remove-Item Env:ZECGUARD_CHROME_PATH` if no longer required. The override chooses an executable, not a user browser profile. Invalid paths fail before tests start. If no supported browser is available, record `NOT RUN`, not `PASS`. A manual file open does not verify requests or storage.

## Historical receipts

Each receipt applies to the exact source checked and the SHA-256 of its portable HTML. A different Git commit can contain identical HTML; results for different HTML bytes do not carry over.

| Source checked | Portable HTML SHA-256 | What was actually tested |
| --- | --- | --- |
| Original public QA V2 (`8ed40466f643e66346ad6d499aa71d4833df28f9`) | `d74185962f22531ba57fa4003b5240a9cabcb19f0703f35e5533b442df6cbcef` | Cloud rebuild matched byte-for-byte; four CLI cases passed. A separate Windows Chrome 159.0.8154.59 / Playwright 1.66.0 run passed two offline scenarios on the older file. A same-profile close/reopen check found no prior result. This does **not** verify the current HTML. |
| Public follow-up (`5ffe6724a0ddd39cd57073ebaedfe0b093b313f3`) | `f2ee4469c787182683220b417b331059f57415f1983f6f0f21765263f133405a` | Independent clean review: matching build, lint/typecheck, four CLI outcomes, 51 upstream cases plus one inventory check, and 3/3 portable tests twice in Google Chrome Headless Shell 160.0.8195.19 / Playwright 1.66.0. This was separate from the private Windows check for these same bytes and the older two-case Windows check. |
| Offline runner follow-up (`703d822521f49530f27d3b261e96b7e900f512f6`) | `f2ee4469c787182683220b417b331059f57415f1983f6f0f21765263f133405a` | Clean clone of this exact source: unchanged build, lint/typecheck, four CLI outcomes, 54 Node checks and three portable browser scenarios. The [sanitized machine-readable receipt](evidence/portable-f2ee4469.json) records the actual versions and observations. |

The **54 Node checks** in the `703d822521f49530f27d3b261e96b7e900f512f6` receipt came from the historical targeted run of `tests/offline-config.test.ts` and `tests/vectors.test.ts` (two runner checks, one inventory check and 51 upstream cases). They are not the count for the current full suite.

In that historical offline browser run, the redacted export matched the expected parsed object and observable storage did not increase after comparison or reload. This is not verification of every browser, device or extension. Report unavailable storage observations separately from zero. Agreement with a separately trusted reference does not prove ownership or settlement.
