#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { getAddress } = require("ethers");

const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const policy = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-supply-policy.json"), "utf8"));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(policy.schemaVersion === 1, "Supply policy schemaVersion must be 1");
assert(policy.chainId === deployment.chainId, "Supply policy chain ID must match canonical deployment");
assert(
  policy.token.address.toLowerCase() === deployment.token.address.toLowerCase(),
  "Supply policy token must match canonical deployment"
);
assert(policy.token.decimals === deployment.token.decimals, "Supply policy decimals must match canonical deployment");

const allowed = new Set(policy.classificationPolicy.allowedTreatments);
assert(allowed.has("unknown") && allowed.has("circulating") && allowed.has("non-circulating"), "Supply policy treatments are incomplete");
assert(policy.classificationPolicy.defaultTreatment === "unknown", "Default supply treatment must remain fail-closed as unknown");

const seen = new Set();
for (const entry of policy.addresses) {
  const canonical = getAddress(entry.address).toLowerCase();
  assert(!seen.has(canonical), `Duplicate supply-policy address: ${entry.address}`);
  seen.add(canonical);
  assert(allowed.has(entry.treatment), `Unsupported treatment for ${entry.label}`);

  if (entry.treatment === "non-circulating") {
    assert(
      typeof entry.classificationEvidence === "string" && entry.classificationEvidence.trim().length >= 12,
      `Non-circulating treatment for ${entry.label} requires explicit classificationEvidence`
    );
  }
}

assert(policy.status === "classification-pending" || policy.status === "reconciled", "Unsupported supply policy status");
if (policy.status === "reconciled") {
  assert(policy.addresses.every((entry) => entry.treatment !== "unknown"), "Reconciled status requires every tracked address to be classified");
}

console.log(`CTG supply policy validation: PASS (${policy.addresses.length} tracked addresses)`);
