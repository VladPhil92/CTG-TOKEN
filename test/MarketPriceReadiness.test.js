const { expect } = require("chai");
const { evaluatePriceReadiness } = require("../scripts/market/lib/price-readiness");
const marketBase = require("../deployments/polygon-market.json");
const providersBase = require("../deployments/polygon-price-providers.json");

describe("CTG market price readiness", function () {
  it("fails closed while canonical pair and indexed provider are unverified", function () {
    const result = evaluatePriceReadiness({
      market: structuredClone(marketBase),
      providers: structuredClone(providersBase),
      nowMs: Date.parse("2026-10-03T22:00:00Z")
    });

    expect(result.policyValid).to.equal(true);
    expect(result.indicativeDexSpotAvailable).to.equal(false);
    expect(result.indexedFiatPriceAvailable).to.equal(false);
    expect(result.metamaskFiatDisplayReady).to.equal(false);
    expect(result.displayRule).to.equal("show-token-balance-with-price-unavailable");
  });

  it("can expose fresh canonical DEX spot without claiming MetaMask readiness", function () {
    const market = structuredClone(marketBase);
    market.canonicalPair = "0x1111111111111111111111111111111111111111";
    market.quoteAsset = "USDC";
    market.marketDataAuthority = "canonical-dex-observation";

    const result = evaluatePriceReadiness({
      market,
      providers: structuredClone(providersBase),
      snapshot: {
        observedAt: "2026-10-03T21:59:00Z",
        chainId: 137,
        blockNumber: 99999999,
        pairAddress: market.canonicalPair,
        ctgAddress: market.token.address,
        quoteStable: true,
        quotePerCtg: 0.00005
      },
      nowMs: Date.parse("2026-10-03T22:00:00Z")
    });

    expect(result.indicativeDexSpotAvailable).to.equal(true);
    expect(result.indexedFiatPriceAvailable).to.equal(false);
    expect(result.metamaskFiatDisplayReady).to.equal(false);
    expect(result.displayRule).to.equal("show-dex-spot-as-indicative-only");
  });

  it("requires an active provider mapping to the canonical token for MetaMask readiness", function () {
    const providers = structuredClone(providersBase);
    providers.providers.coingecko = {
      status: "active",
      providerId: "ctg-one-example",
      tokenContract: marketBase.token.address,
      lastVerifiedAt: "2026-10-03T21:55:00Z",
      role: "indexed-market-data"
    };

    const result = evaluatePriceReadiness({
      market: structuredClone(marketBase),
      providers,
      nowMs: Date.parse("2026-10-03T22:00:00Z")
    });

    expect(result.indexedFiatPriceAvailable).to.equal(true);
    expect(result.metamaskFiatDisplayReady).to.equal(true);
    expect(result.displayRule).to.equal("use-indexed-provider");
  });

  it("never treats a planning scenario as a price source", function () {
    const market = structuredClone(marketBase);
    market.internalPlanningScenario = { quotePerCtg: 0.00005 };

    const result = evaluatePriceReadiness({
      market,
      providers: structuredClone(providersBase)
    });

    expect(result.indexedFiatPriceAvailable).to.equal(false);
    expect(result.indicativeDexSpotAvailable).to.equal(false);
    expect(result.metamaskFiatDisplayReady).to.equal(false);
  });
});
