# Confidential Payroll

A BNB testnet prototype for confidential payroll vouchers using Zama FHE and ERC-7984. The employer issues an encrypted amount to an employee. The employee requests a transfer from the employer through a time-limited token operator authorization. Both parties can decrypt the amount and the returned transferred amount.

## Run locally

1. Install Node 22.23.4 or newer and npm.
2. Run `npm ci` and `npm test` in the project root.
3. Run `npm ci` and `npm run build` in `web`.
4. Run `npm run dev -- --host 127.0.0.1 --port 4178` in `web`.
5. Open the local page in a browser with an injected wallet. Connect to BNB testnet (chain 97). Use the deployed contract address in the verification record, or deploy a new testnet instance.
6. For a test, mint one mock USDC, shield it with exact approval, authorize the payroll contract, issue a voucher, and have the employee request payment. Decrypt the transferred amount to verify the result. Revoke the operator permission after testing.

## Privacy and limitations

Amounts are encrypted. Employer, employee addresses, timing and voucher status are public. The token can return an encrypted zero transfer when funds are insufficient. A claimed flag records an attempt only. The transferred amount must be decrypted to establish actual payment. A failed zero transfer requires a new voucher. Amounts are capped at uint32 base units. This prototype is unaudited and is not suitable for real funds.

The contract requires an ERC-7984-compatible token and an employer-approved operator. The demo uses Zama's BNB testnet cUSDCMock at 0xbD875FBC6048461f703691793049Da082CeF9e78 and underlying USDCMock at 0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc. Token operator authorization is broad for that token until expiry. Review it in the wallet and revoke after use.

## Sources

- Zama challenge https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain
- Hackathon https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon
- Template https://github.com/zama-ai/fhevm-hardhat-template
- ERC-7984 https://eips.ethereum.org/EIPS/eip-7984

The original template license remains in LICENSE. TestConfidentialToken is a test-only stub.
## Pitch video

media/confidential-payroll-pitch.mp4 is a three-minute narrated, 1280×720 slide presentation using the actual testnet UI evidence. It contains no browser chrome.

## Verified deployment

BNB testnet contract: https://testnet.bscscan.com/address/0xd4c7e56288f0230e8beff48f8e05226ec367220c

See evidence/testnet-verification.json for transaction receipts and evidence/transferred-amount.png for the decrypted transfer displayed in the UI. The test transferred one base unit of mock confidential USDC. Operator permission was revoked afterward.

X announcement: https://x.com/LuxeDigitalNest/status/2133562747488993490

Public demo: https://luxedigitalnest.github.io/confidential-payroll-zama/

HackQuest project: https://www.hackquest.io/projects/Confidential-Payroll

## Static hosting

Build from web with npm ci and npm run build, then publish web/dist on an HTTPS static host. The included public/_headers supports Netlify and Cloudflare Pages. web/vercel.json supplies equivalent Vercel headers. The browser needs cross-origin isolation for FHE. Verify window.crossOriginIsolated and wallet connectivity after deployment. The GitHub Pages demo uses a service worker to add isolation headers and may reload once on first visit. Chrome verified crossOriginIsolated on the hosted page. Wallet operations still require the user to review and confirm requests. The checked-in docs directory is the Pages build, generated with npm run build -- --base /confidential-payroll-zama/ from web.

The RPC verifier writes rpc-verification.json. It cannot decrypt amounts and preserves the original UI evidence separately. The public repository includes the testnet evidence and pitch video under evidence/ and media/.
