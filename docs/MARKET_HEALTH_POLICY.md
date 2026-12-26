# CTG One Market Health Policy

**Effective:** 2026-10-03  
**Scope:** CTG One (CTG) on Polygon PoS

## Canonical asset

CTG One has one canonical production token:

- Network: Polygon PoS
- Chain ID: 137
- Symbol: CTG
- Decimals: 18
- Total supply: 15,980,000,000 CTG
- Canonical proxy: `0xe4200d6beD0DB8E720Cbb840c572182676515132`

Market-health work must preserve this asset and existing holders. A market or liquidity change is not a reason to deploy a replacement token.

## Price policy

CTG One does not define or guarantee a fixed fiat price in application code, wallet metadata, marketing copy, or smart-contract configuration.

A displayed fiat value must come from a verifiable market or independent price provider and must identify the source. If a reliable source is unavailable, CTG One products must show the token balance without inventing a fiat valuation.

Internal valuation scenarios may be used for planning, but they are not market prices, guarantees, forecasts, or expected returns.

A primary sale contract may set an **offer price**: the amount the project asks for CTG it sells. It must be labeled as such, is never a market price, valuation or price feed, and guarantees no resale value. See [`PRIMARY_SALE.md`](./PRIMARY_SALE.md).

## Liquidity policy

Liquidity exists to support orderly price discovery and usability, not to manufacture a valuation.

Treasury liquidity decisions must be documented and approved through the project's governance/treasury process. Public materials must distinguish:

- token balance;
- spot DEX price;
- liquidity/market depth;
- market capitalization or FDV;
- independent indexed price.

A low-liquidity reserve ratio must not be presented as a robust project valuation.

The project prohibits undisclosed wash trading, spoofed volume, or self-trading intended to create a misleading market price or volume history.

## Market-data architecture

CTG One products should use the following hierarchy:

1. independently indexed market data when CTG is mapped by a recognized provider;
2. a clearly labeled on-chain DEX spot indication from a designated canonical market;
3. no fiat valuation when neither source is reliable.

Any DEX-derived quote must expose source and observation metadata. A single instantaneous AMM reserve ratio is not a manipulation-resistant oracle and must not be used as financial ledger authority, collateral valuation, lending input, settlement authority, or other high-stakes accounting source.

## Wallet and website rules

CTG Wallet and ctgone.com must:

- never use a static CTG fiat fallback;
- never invent a price-provider identifier before the provider actually maps CTG;
- distinguish token balance from fiat valuation;
- fail closed to “price unavailable” when a reliable quote cannot be obtained;
- identify Polygon PoS and the canonical token contract;
- disclose that market prices can be volatile and liquidity-dependent.

## Public-market readiness

Broader promotion of CTG as a publicly priced asset remains gated until the project can evidence:

- consistent public canonical-contract metadata;
- reconciled circulating supply and treasury allocations;
- an approved governance/key-management posture;
- a designated and observable market;
- documented treasury liquidity policy;
- current legal/regulatory review for the intended distribution model;
- consistent official links and token metadata;
- organic utility and market activity;
- truthful listing submissions based on reproducible data.

## Historical material

Historical reports may contain pre-mainnet assumptions, token-sale structures, launch-price scenarios, or ROI projections that are no longer current. The canonical deployment registry and this policy supersede historical marketing assumptions when they conflict.
