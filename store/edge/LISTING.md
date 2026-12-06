# Microsoft Edge Add-ons listing

## Store fields

| Field | Draft value |
| --- | --- |
| Name | Web3 TX & Approval Shield |
| Language | English (United States) |
| Category | Developer tools |
| Short description | Inspect EVM calldata, typed signatures and Solana instructions offline before signing. |
| Product and checkout | https://buy.sicbot.cn/web3-tx-shield |
| Privacy policy | https://buy.sicbot.cn/privacy/ |
| Support and license fulfillment | zjmaspire@gmail.com |
| Pricing | Free inspector with optional USD 39 one-time Pro license |
| Search terms | EVM calldata, token approval, EIP-712, Permit2, Solana, transaction inspector |

## Description

Paste a transaction payload before you sign. Web3 TX & Approval Shield decodes supported EVM calls, EIP-712 signing requests and Solana instructions in your browser. See who can spend tokens, how much an approval allows and which fields triggered a warning. Unknown inputs are marked as partially decoded.

Try the four built-in samples for free. Inspect a token transfer, an unlimited Permit2 approval, a zero-price Seaport order or a Solana authority change. Each inspection includes decoded fields, a safety checklist and a Markdown audit note you can copy. The findings cover the data you supply. Contract behavior and current blockchain state require independent verification.

Optional Pro features include a trusted-spender list, custom thresholds, batches of up to 50 payloads and local audit history with CSV and JSON export. Pro costs USD 39 once. Open the external checkout from Pro settings or view the supported native USDC payment details. The seller verifies payment and emails your license. Paste it into Pro settings to activate offline.

The extension works without connecting a wallet and has no access to the sites you visit. Inspection and license verification run locally. The external checkout opens only when you select its button.

## Release notes

Version 1.0.1 adds a seller checkout, separate Base and Solana USDC instructions, a support contact and offline verification for PayPal licenses. Existing Paddle and USDC licenses continue to work.

## Reviewer notes

1. Open the toolbar popup. **Safe transfer** should show **SAFE**. Choose **Unlimited Permit2**, **Zero-price Seaport** and **Solana authority** to see **CRITICAL** findings. Expand **Decoded fields** or **Rules & safety checklist** and try **Copy audit note**.
2. Choose **Save to history** on a free installation. Pro settings opens. Expand **Purchase & support** to inspect the external checkout button, native token identifiers, recipients and support contact. These checks can be performed offline without a purchase.
3. For paid-feature review, the owner can provide a short-lived license privately. Activate it in **Pro settings**, save an inspection, then open **Audit history** and export CSV or JSON. Choose **Remove license** to return to Free.

The sole permission, `storage`, holds the local license, policy and explicitly saved reports. The popup has no host permissions or content scripts. Opening the user-selected checkout uses a normal browser tab. The URL carries no inspection or license data.

## Submission materials

- [Store logo, 300 × 300](logo-300.png)
- [Small promotional tile, 440 × 280](small-tile-440x280.png)
- [Safe transfer screenshot, 1280 × 800](safe-transfer-1280x800.png)
- [Permit2 screenshot, 1280 × 800](permit2-1280x800.png)
- [Optional standalone privacy policy copy](privacy/index.html)
- [Verified archive and QA report](../../VERIFICATION-1.0.1.md)

## Owner handoff

Launch checkout accepts native USDC on Base and Solana. PayPal remains disabled until a commercial PayPal account is configured. Paddle is unconfigured. Before submission, confirm the two recipients and mailbox and verify the checkout and privacy pages at the URLs listed above. Check the uploaded screenshots and complete the store disclosures in Partner Center when publication is authorized.
