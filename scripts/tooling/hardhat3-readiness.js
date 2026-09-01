const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const laneRoot = path.join(root, "toolchains/hardhat3");

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function assert(condition, message, failures) {
  if (!condition) failures.push(message);
}

function parseVersion(version) {
  return version.replace(/^v/, "").split(".").map((part) => Number.parseInt(part, 10));
}

function nodeSupportsHardhat3(version) {
  const [major, minor] = parseVersion(version);
  return major > 22 || (major === 22 && minor >= 10);
}

const failures = [];
const rootPackage = JSON.parse(read("package.json"));
const lanePackage = JSON.parse(read("toolchains/hardhat3/package.json"));
const rootConfig = read("hardhat.config.js");
const config = read("toolchains/hardhat3/hardhat.config.js");
const operationalConfig = read("toolchains/hardhat3/hardhat.operational.config.js");
const operationalSafety = read("toolchains/hardhat3/scripts/assert-operational-safety.mjs");
const amoyDeploy = read("toolchains/hardhat3/scripts/deploy-amoy-v3.mjs");
const hh3Provenance = read("toolchains/hardhat3/scripts/verify-mainnet-provenance.mjs");
const hh3PrepareRemediation = read("toolchains/hardhat3/scripts/prepare-token-remediation-upgrade.mjs");
const syncScript = read("toolchains/hardhat3/scripts/sync-contracts.mjs");
const smokeTest = read("toolchains/hardhat3/test/CTGOneV3.hh3.smoke.js");
const parityTest = read("toolchains/hardhat3/test/CTGOneV3.hh3.parity.js");
const remediationTest = read("toolchains/hardhat3/test/CTGOneV3Remediation.hh3.upgrade.js");
const storageComparator = read("scripts/tooling/compare-storage-layouts.js");
const runner = read("scripts/runner/verify-phase.js");

const expectedDependencies = {
  hardhat: "3.15.0",
  "@nomicfoundation/hardhat-toolbox-mocha-ethers": "3.0.7",
  "@nomicfoundation/hardhat-ethers": "4.0.15",
  "@openzeppelin/hardhat-upgrades": "4.1.0",
  "@openzeppelin/contracts": "5.4.0",
  "@openzeppelin/contracts-upgradeable": "5.4.0",
  ethers: "6.17.0",
  chai: "6.2.2",
  mocha: "11.8.0",
};

assert(lanePackage.type === "module", "Hardhat 3 lane must be ESM.", failures);
assert(
  lanePackage.engines && lanePackage.engines.node === ">=22.10.0 <25",
  "Hardhat 3 lane must pin the supported Node 22+ runtime window.",
  failures
);
for (const [name, version] of Object.entries(expectedDependencies)) {
  assert(lanePackage.devDependencies?.[name] === version, `Hardhat 3 lane dependency ${name} must be pinned to ${version}.`, failures);
}

assert(config.includes("defineConfig"), "Hardhat 3 simulation config must use defineConfig().", failures);
assert(config.includes('type: "edr-simulated"'), "Hardhat 3 simulation lane must use EDR.", failures);
assert(!config.includes('type: "http"'), "Simulation config must not define HTTP networks.", failures);
assert(!config.includes("PRIVATE_KEY"), "Simulation config must not reference PRIVATE_KEY.", failures);
assert(!config.includes("chainId: 137"), "Simulation config must not configure Polygon mainnet.", failures);
assert(config.includes('"storageLayout"'), "Hardhat 3 simulation config must emit storageLayout.", failures);
assert(rootConfig.includes('"storageLayout"'), "Canonical Hardhat 2 config must emit storageLayout.", failures);

assert(operationalConfig.includes('polygonReadOnly:'), "Hardhat 3 operational config must define polygonReadOnly.", failures);
assert(operationalConfig.includes('amoy:'), "Hardhat 3 operational config must define Amoy.", failures);
assert(operationalConfig.includes('chainId: 137'), "Operational Polygon must pin chainId 137.", failures);
assert(operationalConfig.includes('chainId: 80002'), "Operational Amoy must pin chainId 80002.", failures);
assert(operationalConfig.includes("CTG_AMOY_SIGNING_ENABLED"), "Amoy signing must require explicit opt-in.", failures);
assert(!operationalConfig.includes("CTG_MAINNET_SIGNING_ENABLED"), "Hardhat 3 operational config must not expose mainnet signing.", failures);
const polygonBlock = operationalConfig.match(/polygonReadOnly:\s*\{([\s\S]*?)\n\s*\},\n\s*amoy:/)?.[1] || "";
assert(Boolean(polygonBlock), "Could not parse polygonReadOnly config.", failures);
assert(!polygonBlock.includes("accounts:"), "Polygon read-only config must not define accounts.", failures);
assert(!polygonBlock.includes("PRIVATE_KEY"), "Polygon read-only config must not reference PRIVATE_KEY.", failures);
assert(operationalSafety.includes("Polygon read-only configuration must not define accounts"), "Operational safety script must gate Polygon accounts.", failures);

