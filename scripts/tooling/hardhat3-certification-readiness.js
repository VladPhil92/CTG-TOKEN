#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const failures = [];
const assert = (condition, message) => { if (!condition) failures.push(message); };

const attestationPath = path.join(root, "toolchains/hardhat3/dependency-lock.sha256");
assert(fs.existsSync(attestationPath), "Hardhat 3 dependency-lock.sha256 must exist.");
if (fs.existsSync(attestationPath)) {
  const digest = fs.readFileSync(attestationPath, "utf8").trim().split(/\s+/)[0];
  assert(/^[0-9a-f]{64}$/i.test(digest), "Hardhat 3 dependency attestation must be a SHA-256 digest.");
}

const lanePackage = JSON.parse(read("toolchains/hardhat3/package.json"));
assert(
  lanePackage.scripts?.["install:attested"] === "node scripts/install-attested-dependencies.mjs",
  "Hardhat 3 must expose install:attested."
);

const installer = read("toolchains/hardhat3/scripts/install-attested-dependencies.mjs");
for (const required of [
  'createHash("sha256")',
  '"ci", "--ignore-scripts"',
  "dependency-lock.sha256",
]) {
  assert(installer.includes(required), `Attested installer must contain ${required}.`);
}
assert(installer.indexOf("actual !== expected") < installer.indexOf('"ci", "--ignore-scripts"'),
  "Dependency hash must be validated before npm ci executes.");

assert(!installer.includes("--package-lock-only"), "Attested installer must not re-resolve dependencies.");
assert(fs.existsSync(path.join(root, "toolchains/hardhat3/package-lock.json")), "Reviewed lane package-lock.json must be committed.");

const workflow = read(".github/workflows/hardhat3-production-certification.yml");
assert(workflow.includes("runs-on: ubuntu-latest"), "Certification must be runnable on GitHub-hosted compute.");
assert(workflow.includes("node-version: '22.16.0'"), "Certification must pin Node 22.16.0.");
assert(workflow.includes("npm run install:attested"), "Hosted certification must use the attested installer.");
assert(workflow.includes("include-hidden-files: true"), "Certification artifact must preserve hidden source manifest evidence.");
for (const disabled of [
  "CTG_MAINNET_SIGNING_ENABLED: 'false'",
  "CTG_AMOY_SIGNING_ENABLED: 'false'",
  "CTG_ALLOW_TESTNET_DEPLOY: 'false'",
  "PRIVATE_KEY: ''",
]) {
  assert(workflow.includes(disabled), `Certification workflow must enforce ${disabled}.`);
}

const runner = read("scripts/runner/verify-phase.js");
assert(runner.includes("Install attested Hardhat 3 dependencies"), "Self-hosted runner must use the attested install path.");
assert(runner.includes('["run", "install:attested"]'), "Self-hosted runner must invoke install:attested.");

const generator = read("scripts/tooling/generate-hardhat3-certification.js");
assert(generator.includes('status: "CERTIFIED"'), "Certification generator must emit an explicit CERTIFIED status.");
assert(generator.includes("dependencyGraph"), "Certification evidence must include dependency graph attestation.");
assert(generator.includes("storageParity"), "Certification evidence must include storage parity.");
assert(generator.includes("transactionBroadcast: false"), "Certification evidence must assert no transaction broadcast.");

if (failures.length > 0) {
  console.error("Hardhat 3 production certification policy failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Hardhat 3 production certification policy passed.");
console.log("Hosted and self-hosted lanes share the same attested dependency policy.");
console.log("Certification remains signing-disabled and transaction-free.");
