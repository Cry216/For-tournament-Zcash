# ZecGuard submission handoff (draft)

No video or submission has been posted. Confirm the participant's public name, final Git commit and exact video post URL before submission. Keep actual contact information and affiliation out of this repository.

## Judge path (about one minute)

On GitHub, open release/ZecGuard.html at the version submitted. Click **Download raw file**, then open the downloaded HTML in Chrome. Click **Extra recipient** in the first screen. The two totals are 0.05 ZEC, but the recipients differ. Select **Matching invoice** for the positive control. No npm or wallet is needed for this route.

## Record one example (about 2 minutes, maximum 3)

Before recording, download invoice.txt, match.png and split.png from Developer kit or the repository. Use only the test data, close private tabs, and enlarge the app enough for the amounts to be readable. These three files are from the packaged demo. The staged checkout rehearsal and the cross-tool proof are separate from this recording. The 0.05 ZEC results, fixture bytes, upload flow, and Edit inputs control used by this storyboard are unchanged; the example buttons are now higher on the first screen. A displayed memo agreement is a check of the field, not a disclosure of its content.

| Aim | On screen | Suggested English |
| --- | --- | --- |
| 0:00–0:20 | Start on the red split-QR verdict. Point at the two equal 0.05 totals and the extra recipient. | “Both say 0.05 ZEC. But this QR requests 0.01 ZEC for an extra recipient. Checking the total alone wouldn't tell you.” |
| 0:20–0:55 | Open a new check on Testnet. Upload match.png and paste the trusted reference from invoice.txt. Press Inspect payment and show the match. | “ZecGuard checks what the QR asks for against a trusted invoice. In a real checkout, get that invoice from the order system, not from the QR.” |
| 0:55–1:35 | Edit the check, keep the invoice, remove the image and upload split.png. Inspect again. Point at 0.04 on output 0 and the extra 0.01 on output 1. | “I changed only the QR. The total is still the same, but the payment terms don't match. You can stop this checkout before release.” |
| 1:35–2:05 | Optional single CLI shot (the second command in the README, exit 1), or show the redacted export. End on the result. | “This is a test request, not a payment. You can also run the check in CI. A match is not proof of payment or ownership.” |

Record the screen with audible narration; a face camera or slides are not needed. Play the final recording end to end and verify the picture, sound and duration. Do not claim a wallet, real transfer, external checkout integration or external adoption. If omitting the CLI, show the working comparison and result on screen.

## Owner-only submission checklist

- [ ] Confirm your display name for the root README and confirm the solo role. Choose **Developer Tools & Infrastructure** as the one primary category; submit one project.
- [ ] Register individually on the [official Luma event page](https://luma.com/eujxqyi8). Confirm your eligibility in the [organizer FAQ](https://buildz.cash/#faqs). Use the same registration email in the form. A Kazakhstan +7 phone number and the required **University or organization** field belong in the form only. The participant must supply the actual values; don't add them here.
- [ ] Confirm pre-event work and reuse are credited and substantial AI assistance is disclosed in README. Be ready to explain how to obtain a trusted invoice independently and why the demo does not prove payment.
- [ ] Record the working demo (maximum three minutes) and post it in the official Telegram **Submission** topic. Check that the exact post link opens; replace the pending video URL in the README for the submitted version.
- [ ] Approve the final candidate for public GitHub access. On the exact final GitHub revision, check anonymously that the root README, file download, screenshot and evidence links work; then record the **full 40-character commit SHA**. A local candidate SHA is not a publicly accessible revision until the approved publication happens.
- [ ] In the [official submission form](https://buildz.cash/submit), enter the approved repository URL, full final SHA, exact Telegram post URL, selected category and owner contact/registration details. Verify submission before **20 December 2026, 23:59 (UTC+5)**. The organizer says the submission cannot be changed after the deadline.

The [organizer FAQ](https://buildz.cash/#faqs) and [official Luma listing](https://luma.com/eujxqyi8) were checked for the submission order, demo length and event timing. Luma summarizes the closing time as Sunday midnight; the organizer FAQ gives 23:59 UTC+5. The FAQ allows starting before the event, solo submissions and disclosed AI assistance; teams submit during Build Weekend. None of these statements verifies a particular entrant's registration or prize eligibility.

## Screenshot provenance

The README screenshot is a direct crop of the result panels from the tracked offline HTML. No graphical changes were made. Chrome Headless Shell 160.0.8195.19 opened the existing file in an offline context, without npm installation or a checkout build. The screenshot uses public synthetic split.png and invoice.txt, and selected Testnet. The only visible address is public testnet fixture data. No personal data or wallet access was used. Both totals were 0.05 ZEC, the report showed two differences, and the browser made no HTTP(S) requests.

- Portable HTML SHA-256: 1a08f26fd40a6c4507768407f2f7f9c4c213902c53338c2522f3bc028ae17859
- [Screenshot](evidence/media/testnet-invoice-mismatch.png) SHA-256: b459240388ad36f523445a21e8538c63f90ba4e2d7e1d81729c8f962d1b9c8f0
