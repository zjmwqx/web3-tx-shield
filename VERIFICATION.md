# Web3 TX & Approval Shield 1.0.0

**Windows verification passed on December 4, 2026.** All 141 Vitest tests passed. The release ZIP is 36,553 bytes.

| Artifact | Value |
| --- | --- |
| Chrome Web Store upload | [web3-tx-shield-chrome-v1.0.0.zip](dist/web3-tx-shield-chrome-v1.0.0.zip) |
| SHA-256 | `8e10eac0a853d43ccec8fc4d296232d09a311481aa176b6015134b0e3be3bd0f` |
| Checksum file | [SHA256SUMS.txt](dist/SHA256SUMS.txt) |

## Architecture

The TypeScript core decodes EVM ABI words, EIP-712 messages and parsed or compiled Solana instructions. It reports decoded values, coverage, scored findings, rule IDs and a safety checklist. The strongest finding determines the verdict. Unknown or malformed inputs receive a partial-coverage warning. Permit2 single and batch calldata have distinct selectors and decoders. Marketplace checks cover missing, diverted and nominal consideration. Price comparisons require an independent market reference.

The MV3 popup bundles the core into one local script. Its only permission is `storage`. Its CSP enforces `connect-src 'none'`. All icons, styles and samples ship in the ZIP. Pro activation verifies Ed25519 signatures locally. The operator CLI issues licenses for confirmed Paddle or USDC purchases. The corresponding Windows-protected signer is in the ignored `.operator` directory. The ZIP contains only public verifier material.

## Verification

Windows, Node 24.14.0, npm 11.9.0 and Vitest 3.2.6. All four acceptance commands exited successfully.

| Command | Result |
| --- | --- |
| `npm install` | Dependencies resolved from the standalone lockfile |
| `npm run build` | Core and popup TypeScript compiled with zero errors |
| `npm test` | 141 passed across six suites |
| `npm run package` | ZIP entries matched the built files byte for byte. Repackaging produced the same SHA-256. PowerShell independently verified the digest. |

Test counts were 40 EVM and scoring, 24 typed-data, 24 Solana, 26 workflow and audit, 18 licensing, and 9 manifest and offline-resource checks.

Playwright loaded the **extracted release ZIP** into Chromium 151.0.7922.34 on Windows with the browser context offline. The safe transfer sample returned SAFE. The unlimited Permit2, zero-price Seaport and Solana authority samples returned CRITICAL. The smoke test exercised Markdown copy, the free-tier gate, CLI-issued license activation, policy storage, mixed batch analysis, save, CSV and JSON downloads, popup reload, history deletion and license removal. The popup produced zero page errors and zero HTTP(S) requests.

## Chrome Web Store submission checklist

- [x] Verified a root-level MV3 manifest, toolbar action and 16, 32, 48 and 128 px PNG icons.
- [x] Verified storage-only permissions, zero host permissions, packaged resources, strict CSP and on-device operation.
- [x] Included the [privacy policy](PRIVACY.md) and [operator and reviewer instructions](README.md).
- [ ] Supply the seller’s Paddle checkout, USDC network, token contract, recipient and fulfillment contact. Back up the signer, rebuild with the merchant configuration and refresh the release hash.
- [ ] Publish the privacy policy at a public URL. Complete the developer contact and privacy disclosures. Explain that local storage holds user-saved audits, policy and the license.
- [ ] Provide listing screenshots at store dimensions. Describe the single purpose as pre-signing inspection of pasted Web3 requests and disclose the $39 one-time Pro features.
- [ ] Give the reviewer the four sample steps and a privately issued Pro review key for batch inspection and exports.
- [ ] Upload the verified release archive and submit for review.

The merchant configuration is blank pending the seller’s payment and fulfillment details. Live payments and Chrome Web Store publication remain pending.
