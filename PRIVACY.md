# TX Shield privacy policy

Web3 TX & Approval Shield inspects the text you paste into its popup on your device. The extension makes zero network calls. It has no host access, analytics, remote rules, wallet connection, account registration or signing capability.

Pasted payloads and batch results live in popup memory until the popup closes. Choosing **Save to history** stores the decoded report, findings and inspection time in Chrome's local extension storage. History is limited to the latest 100 reports and approximately 3.5 MB. A report can contain addresses, token amounts, deadlines and transaction details. Use **Audit history → Clear history** to erase saved reports, including after removing a license.

Pro activation stores the signed license locally. Its claims contain a random license ID, purchase channel and issuance time, with optional expiry. The popup verifies the Ed25519 signature on-device. Pro settings store your allowlist, expected verifier and rule thresholds locally. Removing the extension clears its local storage.

Copying a note places decoded data on your system clipboard. CSV and JSON exports are files you choose to download. You control the clipboard and exported files independently of the extension.

Payments happen outside the extension. Paddle processes a purchase through the seller's checkout. USDC transfers are public on the chosen blockchain. The extension receives no payment credentials or transaction receipts.
