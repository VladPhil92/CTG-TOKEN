# MetaMask Price Readiness — CTG One

## Objective

Make CTG capable of exposing a truthful fiat valuation to wallets without hard-coding or project-manufacturing a price.

The target path is:

```text
canonical CTG token
  → live-verified CTG/stable market
  → observable DEX data
  → external market-data indexing
  → wallet/provider ingestion
  → MetaMask fiat display
```

The repository controls only the left side of that path. It cannot force MetaMask to display a price.

## Current state

- CTG canonical Polygon contract: verified.
- Static project price: prohibited.
- Canonical market: not yet live-verified in the registry.
- CoinGecko mapping: not yet approved/recorded.
- GeckoTerminal mapping: not yet approved/recorded.
- MetaMask price prerequisites: **not ready**.
- MetaMask fiat-display confirmation: **not verified**.
- Token balance display: available independently of fiat price.

## Commands

### Validate price/indexing policy

```bash
npm run market:price:validate
```

### Read readiness state

```bash
npm run market:price:readiness
```

The normal consolidation state is a valid report with `metamaskFiatDisplayReady: false`.

### Inspect the historical candidate pair read-only

```bash
POLYGON_RPC_URL=... npm run market:pair:inspect -- \
  --out evidence/market/ctg-market-observation.json
```

Or provide a different candidate:

```bash
POLYGON_RPC_URL=... npm run market:pair:inspect -- \
  --pair 0x... \
  --out evidence/market/ctg-market-observation.json
```

The inspector pins all reserve/token reads to one Polygon block, verifies that exactly one side is the canonical CTG contract, records quote-token identity, reserves, spot ratio and observation metadata, and loads no signer.

## Price hierarchy

Production consumers should follow this order:

1. **Independent indexed price** — only after a provider mapping is actually verified and recorded.
2. **Indicative DEX spot** — only from the registered canonical pair, with fresh observation metadata and an approved stable quote. It must be labeled indicative.
3. **Price unavailable** — display CTG balance without a fabricated fiat value.

A DEX spot ratio is never ledger authority, collateral value, guaranteed value, or promised return.

## Provider registry

`deployments/polygon-price-providers.json` is the project-side mapping registry.

An external provider is not considered active merely because a token name/symbol appears in search results. An `active` mapping requires:

- a real provider identifier;
- the canonical Polygon token contract;
- an explicit verification timestamp.

Until then provider IDs remain `null`.

## Historical candidate

`deployments/polygon-market-candidates.json` retains the previously used QuickSwap V2 pool address as `historical-unverified`.

This allows reproducible inspection without treating historical operational information as current market truth.

Only a separate reviewed change may copy a live-verified pair into `deployments/polygon-market.json` as `canonicalPair`.

## MetaMask boundary

Even after CTG has a healthy canonical pool and an active external provider mapping, the final appearance of fiat value in MetaMask depends on MetaMask and its data providers ingesting that market data.

Therefore project status must distinguish:

- `indicativeDexSpotAvailable`
- `indexedFiatPriceAvailable`
- `metamaskPrerequisitesReady`
- `metamaskFiatDisplayConfirmed`

These are not equivalent.

## No activity manufacturing

Do not generate circular trades, wash volume, spoof liquidity or coordinated self-trading to trigger indexing. Market data must arise from real liquidity and organic activity.
