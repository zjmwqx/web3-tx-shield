# Web3 TX & Approval Shield

A local Microsoft Edge and Chrome MV3 inspector for EVM calldata, EIP-712 signing requests and Solana instructions. The free inspector includes four working samples, decoded fields, a risk checklist and a copyable Markdown note. The $39 one-time Pro license adds trusted spenders, configurable thresholds, batch inspection and local audit history with CSV and JSON export.

## Run on Windows

Use Node 22.15 or newer. In Command Prompt, run the following from this directory. PowerShell with restricted script execution can use `npm.cmd` for each command.

```cmd
npm install
npm run build
npm test
npm run package
```

In Chromium-based Edge or Chrome 137 or later, open **edge://extensions** or **chrome://extensions**, enable **Developer mode**, select **Load unpacked** and choose `packages/chrome-extension/out`. Open TX Shield from the toolbar. Select a sample or paste a request. The popup recalculates the verdict as you edit. The packaged archive and checksum are in `dist/`.

## Reading a verdict

The core API is `analyze(input, options?)`. The strongest matched finding determines the score. The level bands are SAFE at 0, LOW at 1–34, MEDIUM at 35–64, HIGH at 65–89 and CRITICAL at 90–100. Unknown selectors, unsupported programs, schema discrepancies and malformed inputs retain a partial-coverage finding worth at least 55. SAFE means the local rules found no warning in the supplied fields. Selector collisions, contract code, current chain state and asset values require independent verification.

- **EVM** accepts raw selector-prefixed calldata, checks ABI widths, padding and offsets, and preserves integer precision. `approve` and `transferFrom` share selectors across token standards. Values are reported in raw units. Permit2 uses `0x87517c45` for approve, `0x2b67b570` for the single permit and `0x2a2d80d1` for the batch permit.
- **EIP-712** accepts a typed-data object or an `eth_signTypedData_v4` envelope. Use quoted decimal strings for large integers. The engine checks the standard Permit, Permit2 and Seaport type declarations and reports marketplace order heuristics. For NFT listings it inspects consideration recipients and both price endpoints. Nominal-unit and zero-price findings do not estimate market value.
- **Solana** accepts a parsed instruction, an instruction array, a transaction message, or a JSON-RPC result containing a transaction. Supported compiled instructions use base58 data, program/account indices and locally supplied lookup addresses. Unknown instructions keep the review partial. Parsed JSON is assessed as supplied.
- **Policy and time** default to a large-allowance threshold of 2¹²⁸ raw units and a long deadline of 365 days. The device clock supplies Unix seconds. Pass `{now: 1800000000}` to reproduce time-based results. An allowlist match affects bounded allowances. Unlimited grants and other critical findings retain their scores. A pasted EVM call alone has no chain or target-contract identity.
- **Batch** takes one JSON array of 1–50 hex strings or payload objects in Pro settings. The inspector accepts 131,072 characters per payload and 524,288 per batch. Choose **Save to history** to retain a result. The popup lists the most recent 100 saved results within its storage budget.

## Offline licensing and fulfillment

The extension verifies Ed25519 signatures using the public key in `packages/core/src/trust.ts`. The signer corresponding to this packaged build is in `.operator/signer.dpapi`, outside the shipping archive and ignored by Git. Windows CurrentUser DPAPI binds it to the operator's Windows profile. **Back up this identity before selling licenses.** Use a secure environment to set `WTS_BACKUP_PASSPHRASE` (at least 16 characters) and store the encrypted backup separately.

```cmd
node tools/license-keygen.mjs backup --private .operator/signer.dpapi --out X:\secure\tx-shield-signer.pem
```

### Public merchant configuration

The candidate checkout, fulfillment mailbox and Base and Solana recipients are in [merchant.json](packages/chrome-extension/merchant.json). The one-time price is USD 39 or 39 native USDC. The checkout opens in a new tab when selected. The two USDC routes are shown separately with their native token contract or mint, recipient and amount. The support button copies the fulfillment address.

`checkoutUrl` is the seller’s general checkout. Launch checkout accepts native USDC on Base and Solana. PayPal is disabled at checkout until a commercial PayPal account is configured. The release sets `"paypalEnabled": false` to hide PayPal instructions in the popup. `paddleCheckout` is optional and currently empty. Reserve it for a real provider-hosted Paddle checkout. An empty `usdc` array disables USDC instructions. A sale-enabled configuration requires a fulfillment email. The build validates the URLs, field types, supported mainnets, native USDC identifiers and recipient formats. The operator must separately confirm ownership and checkout availability before publication.

### Manual fulfillment

1. Match the order to the buyer’s delivery email. For PayPal, open the seller’s own PayPal activity and verify the completed USD 39 transaction, transaction ID, receiving merchant and product. For USDC, check the finalized transfer on the stated mainnet. Match the hash or signature, native USDC contract or mint, actual credited recipient and amount (39,000,000 base units at six decimals). On Solana confirm the receiving token account belongs to the configured recipient. For an enabled Paddle checkout, match a completed purchase in the seller’s Paddle records.
2. Check the payment reference in the seller’s private fulfillment records. Record the provider or chain, reference, delivery email and issuance status. For a duplicate request, retrieve the existing delivery. Hold pending, short, mismatched or refunded payments for review.
3. Check the existing signer before issuing. The check derives its public key and compares it to the packaged source of trust. Issue with the actual payment channel and a new private output path. The CLI refuses to overwrite a delivery file. Normal purchases omit expiry.

   ```cmd
   node tools/license-keygen.mjs check --private .operator/signer.dpapi
   node tools/license-keygen.mjs issue --private .operator/signer.dpapi --channel paypal --out .operator/order-REFERENCE.txt
   ```

   Use `--channel usdc` for either USDC network and `--channel paddle` for a verified Paddle purchase. For a time-limited review license, add `--expires <future-ISO-timestamp>`. Keep delivery files out of source, screenshots and release archives.
4. Deliver the license privately to the verified buyer and mark the reference fulfilled. In **Pro settings**, the buyer pastes it and selects **Activate license**. Version 1.0.1 continues to accept signed version-1 Paddle and USDC licenses. PayPal licenses require 1.0.1 or later. Offline verification uses the device clock.

### Release verification

Run the full suite and package commands above. In a Windows profile that can unlock the signer, point `WTS_PLAYWRIGHT` to an installed Playwright module and `WTS_BROWSER` to its extension-capable Chromium executable. Run `node tools/smoke.cjs` from the project root. It uses the extracted current and 1.0.0 archives, an offline disposable profile, and short-lived credentials. It checks the new tab’s attempted checkout URL while offline. Run `python tools/edge-assets.py` with Pillow installed to regenerate the Edge artwork and policy page from the captured popup screens and `PRIVACY.md`.

[Edge listing and reviewer instructions](store/edge/LISTING.md) · [Public privacy policy](https://buy.sicbot.cn/privacy/) · [Local privacy policy](PRIVACY.md) · [Release verification](VERIFICATION-1.0.1.md)
