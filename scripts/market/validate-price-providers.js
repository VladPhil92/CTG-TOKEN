#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const market = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market.json"), "utf8"));
const providers = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-price-providers.json"), "utf8"));
const candidates = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market-candidates.json"), "utf8"));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function validAddress(value) {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);
}

const canonicalToken = deployment.token.address.toLowerCase();

assert(providers.schemaVersion === 1, "Price-provider registry schemaVersion must be 1");
assert(providers.chainId === 137 && providers.chainId === deployment.chainId, "Price-provider registry chain mismatch");
assert(providers.token.address.toLowerCase() === canonicalToken, "Price-provider registry token drifted");
assert(providers.token.decimals === deployment.token.decimals, "Price-provider registry decimals drifted");
assert(providers.observationPolicy.allowStaticFallback === false, "Static CTG price fallback must remain disabled");
assert(providers.observationPolicy.allowPlanningScenarioAsPrice === false, "Planning scenarios must never become price sources");
assert(Number(providers.observationPolicy.maxDexObservationAgeSeconds) > 0, "DEX observation max age must be positive");

for (const [name, provider] of Object.entries(providers.providers || {})) {
  assert(["unmapped", "active", "provider-dependent", "verified-visible"].includes(provider.status), `Unsupported provider status: ${name}`);

  if (provider.status === "active") {
    assert(typeof provider.providerId === "string" && provider.providerId.trim().length > 0, `${name} active mapping requires providerId`);
    assert(validAddress(provider.tokenContract), `${name} active mapping requires tokenContract`);
    assert(provider.tokenContract.toLowerCase() === canonicalToken, `${name} active mapping must reference canonical CTG`);
    assert(typeof provider.lastVerifiedAt === "string" && !Number.isNaN(Date.parse(provider.lastVerifiedAt)), `${name} active mapping requires lastVerifiedAt`);
  }

  if (provider.status === "unmapped") {
    assert(provider.providerId === null, `${name} unmapped providerId must remain null`);
  }

  if (provider.status === "verified-visible") {
    assert(name === "metamask", "verified-visible is reserved for wallet-display verification");
    assert(validAddress(provider.tokenContract), "MetaMask verification requires canonical tokenContract");
    assert(provider.tokenContract.toLowerCase() === canonicalToken, "MetaMask verification must reference canonical CTG");
    assert(typeof provider.lastVerifiedAt === "string" && !Number.isNaN(Date.parse(provider.lastVerifiedAt)), "MetaMask verification requires lastVerifiedAt");
  }
}

assert(candidates.schemaVersion === 1 && candidates.chainId === 137, "Market candidate registry mismatch");
assert(candidates.token.toLowerCase() === canonicalToken, "Market candidate token drifted");
for (const candidate of candidates.candidates || []) {
  assert(validAddress(candidate.pair), "Market candidate pair is invalid");
  assert(candidate.canonical === false, "Candidate registry must not declare a canonical market");
  assert(candidate.status !== "active", "Candidate registry cannot activate a market");
}

if (market.canonicalPair === null) {
  assert(market.marketDataAuthority === null, "Unverified market must not define a market-data authority");
}

console.log("CTG price-provider and market-candidate policy validation: PASS");
