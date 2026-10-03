#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const market = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market.json"), "utf8"));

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

if (market.canonicalPair !== null) {
  assert(/^0x[0-9a-fA-F]{40}$/.test(market.canonicalPair), "Canonical pair must be a valid EVM address");
  assert(typeof market.quoteAsset === "string" && market.quoteAsset.length > 0, "Canonical pair requires a quote asset");
  assert(typeof market.marketDataAuthority === "string" && market.marketDataAuthority.length > 0, "Canonical pair requires a market-data authority");
}

console.log("CTG market registry validation: PASS");
