#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const market = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market.json"), "utf8"));
const supplyPolicyPath = path.join(root, "deployments/polygon-supply-policy.json");
const priceProviderPath = path.join(root, "deployments/polygon-price-providers.json");
const marketCandidatesPath = path.join(root, "deployments/polygon-market-candidates.json");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(market.chainId === deployment.chainId, "Market registry chain ID must match canonical deployment");
assert(
  market.token.address.toLowerCase() === deployment.token.address.toLowerCase(),
  "Market registry token must match canonical deployment"
);
assert(market.token.symbol === deployment.token.symbol, "Market registry symbol drifted");
assert(market.token.decimals === deployment.token.decimals, "Market registry decimals drifted");
assert(market.pricingPolicy === "market-derived-only", "CTG pricing policy must remain market-derived-only");
assert(market.fixedPrice === null, "CTG must not define a fixed fiat price");
assert(market.guaranteedPrice === null, "CTG must not define a guaranteed fiat price");
assert(market.supplyAuthority === "deployments/polygon-supply-policy.json", "Market registry must point to canonical supply policy");
assert(fs.existsSync(supplyPolicyPath), "Canonical supply policy file is missing");
assert(market.priceProviderRegistry === "deployments/polygon-price-providers.json", "Market registry must point to price-provider registry");
assert(market.marketCandidateRegistry === "deployments/polygon-market-candidates.json", "Market registry must point to market-candidate registry");
assert(fs.existsSync(priceProviderPath), "Price-provider registry file is missing");
assert(fs.existsSync(marketCandidatesPath), "Market-candidate registry file is missing");
assert(["unavailable", "indicative-dex", "indexed-provider"].includes(market.priceDisplayStatus), "Unsupported priceDisplayStatus");

const supplyPolicy = JSON.parse(fs.readFileSync(supplyPolicyPath, "utf8"));
assert(supplyPolicy.chainId === market.chainId, "Supply policy and market registry chain IDs differ");
assert(
  supplyPolicy.token.address.toLowerCase() === market.token.address.toLowerCase(),
  "Supply policy and market registry token addresses differ"
);

if (market.circulatingSupplyStatus !== "reconciled") {
  assert(market.circulatingSupply === null, "Unreconciled circulating supply must remain null");
} else {
  assert(supplyPolicy.status === "reconciled", "Market registry cannot be reconciled before supply policy");
  assert(typeof market.circulatingSupply === "string" && market.circulatingSupply.length > 0, "Reconciled market registry requires circulatingSupply");
}

for (const gateName of ["governanceReadiness", "securityReview", "complianceReview"]) {
  const gate = market[gateName];
  assert(gate && ["pending", "approved"].includes(gate.status), `${gateName}.status must be pending or approved`);
  if (gate.status === "approved") {
    assert(typeof gate.evidence === "string" && gate.evidence.trim().length >= 12, `${gateName} approval requires evidence`);
    assert(typeof gate.reviewedAt === "string" && !Number.isNaN(Date.parse(gate.reviewedAt)), `${gateName} approval requires reviewedAt`);
  }
}

const accountingStatus = deployment.ecosystem?.CTGAccounting?.implementationStatus || "";
const criticalAccountingRemediated =
  !/exploitable today|pre-fix version|have NOT been deployed/i.test(accountingStatus);

const structurallyReady =
  criticalAccountingRemediated
  && market.circulatingSupplyStatus === "reconciled"
  && market.canonicalPair !== null
  && typeof market.marketDataAuthority === "string"
  && market.marketDataAuthority.length > 0
  && market.governanceReadiness.status === "approved"
  && market.securityReview.status === "approved"
  && market.complianceReview.status === "approved";

if (!structurallyReady) {
  assert(market.publicMarketPromotion === "blocked", "Public market promotion must remain blocked while required market evidence is incomplete");
}

if (market.canonicalPair !== null) {
  assert(/^0x[0-9a-fA-F]{40}$/.test(market.canonicalPair), "Canonical pair must be a valid EVM address");
  assert(typeof market.quoteAsset === "string" && market.quoteAsset.length > 0, "Canonical pair requires a quote asset");
  assert(typeof market.marketDataAuthority === "string" && market.marketDataAuthority.length > 0, "Canonical pair requires a market-data authority");
}

console.log("CTG market registry validation: PASS");
