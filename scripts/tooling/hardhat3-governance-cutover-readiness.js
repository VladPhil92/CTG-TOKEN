#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const failures = [];

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}
function check(condition, message) {
  if (!condition) failures.push(message);
}

const legacyModel = read("scripts/governance/convergence-plan.js");
const hh3Model = read("toolchains/hardhat3/scripts/governance-model.mjs");
const verifier = read("toolchains/hardhat3/scripts/verify-mainnet-governance.mjs");
const hh3Prepare = read("toolchains/hardhat3/scripts/prepare-token-remediation-upgrade.mjs");
const governedTest = read("toolchains/hardhat3/test/CTGOneV3GovernedUpgrade.hh3.js");
const packageJson = JSON.parse(read("toolchains/hardhat3/package.json"));

for (const marker of [
  "CTG_GOVERNANCE_CONVERGENCE_V1_SAFE_ROLES",
  "CTG_GOVERNANCE_CONVERGENCE_V1_PRIVILEGED_ROLES",
]) {
  check(legacyModel.includes(marker) && hh3Model.includes(marker), `HH2/HH3 governance model must share ${marker}`);
}
check(verifier.includes('hre.network.create("polygonReadOnly")'), "HH3 governance verifier must use polygonReadOnly");
check(verifier.includes("CTG_MAINNET_SIGNING_ENABLED"), "HH3 governance verifier must reject mainnet signing mode");
check(verifier.includes("PRIVATE_KEY"), "HH3 governance verifier must reject private keys");
check(!verifier.includes("getSigners("), "HH3 governance verifier must never request signers");
check(!verifier.includes("sendTransaction("), "HH3 governance verifier must never submit transactions");
check(!verifier.includes("upgradeToAndCall("), "HH3 governance verifier must remain verification-only");

check(hh3Prepare.includes("CTG_TOKEN_REMEDIATION_V1:"), "HH3 remediation planner must use the legacy production salt domain");
check(!hh3Prepare.includes("CTG_TOKEN_REMEDIATION_HH3_V1"), "HH3 remediation planner must not fork the production operation-id domain");
check(hh3Prepare.includes("CTGOne: upgrade canonical proxy to CTGOneV3Remediation"), "HH3 remediation planner must preserve the canonical action label");

for (const marker of ["schedule.data", "execute.data", "hashOperationBatch", "evm_increaseTime", "upgradeToAndCall"]) {
  check(governedTest.includes(marker), `Governed upgrade simulation must exercise ${marker}`);
}

check(Boolean(packageJson.scripts?.["governance:plan"]), "HH3 package must expose governance:plan");
check(Boolean(packageJson.scripts?.["governance:verify"]), "HH3 package must expose governance:verify");
check(Boolean(packageJson.scripts?.["test:governed-upgrade"]), "HH3 package must expose governed-upgrade simulation");

if (failures.length) {
  console.error("Hardhat 3 governance cutover readiness failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Hardhat 3 governance cutover readiness passed.");
console.log("Governance verification is read-only and deterministic governance calldata preserves the HH2 production domain.");
