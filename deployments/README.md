# Deployment Registry — Source of Truth

This directory is the **only** place that should record contract addresses.

Every other place in the repo that mentions a CTG contract address
(root `README.md`, `frontend/`, `subgraph/`, `scripts/`, `sdk/`) must be
updated to match these files, not the other way around. If you find an
address anywhere in the repo that isn't in one of these JSON files, treat it
as stale and fix it here first.

## Files

- **`polygon-mainnet.json`** — the canonical production network (chain ID
  137). `token.address` is the one CTG asset that already has real holders
  and real value. Fields you can't verify must stay `null` with a
  `"status": "unverified"` marker and a note on how to verify them — never
  fill them in with a guess. See the file for what is and isn't confirmed
  as of the last pass.
- **`polygon-amoy.json`** — testnet only (chain ID 80002). Nothing here is
  canonical for mainnet purposes; it exists so ecosystem contracts
  (Rewards/Booking/Staking/Accounting) have one place to be referenced from
  during development.

## Rule

**`polygon-mainnet.json` describes what is deployed. It does not describe
what this repository would like to have deployed.** Do not "fix"
`polygon-mainnet.json` by pointing it at whichever `.sol` file in
`contracts/` looks newest or most complete. The mainnet proxy's bytecode
does not currently match any contract compiled from this repo (see the
`proxy.conclusionForRepo` note in `polygon-mainnet.json`) — that must be
resolved with verified source or direct confirmation before anyone treats
`CTGOneV3` (or any other local contract) as "the" production implementation.

## Updating unverified fields

Most `null`/`"unverified"` fields need a PolygonScan/Etherscan API key
(`ETHERSCAN_API_KEY`) that this session did not have, e.g.:

```
curl "https://api.etherscan.io/v2/api?chainid=137&module=contract&action=getsourcecode&address=0xe4200d6beD0DB8E720Cbb840c572182676515132&apikey=$ETHERSCAN_API_KEY"
```

or a manual check at
`https://polygonscan.com/address/0xe4200d6beD0DB8E720Cbb840c572182676515132#code`.
