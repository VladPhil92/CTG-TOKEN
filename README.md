# CTG One - Tourism Ecosystem on Polygon

A comprehensive blockchain solution for the travel and tourism industry
featuring loyalty rewards, booking management, staking benefits, and
multi-currency accounting.

## CTG TOKEN — NETWORK STATUS

This section is the entry point for "what's real" in this repository.
Full detail and provenance for every address below lives in
[`deployments/`](./deployments/) — treat that directory as the source of
truth and this table as a summary of it, not the other way around.

### PRODUCTION — Polygon PoS Mainnet (chain ID 137)

| | |
|---|---|
| Token | CTG One (CTG) |
| Canonical address | `0xe4200d6beD0DB8E720Cbb840c572182676515132` |
| Verified (read-only, on-chain) | name, symbol, decimals (18), totalSupply (15,980,000,000 CTG), paused (false) |
| **Not yet verified** | which contract in `contracts/` (if any) this corresponds to, deployer, deployment block, admin/owner, upgrade history |

**Important:** the bytecode at this address does not match OpenZeppelin's
standard proxy bytecode and does not cleanly resolve to any `.sol` file
currently in this repo. Do not assume `CTGOneV3` or any other local
contract is "the" production implementation — see
[`deployments/polygon-mainnet.json`](./deployments/polygon-mainnet.json)
for exactly what was and wasn't confirmed, and how to confirm the rest.
This repository is working toward being the reliable technical source for
this existing asset — it is not the place a new mainnet deployment should
come from.

### TESTNET — Polygon Amoy (chain ID 80002)

| Contract | Address |
|----------|---------|
| **CTGOneV3** (Token) | `0xDf2d28728f4a9bB32A9edeF5f6b590d2654c3f6f` |
| **CTGRewards** | `0x073f528e64CcD4672BfFBAEfa1E2D55793c42474` |
| **CTGBooking** | `0x31424E1348d9b3BddBc67a44Ed050D458e0e91d8` |
| **CTGStaking** | `0x0F7acadfd28883DE6618Cd2b1585bAF7809ebF75` |
| **CTGAccounting** | `0x792cee38F41EA2FC2cff87c2b91FdD9D36122981` |

None of these are the production token. See
[`deployments/polygon-amoy.json`](./deployments/polygon-amoy.json).

### EXPERIMENTAL — not deployed anywhere

- `contracts/experimental/CTGOneV3Optimized.sol` — gas-optimization
  prototype, not referenced by any deploy script or test. See
  `contracts/experimental/README.md`.

## CI/CD safety

There is **no automatic mainnet (or testnet) deployment in this
repository's CI.** `.github/workflows/ci-cd.yml` runs lint/compile/test/
coverage/Slither only. `.github/workflows/mainnet-release.yml` is
`workflow_dispatch`-only and runs compile/test/Slither as a readiness
check — it does not call any deploy or upgrade script. Any real mainnet
action is a separate, manual, human-approved procedure. See
`docs/audit/` for the full remediation record.

## Key Features (ecosystem contracts, testnet)

### Loyalty Rewards
- 5 membership tiers (Bronze → Diamond)
- 1-3% cashback rates
- Points system & referral bonuses

### Booking Management
- Secure escrow system
- 4 refund policies (Strict → Super Flexible)
- 2.5% platform commission

### Staking System
- 7 pool types (Standard → Partnership)
- 5-15% APY with travel benefits
- Lounge access, upgrades, priority check-in

### Accounting
- 15 currency pairs (fiat + crypto)
- Automatic transaction tracking
- Tax reporting & FIFO cost basis

Claims above describe designed/implemented functionality in this repo's
contracts, tested on Polygon Amoy — they are not claims about the
production mainnet token pending the verification described above.

## Quick Start

```bash
# Install dependencies
npm ci

# Compile contracts
npm run compile

# Run tests
npm test

# Deploy to Amoy (local key, not from CI)
npm run deploy:amoy
```

## Documentation

- [`deployments/`](./deployments/) — canonical address registry (start here)
- [`docs/audit/`](./docs/audit/) — remediation findings, baseline, mainnet
  readiness checklist
- [`docs/security/`](./docs/security/) — privileged roles, governance model
- `/documentation-archive`, `/documentation` — historical reports and
  project summaries; treat anything there as historical context, not
  current production status, unless cross-checked against `deployments/`.

## License

MIT License
