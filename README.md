# ZecGuard

Hi, I'm Ismail. I built ZecGuard to compare a checkout QR with a separate Zcash invoice before release.

The shop's invoice says **0.05 ZEC**. So does the QR. But the QR asks for **0.04** for the shop and **0.01** for a second address. Checking just the total would miss that.

## Try it in under a minute (no install)

**[Download ZecGuard.html](https://github.com/Cry216/For-tournament-Zcash/releases/download/zecguard-build-weekend-2026/ZecGuard.html)** and open the saved file in Chrome. You can disconnect now. The examples use test data; you don't need a wallet or any ZEC.

1. Click **Matching invoice**. You'll see **Invoice matches**: one address, 0.05 ZEC.
2. Click **Back to my inputs**, then **Extra recipient**. You'll see **Invoice mismatch**. Under **Differences**, look for **Amount changed** and **Extra recipient**. The invoice and the total are unchanged.

![Offline report: both totals are 0.05 ZEC, but the QR lists a second recipient.](docs/evidence/media/testnet-invoice-mismatch.png)

Prefer to watch? [Here's my 59-second walkthrough with English captions](docs/demo/zecguard-demo.mp4). If GitHub shows a file page instead of a player, choose **Download raw file**.

## 1. Team

I'm the only participant. This is my entry in **Developer Tools & Infrastructure** at Zcash Build Weekend Kazakhstan 2026.

I chose the checkout problem and demo, reviewed the work and recorded the narration. OpenAI Codex generated substantial parts of the design, code, tests and docs. I also used AI tools for screen capture, editing and captions.

I started before the event. The prototype, offline HTML, CLI, examples, automated checks, staging tests and external checkout compatibility test were in place before Build Weekend.

## 2. Project Description

Use the final QR or payment link from your checkout. Take the expected terms from a separate source you trust, such as an order export. Use the order export for the reference, not data extracted from the same QR.

Why check the QR itself? In [ZecHub issue #1246](https://github.com/ZecHub/zechub-wiki/issues/1246), the interface showed 0.0001 ZEC but the QR requested 0.05. That's a different case from the two-recipient demo above. A QR can be readable and still ask for the wrong payment.

## 3. Zcash Integration

A [ZIP-321 payment link](https://zips.z.cash/zip-0321) can list more than one Zcash recipient. ZecGuard reads the link directly or decodes it from a PNG with ZXing. The [browser and CLI comparison](src/core/compare.ts) checks addresses, amounts in whole zatoshis, memo bytes, labels, messages and optional fields. It checks network compatibility and ignores the order of otherwise identical recipients.

**Try a QR from another checkout.** I used the unmodified Shielded ZEC Checkout demo to generate QR codes for two synthetic testnet orders, each totaling **0.07 ZEC**. Both match their own invoices. QR B with invoice A does not: A expects 0.07 for one address, but B asks for 0.05 there and 0.02 elsewhere.

To repeat it, open the HTML above, set **Testnet**, upload [QR B](docs/evidence/external-checkout/assets/POS-B.png) under **QR image**, paste the contents of [invoice A](docs/evidence/external-checkout/assets/invoice-POS-A.txt) into **Invoice link**, then click **Inspect payment**. Use **Download raw file** to save the PNG from GitHub. [See the expected result](docs/evidence/external-checkout/assets/POS-B-QR__POS-A-invoice.png).

The [original capture](docs/evidence/external-checkout/README.md) used build `f42ec6d`; the [current browser and CLI checks](docs/QA-EVIDENCE.md#current-review) reused those PNGs. A [separate test](docs/evidence/cross-tool-proof.md) used librustzcash to generate two payment links and Segno to encode them as QR images. These tests didn't involve a live wallet, a merchant deployment or a payment.

## 4. Installation

The [offline demo](#try-it-in-under-a-minute-no-install) needs no installation. For source development or the CLI, use Node 24 (or Node 22.18+ on the 22.x line). From the repository root:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
```

Open `release/ZecGuard.html`. The build needs the npm packages; the finished file needs no server, API key or internet connection.

## 5. Running the Project

In the browser, select the expected network. Supply a QR PNG or payment link, then a separate invoice link (or **Enter details** for one recipient). Click **Inspect payment**. For local UI development, run `npm run dev`.

For the same check in a terminal, run these separately:

```sh
node src/cli.ts --request public/examples/match.png --invoice public/examples/invoice.txt --network test
node src/cli.ts --request public/examples/split.png --invoice public/examples/invoice.txt --network test
```

The first exits **0** (match). The second exits **1** (mismatch), on purpose. **2** means invalid input. **3** means decoded, not compared: no invoice was supplied, or the two links were identical. Different text doesn't prove independent origin. The [staged checkout gate](examples/cross-tool/consumer/README.md) checks an order export and lets only a match pass.

## 6. Testing

```sh
npm test
npm run verify:judge
npm run test:offline
```

The [recorded run](docs/QA-EVIDENCE.md#current-review) passed 77 Node tests, four CLI checks and 15 offline browser tests. The browser tests open the actual HTML from disk. They need a supported local Chrome or Chromium; see [browser setup](docs/QA-EVIDENCE.md#repeat-the-checks). Credits: [third-party notices](licenses/README.md) and [ZecDev test vectors](THIRD_PARTY_ZIP321.md).

## 7. Project Limitations

- A match means the request agrees with the invoice you supplied. It doesn't tell you who owns the address, authenticate the invoice, or tell you anyone paid. ZecGuard doesn't sign or send transactions.
- The portable app doesn't upload inputs or save inspection history. The on-screen report shows payment details; the exported JSON omits addresses, amounts, memo text, labels, messages and raw inputs. A memo in a payment link is readable by anyone who has the link. ZecGuard can't protect your clipboard, extensions or downloaded files.
- Use one clear QR in an opaque, static, non-interlaced PNG, up to 8 bits per channel, 5 MiB, 12 megapixels and 6,000 pixels per side. Export a JPEG as PNG rather than just renaming it.
- ZEC only. Some transparent addresses are valid on both testnet and regtest. The network setting checks compatibility; it doesn't tell you which chain was used.

## 8. Demo

[Get the offline app](https://github.com/Cry216/For-tournament-Zcash/releases/download/zecguard-build-weekend-2026/ZecGuard.html) · [Watch the walkthrough](docs/demo/zecguard-demo.mp4) · [Browse the verification evidence](docs/evidence/README.md)

If you want to check your download, the [release HTML](https://github.com/Cry216/For-tournament-Zcash/releases/tag/zecguard-build-weekend-2026) (tagged at `8dae7bd`) and the [copy in this repository](release/ZecGuard.html) have the same SHA-256: `a2f819993252544e0a6ab3a370b945408d876011cc02810f48f58d8399830d5c`.
