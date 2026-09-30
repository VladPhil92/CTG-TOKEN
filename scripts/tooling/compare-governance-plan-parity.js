#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message) {
  console.error(`Governance plan parity failed: ${message}`);
  process.exit(1);
}

function read(file, label) {
  if (!file || !fs.existsSync(file)) fail(`${label} plan is missing: ${file || "<empty>"}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function normalize(plan) {
  const copy = JSON.parse(JSON.stringify(plan));
  delete copy.generatedAt;
  return copy;
}

function digest(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const hh2Path = path.resolve(argValue("--hh2") || process.env.CTG_HH2_GOVERNANCE_PLAN || "hh2-governance-plan.json");
const hh3Path = path.resolve(argValue("--hh3") || process.env.CTG_HH3_GOVERNANCE_PLAN || "hh3-governance-plan.json");
const hh2 = normalize(read(hh2Path, "Hardhat 2"));
const hh3 = normalize(read(hh3Path, "Hardhat 3"));

const hh2Hash = digest(hh2);
const hh3Hash = digest(hh3);
if (hh2Hash !== hh3Hash) {
  const fields = [
    "actors",
    "phase1SafeToTimelock",
    "phase2PrivilegedRolesToTimelock",
  ];
  for (const field of fields) {
    if (JSON.stringify(hh2[field]) !== JSON.stringify(hh3[field])) {
      console.error(`Mismatch in ${field}`);
    }
  }
  fail(`Hardhat 2 hash ${hh2Hash} != Hardhat 3 hash ${hh3Hash}`);
}

const phase1 = hh3.phase1SafeToTimelock;
const phase2 = hh3.phase2PrivilegedRolesToTimelock;
for (const [name, phase] of [["phase1", phase1], ["phase2", phase2]]) {
  if (!phase?.operationId || !phase?.schedule?.data || !phase?.execute?.data) {
    fail(`${name} is missing deterministic operation/schedule/execute calldata`);
  }
}

console.log("Hardhat 2 ↔ Hardhat 3 governance plan parity passed.");
console.log(`Fingerprint: ${hh3Hash}`);
console.log(`Phase 1 operation: ${phase1.operationId}`);
console.log(`Phase 2 operation: ${phase2.operationId}`);
