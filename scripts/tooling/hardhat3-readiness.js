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
  assert(
    lanePackage.devDependencies?.[name] === version,
    `Hardhat 3 lane dependency ${name} must be pinned to ${version}.`,
    failures
  );
}

assert(config.includes("defineConfig"), "Hardhat 3 config must use defineConfig().", failures);
assert(config.includes("plugins:"), "Hardhat 3 plugins must be declaratively registered.", failures);
assert(config.includes('type: "edr-simulated"'), "Hardhat 3 lane must use an EDR simulated network.", failures);
assert(!config.includes('type: "http"'), "Hardhat 3 lane must not define an HTTP/live network.", failures);
assert(!config.includes("PRIVATE_KEY"), "Hardhat 3 lane must not reference PRIVATE_KEY.", failures);
assert(!config.includes("POLYGON_RPC_URL"), "Hardhat 3 lane must not reference Polygon RPC configuration.", failures);
assert(!config.includes("chainId: 137"), "Hardhat 3 lane must not configure Polygon mainnet chainId 137.", failures);
assert(config.includes('"storageLayout"'), "Hardhat 3 config must emit storageLayout.", failures);
assert(rootConfig.includes('"storageLayout"'), "Canonical Hardhat 2 config must emit storageLayout.", failures);

assert(syncScript.includes('createHash("sha256")'), "Source mirror must fingerprint Solidity files with SHA-256.", failures);
assert(syncScript.includes('path.join(repositoryRoot, "contracts")'), "Source mirror must originate from the root contracts directory.", failures);
assert(smokeTest.includes('hre.network.create("ctgSimulated")'), "Smoke test must create an explicit simulated network connection.", failures);
assert(smokeTest.includes("upgrades(hre, connection)"), "Smoke test must use the Hardhat 3 OpenZeppelin upgrades factory.", failures);
assert(!smokeTest.includes("hre.upgrades"), "Legacy implicit hre.upgrades must not appear in the Hardhat 3 lane.", failures);

for (const feature of [
  "batchTransfer",
  "toggleFees",
  "toggleAntiWhale",
  "toggleBlacklist",
  "createVestingSchedule",
]) {
  assert(parityTest.includes(feature), `Hardhat 3 behavioral parity must cover ${feature}.`, failures);
}
assert(remediationTest.includes("validateUpgrade"), "Hardhat 3 remediation suite must call validateUpgrade().", failures);
assert(remediationTest.includes("upgradeProxy"), "Hardhat 3 remediation suite must execute a simulated upgradeProxy().", failures);
assert(remediationTest.includes("getImplementationAddress"), "Hardhat 3 remediation suite must assert implementation change.", failures);

assert(storageComparator.includes("CTGOneV3"), "Storage comparator must cover CTGOneV3.", failures);
assert(storageComparator.includes("CTGOneV3Remediation"), "Storage comparator must cover remediation candidate.", failures);
assert(storageComparator.includes('createHash("sha256")'), "Storage comparator must fingerprint normalized layouts.", failures);
assert(runner.includes("parity requires both root and hardhat3 phases"), "Runner must forbid standalone parity certification.", failures);

assert(
  rootPackage.scripts?.["hardhat3:storage-parity"] === "node scripts/tooling/compare-storage-layouts.js",
  "Root package must expose the storage parity command.",
  failures
);
assert(
  rootPackage.scripts?.["hardhat3:runtime-parity"] ===
    "npm run compile && npm run hardhat3:check && npm run hardhat3:storage-parity",
  "Root package must expose a full runtime parity command.",
  failures
);

assert(
  String(rootPackage.devDependencies?.hardhat || "").startsWith("^2."),
  "Root production toolchain must remain on Hardhat 2 until cutover criteria pass.",
  failures
);
assert(
  String(rootPackage.devDependencies?.["@openzeppelin/hardhat-upgrades"] || "").startsWith("^3."),
  "Root production OpenZeppelin Upgrades plugin must remain on the validated Hardhat 2 generation.",
  failures
);

if (!fs.existsSync(laneRoot)) {
  failures.push("Hardhat 3 lane directory is missing.");
}

const runtimeReady = nodeSupportsHardhat3(process.version);
const requireRuntime = process.argv.includes("--require-runtime");
if (requireRuntime && !runtimeReady) {
  failures.push(`Node ${process.version} is below the Hardhat 3 lane minimum v22.10.0.`);
}

if (failures.length > 0) {
  console.error("Hardhat 3 migration preflight failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Hardhat 3 migration preflight passed.");
console.log(`Runtime: ${process.version} (${runtimeReady ? "Hardhat 3 compatible" : "upgrade to Node >=22.10.0 to execute lane"})`);
console.log("Behavioral parity, remediation upgrade coverage and storage-layout comparison gates are present.");
console.log("Production root remains isolated on the canonical Hardhat 2 / UUPS baseline.");
