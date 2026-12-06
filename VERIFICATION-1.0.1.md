# Web3 TX & Approval Shield 1.0.1

The local release archive is **37,542 bytes**. Two packaging runs produced SHA-256 `9f0f92123e297b27dda152198b8680b4bfe69560352ba5ed5982bf196ff20ad5`. [ZIP](dist/web3-tx-shield-chrome-v1.0.1.zip) · [Checksum](dist/web3-tx-shield-chrome-v1.0.1.zip.sha256) · [Both release checksums](dist/SHA256SUMS.txt)

## Verification

| Check | Result |
| --- | --- |
| Full Vitest 3.2.6 run on Windows | 182 passed, 7 suites. EVM 40, typed data 24, Solana 24, workflow 26, licensing 21, offline 9, merchant 38. |
| Production build and ZIP | Node 24.14.0, npm 11.9.0. Both TypeScript projects compiled. All nine allowlisted ZIP entries matched the built files byte for byte. A separate SHA-256 calculation matched the checksum file. |
| Build-time merchant validation | The release config passed with `paypalEnabled` set to `false`. Unit tests accepted `true` and an omitted flag, and rejected `"false"`, `1` and `null`. |
| Signer and trust | The CLI reported `Signer matches release trust (Ed25519).` |
| Prior archive | The 36,553-byte 1.0.0 ZIP retained its recorded SHA-256, `8e10eac0a853d43ccec8fc4d296232d09a311481aa176b6015134b0e3be3bd0f`. |

## Offline Chromium smoke

Playwright loaded fresh extractions of both release ZIPs in Chromium **151.0.7922.34**. The safe transfer sample returned SAFE. The Permit2, Seaport and Solana authority samples returned CRITICAL. Markdown copy and free-tier gating passed.

The popup displayed separate Base and Solana routes and copied the correct network, native USDC identifier, 39 USDC amount and recipient for each. The support action copied the fulfillment address. The optional Paddle control and PayPal instructions were hidden. A click opened one new tab for `https://buy.sicbot.cn/web3-tx-shield`. Chromium reported that exact destination on its offline error frame. The passing run recorded **zero HTTP(S) request events and zero page errors**. The smoke checks the number of opened tabs, the exact destination and the absence of unrelated requests because Chromium can report more than one request event for the same offline navigation.

The 1.0.0 popup activated short-lived Paddle and USDC licenses from the existing signer. The 1.0.1 popup accepted those same licenses from local storage on reload. A newly issued PayPal license activated the Pro policy, batch, history and CSV/JSON workflows. Saving, reloading, clearing history and removing the license all passed. The smoke removed its disposable profile and credentials.

## Publication handoff

The Edge listing materials include reviewer steps, a 300 × 300 logo, a 440 × 280 promotional tile and two 1280 × 800 popup screenshots. The listed privacy URL is `https://buy.sicbot.cn/privacy/`. An optional standalone policy copy is included. [Edge listing materials](store/edge/LISTING.md) · [Public privacy policy](https://buy.sicbot.cn/privacy/) · [Standalone copy](store/edge/privacy/index.html)

Launch checkout accepts native USDC on Base and Solana. PayPal stays disabled at checkout until a commercial PayPal account is configured. Paddle is unconfigured. The owner handoff covers recipient and mailbox confirmation and public page checks. Verification ran locally and offline.
