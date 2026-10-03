# CTG One Token — Current Production Status

**Last reviewed:** 2026-10-03  
**Production network:** Polygon PoS (chain ID 137)

> This document supersedes the 2025 pre-mainnet status narrative and its launch-price, presale, and ROI projections. Historical planning material is not production truth.

## Canonical token

- Name: CTG One
- Symbol: CTG
- Decimals: 18
- Total supply: 15,980,000,000 CTG
- Canonical proxy: `0xe4200d6beD0DB8E720Cbb840c572182676515132`
- Live implementation: `0xa8cf58cc55f8bf24f81c1c45b3c65bac82e1bef2`
- Proxy standard: OpenZeppelin ERC1967Proxy
- Production source: `contracts/CTGOneV3.sol`
- Source equivalence: exact verified-source match
- Deployment date: 2026-02-12

The machine-readable production source of truth is `deployments/polygon-mainnet.json`.

## Production posture

### Live

- CTG One token on Polygon PoS
- Existing holders and balances
- ERC-20 transfer functionality
- Canonical ecosystem proxy deployments recorded in the production registry
- Wallet integration using the canonical CTG contract

### Under consolidation

#### Governance

The canonical registry records a TimelockController together with remaining deployer-held upgrade/operational roles. Governance convergence is therefore not complete and must not be described as complete until verified on-chain.

#### Ecosystem contracts

Implementation provenance differs across Accounting, Rewards, Staking, and Booking. Repository fixes are not production changes until a governed mainnet upgrade is executed and verified.

#### Market and liquidity

CTG does not have a project-guaranteed fiat price. A low-liquidity AMM ratio must not be treated as a robust project valuation.

The current policy is `docs/MARKET_HEALTH_POLICY.md`. Machine-readable market state belongs in `deployments/polygon-market.json`.

Key rules:

- no hard-coded CTG fiat price;
- no invented price-provider mapping;
- no misleading self-trading or artificial volume;
- no automated mainnet repricing transactions;
- public products show balance without fiat valuation when no reliable price source exists;
- any future canonical DEX market must be live-verified before being registered.

## Tokenomics status

Historical allocation tables are not treated as current commitments until reconciled against actual on-chain balances and treasury-controlled addresses.

**Reconciliation tooling is now implemented, but reconciliation is not yet approved.** The canonical classification policy is `deployments/polygon-supply-policy.json`. Every tracked production address begins as `unknown`; circulating supply remains `null` until the address inventory is reviewed, each tracked balance is classified, and treasury/governance approval evidence is recorded.

The block-pinned read-only capture command is:

```bash
npm run market:supply:capture -- --out evidence/market/ctg-supply-snapshot.json
```

Before broader public-market promotion, publish at least:

- circulating supply;
- treasury reserve;
- liquidity reserve;
- ecosystem/rewards reserve;
- team/advisor allocations;
- vesting/lockups;
- permanently burned supply, if any.

## Public-market readiness

Current state: **UNDER CONSOLIDATION / PROMOTION BLOCKED**

A fail-closed readiness report is now implemented with `npm run market:readiness`. It does not authorize transactions; it prevents the project from treating one completed metric as sufficient market readiness.

Current automated gates include canonical deployment, supply reconciliation, governance readiness, remediation of the live CTGAccounting critical pre-fix risk, security review, canonical market, market-data authority, and compliance review.

Required evidence before broader market promotion:

1. governance/key-management remediation plan approved;
2. circulating-supply and treasury allocation reconciled;
3. canonical CTG/stablecoin market live-verified;
4. wallet and website use market-derived pricing only;
5. treasury liquidity policy approved;
6. current legal/regulatory review completed for the intended distribution and promotion model;
7. public metadata is consistent across website, wallet, explorers, and listing submissions;
8. organic utility/market evidence exists.

## Historical documentation

Documents under `documentation-archive/` and older generated investment/market reports are historical provenance. They may contain assumptions that are no longer current.

When historical material conflicts with:

1. `deployments/polygon-mainnet.json`,
2. `deployments/polygon-market.json`,
3. `docs/MARKET_HEALTH_POLICY.md`, or
4. this status document,

the current production records above take precedence.
