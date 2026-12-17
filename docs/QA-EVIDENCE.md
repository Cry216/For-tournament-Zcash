# Verification evidence by build

For the current reviewed bundle and exact no-build path, see the [current evidence index](evidence/README.md). The table below describes earlier builds; its browser evidence does not transfer to a different HTML hash.

The application is identified by the full SHA-256 of `release/ZecGuard.html`. Each receipt names the source commit actually checked. A later documentation-only commit has a different Git SHA even when the HTML is identical. A result for different HTML bytes does not carry over.

| Source checked | Portable HTML SHA-256 | What was actually tested |
| --- | --- | --- |
| Original public QA V2 (`8ed40466f643e66346ad6d499aa71d4833df28f9`) | `d74185962f22531ba57fa4003b5240a9cabcb19f0703f35e5533b442df6cbcef` | Cloud rebuild matched byte-for-byte; four CLI cases passed. A separate Windows Chrome 159.0.8154.59 / Playwright 1.66.0 run passed two offline scenarios on the older file. A same-profile close/reopen check found no prior result. This does **not** verify the current HTML. |
| Public follow-up (`5ffe6724a0ddd39cd57073ebaedfe0b093b313f3`) | `f2ee4469c787182683220b417b331059f57415f1983f6f0f21765263f133405a` | Independent clean review: matching build, lint/typecheck, four CLI outcomes, 51 upstream cases plus one inventory check, and 3/3 portable tests twice in Google Chrome Headless Shell 160.0.8195.19 / Playwright 1.66.0. This was separate from the private Windows check for these same bytes and the older two-case Windows check. |
| Offline runner follow-up (`703d822521f49530f27d3b261e96b7e900f512f6`) | `f2ee4469c787182683220b417b331059f57415f1983f6f0f21765263f133405a` | Clean clone of this exact source: unchanged build, lint/typecheck, four CLI outcomes, 54 Node checks and three portable browser scenarios. The [sanitized machine-readable receipt](evidence/portable-f2ee4469.json) records the actual versions and observations. |

## Repeat the checks

In a fresh checkout, with Node 24, run:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run lint
npm run build
sha256sum release/ZecGuard.html
npm run verify:judge
node --test tests/offline-config.test.ts tests/vectors.test.ts
npm run test:offline
```

Use `npm ci --offline --ignore-scripts --no-audit --no-fund` if the matching npm cache is already present (the receipt used that option). On PowerShell the hash command is `Get-FileHash release/ZecGuard.html -Algorithm SHA256`. The CLI gate checks exits 0/1/2/3 and their parsed redacted JSON objects; its own exit is 0 when all four pass. The 54 Node checks comprise 51 upstream cases (valid and invalid), one inventory check and two runner tests.

The offline runner uses an installed Playwright Chromium or the standard Chrome channel. For a **trusted** Chrome/Chromium executable already installed at a nonstandard location, specify the absolute path:

```sh
ZECGUARD_CHROME_PATH="/absolute/path/to/approved/chrome" npm run test:offline
```

PowerShell: set `$env:ZECGUARD_CHROME_PATH = 'C:\Path\To\chrome.exe'`, run `npm run test:offline`, then `Remove-Item Env:ZECGUARD_CHROME_PATH` if no longer required. The override chooses an executable, not a user browser profile. Invalid paths fail before tests start. If no supported browser is available, record `NOT RUN`, not `PASS`. A manual file open does not verify requests or storage.

The suite opens the actual built file in an isolated context put offline before navigation, without Vite. Only expected local file navigations were observed, the redacted export matched the expected parsed object, and observable storage did not increase after comparison/reload. This is not verification of every browser, the device or extension behavior. Report unavailable storage observations separately from zero. Agreement with a separately trusted reference does not prove ownership or settlement.