assert(amoyDeploy.includes("CTG_AMOY_SIGNING_ENABLED"), "Hardhat 3 Amoy deploy must require signing opt-in.", failures);
assert(amoyDeploy.includes("CTG_ALLOW_TESTNET_DEPLOY"), "Hardhat 3 Amoy deploy must require deploy opt-in.", failures);
assert(amoyDeploy.includes("80002"), "Hardhat 3 Amoy deploy must enforce chainId 80002.", failures);
assert(!amoyDeploy.includes("polygonReadOnly"), "Hardhat 3 Amoy deploy must not connect to Polygon.", failures);
assert(!amoyDeploy.includes("137"), "Hardhat 3 Amoy deploy must not contain mainnet chainId 137.", failures);

assert(hh3Provenance.includes('hre.network.create("polygonReadOnly")'), "Hardhat 3 provenance must use explicit read-only Polygon connection.", failures);
assert(hh3Provenance.includes("CTG_MAINNET_SIGNING_ENABLED"), "Hardhat 3 provenance must reject mainnet signing mode.", failures);
assert(!hh3Provenance.includes("sendTransaction"), "Hardhat 3 provenance must not send transactions.", failures);
assert(!hh3Provenance.includes("getSigners"), "Hardhat 3 provenance must not request signers.", failures);

assert(hh3PrepareRemediation.includes("CTG_STORAGE_PARITY_REPORT"), "Hardhat 3 upgrade preparation must require storage parity evidence.", failures);
assert(hh3PrepareRemediation.includes("CTG_HH3_PROVENANCE_REPORT"), "Hardhat 3 upgrade preparation must require provenance evidence.", failures);
assert(hh3PrepareRemediation.includes("transactionSubmission: false"), "Hardhat 3 upgrade preparation must remain non-broadcasting.", failures);

assert(syncScript.includes('createHash("sha256")'), "Source mirror must fingerprint Solidity files with SHA-256.", failures);
assert(syncScript.includes('path.join(repositoryRoot, "contracts")'), "Source mirror must originate from root contracts.", failures);
assert(smokeTest.includes('hre.network.create("ctgSimulated")'), "Smoke test must create explicit simulated connection.", failures);
assert(smokeTest.includes("upgrades(hre, connection)"), "Smoke test must use Hardhat 3 upgrades factory.", failures);
assert(!smokeTest.includes("hre.upgrades"), "Legacy hre.upgrades must not appear in HH3 lane.", failures);

for (const feature of ["batchTransfer", "toggleFees", "toggleAntiWhale", "toggleBlacklist", "createVestingSchedule", "pause", "burn"]) {
  assert(parityTest.includes(feature), `Hardhat 3 behavioral parity must cover ${feature}.`, failures);
}
assert(remediationTest.includes("validateUpgrade"), "Remediation suite must call validateUpgrade().", failures);
assert(remediationTest.includes("upgradeProxy"), "Remediation suite must execute simulated upgradeProxy().", failures);
assert(remediationTest.includes("getImplementationAddress"), "Remediation suite must assert implementation change.", failures);

assert(storageComparator.includes("CTGOneV3"), "Storage comparator must cover CTGOneV3.", failures);
assert(storageComparator.includes("CTGOneV3Remediation"), "Storage comparator must cover remediation candidate.", failures);
assert(storageComparator.includes('createHash("sha256")'), "Storage comparator must fingerprint normalized layouts.", failures);
assert(runner.includes("parity requires both root and hardhat3 phases"), "Runner must forbid standalone parity certification.", failures);

assert(rootPackage.scripts?.["hardhat3:storage-parity"] === "node scripts/tooling/compare-storage-layouts.js", "Root package must expose storage parity.", failures);
assert(rootPackage.scripts?.["hardhat3:operational-preflight"], "Root package must expose Hardhat 3 operational preflight.", failures);
assert(rootPackage.scripts?.["hardhat3:provenance"], "Root package must expose Hardhat 3 provenance.", failures);
assert(rootPackage.scripts?.["hardhat3:deploy-amoy"], "Root package must expose Hardhat 3 Amoy deployment.", failures);
assert(rootPackage.scripts?.["hardhat3:prepare-token-remediation"], "Root package must expose Hardhat 3 remediation preparation.", failures);

assert(String(rootPackage.devDependencies?.hardhat || "").startsWith("^2."), "Root production toolchain must remain on Hardhat 2 until cutover completes.", failures);
assert(String(rootPackage.devDependencies?.["@openzeppelin/hardhat-upgrades"] || "").startsWith("^3."), "Root OpenZeppelin Upgrades must remain on validated Hardhat 2 generation.", failures);

if (!fs.existsSync(laneRoot)) failures.push("Hardhat 3 lane directory is missing.");

const runtimeReady = nodeSupportsHardhat3(process.version);
const requireRuntime = process.argv.includes("--require-runtime");
if (requireRuntime && !runtimeReady) failures.push(`Node ${process.version} is below Hardhat 3 minimum v22.10.0.`);

if (failures.length > 0) {
  console.error("Hardhat 3 migration preflight failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Hardhat 3 migration preflight passed.");
console.log(`Runtime: ${process.version} (${runtimeReady ? "Hardhat 3 compatible" : "upgrade to Node >=22.10.0 to execute lane"})`);
console.log("Simulation parity and operational cutover safety gates are present.");
console.log("Polygon remains read-only in Hardhat 3; Amoy signing is explicit opt-in only.");
console.log("Production root remains on the canonical Hardhat 2 / UUPS baseline pending runtime evidence.");
