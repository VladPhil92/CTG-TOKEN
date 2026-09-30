#!/usr/bin/env node

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "../..");
const hh3 = path.join(root, "toolchains", "hardhat3");
const output = path.resolve(
  root,
  process.env.HARDHAT3_CERTIFICATION_REPORT || "artifacts/hardhat3-production-certification.json"
);

function fail(message) {
  console.error(`Hardhat 3 production certification failed: ${message}`);
  process.exit(1);
}

function sha256(file) {
  if (!fs.existsSync(file)) fail(`missing required evidence file ${path.relative(root, file)}`);
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function commandVersion(command, args, cwd = root) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      CTG_MAINNET_SIGNING_ENABLED: "false",
      CTG_AMOY_SIGNING_ENABLED: "false",
      CTG_ALLOW_TESTNET_DEPLOY: "false",
      PRIVATE_KEY: "",
      MNEMONIC: "",
    },
  });
  if (result.status !== 0) fail(`${command} ${args.join(" ")} failed while collecting version evidence`);
  return (result.stdout || result.stderr || "").trim().split(/\r?\n/)[0];
}

const hh3Package = JSON.parse(fs.readFileSync(path.join(hh3, "package.json"), "utf8"));
const hh3LockPath = path.join(hh3, "package-lock.json");
const lockAttestationPath = path.join(hh3, "dependency-lock.sha256");
const storageParityPath = path.join(root, "artifacts", "toolchain-storage-parity.json");
const sourceManifestPath = path.join(hh3, ".source-manifest.json");

if (!fs.existsSync(hh3LockPath)) fail("generated Hardhat 3 package-lock.json is required for certification");
if (!fs.existsSync(lockAttestationPath)) fail("toolchains/hardhat3/dependency-lock.sha256 is required");
if (!fs.existsSync(storageParityPath)) fail("storage parity report is required; run hardhat3:storage-parity first");
if (!fs.existsSync(sourceManifestPath)) fail("Hardhat 3 source manifest is required; run the Hardhat 3 build first");

const expectedLockHash = fs.readFileSync(lockAttestationPath, "utf8").trim().split(/\s+/)[0];
if (!/^[0-9a-f]{64}$/i.test(expectedLockHash)) fail("dependency-lock.sha256 does not contain a valid SHA-256 digest");
const actualLockHash = sha256(hh3LockPath);
if (actualLockHash !== expectedLockHash.toLowerCase()) {
  fail(`Hardhat 3 dependency graph differs from attestation: expected ${expectedLockHash}, got ${actualLockHash}`);
}

const storageParity = JSON.parse(fs.readFileSync(storageParityPath, "utf8"));
const mismatches = Object.entries(storageParity.targets || {}).filter(([, target]) => target.match !== true);
if (mismatches.length > 0) fail(`storage parity mismatch: ${mismatches.map(([name]) => name).join(", ")}`);

const report = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  status: "CERTIFIED",
  scope: "Hardhat 3 deterministic build/test/storage-parity and operational safety lane",
  dependencyPolicy: "Exact dependency graph is regenerated under pinned Node/npm and must match the committed SHA-256 attestation before npm ci is allowed.",
  safety: {
    polygonSigningAllowed: false,
    amoySigningAllowedDuringCertification: false,
    testnetDeploymentAllowedDuringCertification: false,
    privateKeyLoaded: false,
    transactionBroadcast: false,
  },
  runtime: {
    node: process.version,
    npm: commandVersion("npm", ["--version"]),
    hardhat: commandVersion("npx", ["hardhat", "--version"], hh3),
    expectedHardhat: hh3Package.devDependencies.hardhat,
    nodeEngine: hh3Package.engines && hh3Package.engines.node,
  },
  evidence: {
    hardhat3PackageJsonSha256: sha256(path.join(hh3, "package.json")),
    hardhat3PackageLockSha256: actualLockHash,
    dependencyLockAttestationSha256: sha256(lockAttestationPath),
    hardhat3ConfigSha256: sha256(path.join(hh3, "hardhat.config.js")),
    hardhat3OperationalConfigSha256: sha256(path.join(hh3, "hardhat.operational.config.js")),
    sourceManifestSha256: sha256(sourceManifestPath),
    storageParityReportSha256: sha256(storageParityPath),
  },
  dependencyGraph: {
    expectedSha256: expectedLockHash.toLowerCase(),
    actualSha256: actualLockHash,
    match: true,
  },
  storageParity: Object.fromEntries(
    Object.entries(storageParity.targets || {}).map(([name, target]) => [name, {
      match: target.match,
      hardhat2Fingerprint: target.hardhat2 && target.hardhat2.fingerprint,
      hardhat3Fingerprint: target.hardhat3 && target.hardhat3.fingerprint,
    }])
  ),
};

const provenancePath = path.join(hh3, "mainnet-provenance-hh3.json");
if (fs.existsSync(provenancePath)) {
  report.evidence.mainnetProvenanceSha256 = sha256(provenancePath);
  report.polygonReadOnlyProvenanceIncluded = true;
} else {
  report.polygonReadOnlyProvenanceIncluded = false;
}

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Hardhat 3 production certification: ${report.status}`);
console.log(`Dependency graph: ${actualLockHash}`);
console.log(`Evidence: ${path.relative(root, output)}`);
