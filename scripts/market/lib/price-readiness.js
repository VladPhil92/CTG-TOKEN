"use strict";

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

function isAddress(value) {
  return typeof value === "string" && EVM_ADDRESS.test(value);
}

function lower(value) {
  return typeof value === "string" ? value.toLowerCase() : value;
}

function providerMapped(provider, tokenAddress) {
  return Boolean(
    provider
      && provider.status === "active"
      && typeof provider.providerId === "string"
      && provider.providerId.trim().length > 0
      && isAddress(provider.tokenContract)
      && lower(provider.tokenContract) === lower(tokenAddress)
      && typeof provider.lastVerifiedAt === "string"
      && !Number.isNaN(Date.parse(provider.lastVerifiedAt))
  );
}

function dexSnapshotUsable({ market, providers, snapshot, nowMs = Date.now() }) {
  const blockers = [];
  const policy = providers.observationPolicy || {};

  if (!isAddress(market.canonicalPair)) blockers.push("canonical-pair-unverified");
  if (!snapshot) blockers.push("dex-observation-missing");

  if (snapshot) {
    if (!isAddress(snapshot.pairAddress)) blockers.push("dex-observation-pair-invalid");
    if (
      isAddress(market.canonicalPair)
      && lower(snapshot.pairAddress) !== lower(market.canonicalPair)
    ) blockers.push("dex-observation-pair-mismatch");

    if (snapshot.chainId !== market.chainId) blockers.push("dex-observation-chain-mismatch");
    if (!Number.isInteger(snapshot.blockNumber) || snapshot.blockNumber <= 0) {
      blockers.push("dex-observation-block-missing");
    }

    const observedAtMs = Date.parse(snapshot.observedAt || "");
    if (Number.isNaN(observedAtMs)) {
      blockers.push("dex-observation-time-invalid");
    } else {
      const maxAge = Number(policy.maxDexObservationAgeSeconds || 0);
      if (maxAge <= 0 || nowMs - observedAtMs > maxAge * 1000) {
        blockers.push("dex-observation-stale");
      }
    }

    if (snapshot.ctgAddress && lower(snapshot.ctgAddress) !== lower(market.token.address)) {
      blockers.push("dex-observation-token-mismatch");
    }

    if (policy.requireStableQuoteForFiatDexSpot && snapshot.quoteStable !== true) {
      blockers.push("dex-quote-not-approved-stable");
    }

    if (!(Number(snapshot.quotePerCtg) > 0)) blockers.push("dex-price-invalid");
  }

  return { usable: blockers.length === 0, blockers };
}

function evaluatePriceReadiness({ market, providers, snapshot = null, nowMs = Date.now() }) {
  const policyErrors = [];

  if (market.pricingPolicy !== "market-derived-only") {
    policyErrors.push("pricing-policy-not-market-derived-only");
  }
  if (market.fixedPrice !== null) policyErrors.push("fixed-price-must-be-null");
  if (market.guaranteedPrice !== null) policyErrors.push("guaranteed-price-must-be-null");
  if (providers.observationPolicy?.allowStaticFallback !== false) {
    policyErrors.push("static-fallback-must-be-disabled");
  }
  if (providers.observationPolicy?.allowPlanningScenarioAsPrice !== false) {
    policyErrors.push("planning-scenario-price-must-be-disabled");
  }

  const dex = dexSnapshotUsable({ market, providers, snapshot, nowMs });
  const coingeckoMapped = providerMapped(providers.providers?.coingecko, market.token.address);

  const blockers = [];
  if (!dex.usable) blockers.push(...dex.blockers);
  if (!coingeckoMapped) blockers.push("indexed-provider-unmapped");

  const indexedFiatPriceAvailable = coingeckoMapped;
  const indicativeDexSpotAvailable = dex.usable;
  const metamaskPrerequisitesReady = indexedFiatPriceAvailable;
  const metamaskEntry = providers.providers?.metamask;
  const metamaskFiatDisplayConfirmed = Boolean(
    metamaskEntry
      && metamaskEntry.status === "verified-visible"
      && isAddress(metamaskEntry.tokenContract)
      && lower(metamaskEntry.tokenContract) === lower(market.token.address)
      && typeof metamaskEntry.lastVerifiedAt === "string"
      && !Number.isNaN(Date.parse(metamaskEntry.lastVerifiedAt))
  );

  return {
    policyValid: policyErrors.length === 0,
    policyErrors,
    indexedFiatPriceAvailable,
    indicativeDexSpotAvailable,
    metamaskPrerequisitesReady,
    metamaskFiatDisplayConfirmed,
    balanceDisplayReady: true,
    dexSpot: dex,
    blockers: Array.from(new Set(blockers)),
    displayRule: indexedFiatPriceAvailable
      ? "use-indexed-provider"
      : indicativeDexSpotAvailable
        ? "show-dex-spot-as-indicative-only"
        : "show-token-balance-with-price-unavailable",
  };
}

module.exports = {
  evaluatePriceReadiness,
  dexSnapshotUsable,
  providerMapped,
  isAddress,
};
