#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const policy = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-supply-policy.json"), "utf8"));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function canonical(address) {
  if (typeof address !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new Error(`Invalid EVM address in supply policy: ${address}`);
  }
  return address.toLowerCase();
}

function collectRequiredProductionAddresses(registry) {
  const required = new Map();
  const add = (address, label) => {
    if (!address) return;
    required.set(canonical(address), label);
  };

  add(registry.token.address, "canonical token proxy");
  add(registry.proxy && registry.proxy.implementation, "canonical token implementation");
  add(registry.deployment && registry.deployment.deployer, "legacy deployer EOA");
  add(
    registry.governance && registry.governance.timelock && registry.governance.timelock.address,
    "governance timelock"
  );

  for (const [name, entry] of Object.entries(registry.ecosystem || {})) {
    if (!entry || typeof entry !== "object") continue;
    add(entry.proxy, `${name} proxy`);
    add(entry.implementation, `${name} implementation`);
  }

  for (const [name, entry] of Object.entries(registry.otherMainnetContracts || {})) {
    if (!entry || typeof entry !== "object") continue;
    add(entry.address, name);
  }

  return required;
}

assert(policy.schemaVersion === 1, "Supply policy schemaVersion must be 1");
assert(policy.chainId === deployment.chainId, "Supply policy chain ID must match canonical deployment");
assert(
  policy.token.address.toLowerCase() === deployment.token.address.toLowerCase(),
  "Supply policy token must match canonical deployment"
);
assert(policy.token.decimals === deployment.token.decimals, "Supply policy decimals must match canonical deployment");

const allowed = new Set(policy.classificationPolicy.allowedTreatments);
assert(
  allowed.has("unknown") && allowed.has("circulating") && allowed.has("non-circulating"),
  "Supply policy treatments are incomplete"
);
assert(
  policy.classificationPolicy.defaultTreatment === "unknown",
  "Default supply treatment must remain fail-closed as unknown"
);

const seen = new Set();
for (const entry of policy.addresses) {
  const address = canonical(entry.address);
  assert(!seen.has(address), `Duplicate supply-policy address: ${entry.address}`);
  seen.add(address);
  assert(allowed.has(entry.treatment), `Unsupported treatment for ${entry.label}`);

  if (entry.treatment === "non-circulating") {
    assert(
      typeof entry.classificationEvidence === "string" && entry.classificationEvidence.trim().length >= 12,
      `Non-circulating treatment for ${entry.label} requires explicit classificationEvidence`
    );
  }
}

const required = collectRequiredProductionAddresses(deployment);
for (const [address, label] of required.entries()) {
  assert(seen.has(address), `Supply policy is missing production address: ${label} (${address})`);
}

assert(
  policy.inventoryReview && ["pending", "approved"].includes(policy.inventoryReview.status),
  "inventoryReview.status must be pending or approved"
);
if (policy.inventoryReview.status === "approved") {
  assert(
    typeof policy.inventoryReview.evidence === "string" && policy.inventoryReview.evidence.trim().length >= 12,
    "Approved inventoryReview requires evidence"
  );
}

assert(
  policy.status === "classification-pending" || policy.status === "reconciled",
  "Unsupported supply policy status"
);
if (policy.status === "reconciled") {
  assert(
    policy.addresses.every((entry) => entry.treatment !== "unknown"),
    "Reconciled status requires every tracked address to be classified"
  );
  assert(policy.inventoryReview.status === "approved", "Reconciled status requires approved address inventory review");
  assert(
    policy.reconciliationApproval
      && typeof policy.reconciliationApproval.approvedBy === "string"
      && policy.reconciliationApproval.approvedBy.trim().length > 0
      && typeof policy.reconciliationApproval.approvedAt === "string"
      && !Number.isNaN(Date.parse(policy.reconciliationApproval.approvedAt))
      && typeof policy.reconciliationApproval.evidence === "string"
      && policy.reconciliationApproval.evidence.trim().length >= 12,
    "Reconciled status requires explicit treasury/governance approval metadata"
  );
}

console.log(
  `CTG supply policy validation: PASS (${policy.addresses.length} tracked addresses; ${required.size} canonical production addresses covered)`
);
