# Web3 TX & Approval Shield

A local Chrome MV3 inspector for EVM calldata, EIP-712 signing requests and Solana instructions. The free inspector includes four working samples, decoded fields, a risk checklist and a copyable Markdown note. The $39 one-time Pro license adds trusted spenders, configurable thresholds, batch inspection and local audit history with CSV and JSON export.

## Run on Windows

Use Node 22.15 or newer. In Command Prompt, run the following from this directory. PowerShell with restricted script execution can use `npm.cmd` for each command.

```cmd
npm install
npm run build
npm test
npm run package
```

In Chrome 137 or later, open **chrome://extensions → Developer mode → Load unpacked** and choose `packages/chrome-extension/out`. Open TX Shield from the toolbar. Select a sample or paste a request. The popup recalculates the verdict as you edit. The packaged archive and checksum are in `dist/`.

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

Configure the seller's Paddle checkout, USDC network, official token contract, receiving address and fulfillment contact in `packages/chrome-extension/merchant.json`, then rebuild and package. Configured purchase details are copied on demand so checkout stays outside the extension. Blank values leave the corresponding purchase buttons hidden. This build starts with blank merchant details.

1. Confirm a completed $39 Paddle purchase, or independently verify a settled transfer of 39 USDC to the designated recipient on the advertised network, including the token contract. Record fulfillment in the seller's records.
2. Issue one key after verifying payment. The CLI accepts the local DPAPI signer or the encrypted backup with its passphrase. The following commands illustrate the two channels.

   ```cmd
   node tools/license-keygen.mjs issue --private .operator/signer.dpapi --channel paddle
   node tools/license-keygen.mjs issue --private .operator/signer.dpapi --channel usdc
   ```

3. Deliver the resulting `WTS-PRO-<payload>.<signature>` privately. The customer opens **Pro settings**, pastes it and selects **Activate license**. Normal sales omit expiry. For a time-limited review key add `--expires <future-ISO-timestamp>`.

To establish a separate signing identity, run `node tools/license-keygen.mjs init --dir <new-operator-dir>` on Windows, copy **only** its `trust.ts` to `packages/core/src/trust.ts`, and rebuild. Keys issued by the previous identity require the previous public key. Offline verification uses the device clock and supports neither centralized revocation nor device limits.

The [privacy policy](PRIVACY.md) and [engineering report and submission checklist](VERIFICATION.md) accompany this release.
