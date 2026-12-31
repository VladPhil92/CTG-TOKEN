# CTG primary sale

`contracts/sale/CTGSale.sol` sells CTG that already exists, for native USDC, to verified buyers.
`frontend/sale/` is the purchase page. Nothing here is deployed and no script deploys it to Polygon mainnet.

## How it works

- The admin (the Safe) sets an offer price, minimum, cap per wallet, total cap, window and the share sent to liquidity.
- An operator marks buyers as verified and can pause. Only the admin can reopen.
- Each payment is forwarded to the liquidity and treasury wallets in the same transaction. The contract holds only CTG inventory.
- Terms, recipients and inventory can change only while paused. The contract starts paused and is not upgradeable.

The liquidity share is sent to a wallet. Adding it to the pool is a separate, manual treasury action.

## Verifying buyers

`sale:plan-buyers` turns a list of addresses into a Safe Transaction Builder file for `setBuyers`. It signs nothing. The Safe needs `OPERATOR_ROLE` on the sale.

```bash
npm run sale:plan-buyers -- --sale 0x... --buyers buyers.txt [--remove]
```

`buyers.txt` holds one address per line. Keep it out of the repository: it identifies people.

## Offer price and market price

The offer price is not a market price and guarantees no resale value.

- Below the pool price, buyers can resell into the pool and drain its USDC.
- Above the pool price, buying on the DEX is cheaper.
- Holders together can never take out more USDC than the pool holds.

Compare both prices before opening and while the sale runs.

## Commands

```bash
npm run test:sale
POLYGON_RPC_URL=... npm run sale:simulate
PRIVATE_KEY=<throwaway testnet key> TEST_BUYER=0x... npm run sale:deploy-test
```

## Required before a mainnet sale

- [ ] Legal opinion on offering CTG to the public, and published sale terms.
- [ ] Buyer verification process and personal-data policy.
- [ ] Governance Phases 1 to 3 complete; the Safe is admin of the sale.
- [ ] CTGAccounting upgraded. The canonical registry records that the live version values a transfer at 1 USD per CTG when it has no rate, and every CTG transfer is reported to it.
- [ ] Independent review of the contract and page.
- [ ] Price, caps, window and liquidity share approved in writing.

## Page integration

Serve `frontend/sale/` from the website. Set `saleAddress` and `termsUrl` in `config.js`; the page stays closed while either is empty.
