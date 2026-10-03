#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ethers, upgrades, artifacts } = require("hardhat");

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function normalizeType(layout, typeId, ancestry = new Set()) {
  const type = layout.types[typeId];
  if (!type) return { id: typeId, missing: true };

  const identity = `${type.label || typeId}|${type.encoding || ""}|${type.numberOfBytes || ""}`;
  if (ancestry.has(typeId)) return { recursiveRef: identity };

  const next = new Set(ancestry);
  next.add(typeId);

  const normalized = {
    label: type.label || null,
    encoding: type.encoding || null,
    numberOfBytes: type.numberOfBytes || null,
  };

  if (type.key) normalized.key = normalizeType(layout, type.key, next);
  if (type.value) normalized.value = normalizeType(layout, type.value, next);
  if (type.base) normalized.base = normalizeType(layout, type.base, next);
  if (Array.isArray(type.members)) {
    normalized.members = type.members.map((member) => ({
      label: member.label,
      slot: String(member.slot),
      offset: Number(member.offset),
      type: normalizeType(layout, member.type, next),
    }));
  }

  return normalized;
}

function normalizeLayout(layout) {
  return layout.storage.map((entry) => ({
    label: entry.label,
    slot: String(entry.slot),
    offset: Number(entry.offset),
    type: normalizeType(layout, entry.type),
  }));
}

async function main() {
  const root = path.resolve(__dirname, "../..");
  const deployment = JSON.parse(
    fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8")
  );

  const fqName = "contracts/CTGAccounting.sol:CTGAccounting";
  const Accounting = await ethers.getContractFactory("CTGAccounting");

  await upgrades.validateImplementation(Accounting, { kind: "uups" });

  const artifact = await artifacts.readArtifact("CTGAccounting");
  const buildInfo = await artifacts.getBuildInfo(fqName);
  if (!buildInfo) throw new Error(`Missing build info for ${fqName}; run npm run compile first.`);

  const compiled = buildInfo.output.contracts?.["contracts/CTGAccounting.sol"]?.CTGAccounting;
  const layout = compiled?.storageLayout;
  if (!layout?.storage || !layout?.types) {
    throw new Error("CTGAccounting storageLayout is missing from compiler output.");
  }

  const normalizedLayout = normalizeLayout(layout);
  const source = fs.readFileSync(path.join(root, "contracts/CTGAccounting.sol"), "utf8");
  const deployedBytecode = artifact.deployedBytecode || "0x";

  if (deployedBytecode === "0x") throw new Error("CTGAccounting deployed bytecode is empty.");

  const evidence = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    networkTarget: "polygon",
    chainId: 137,
    transactionSubmission: false,
    signing: false,
    contract: {
      name: "CTGAccounting",
      source: "contracts/CTGAccounting.sol",
      canonicalProxy: deployment.ecosystem.CTGAccounting.proxy,
      registeredLiveImplementation: deployment.ecosystem.CTGAccounting.implementation,
      liveImplementationStatus: deployment.ecosystem.CTGAccounting.implementationStatus,
    },
    candidate: {
      uupsValidationPassed: true,
      compilerVersion: buildInfo.solcLongVersion || buildInfo.solcVersion || null,
      sourceSha256: sha256(source),
      deployedBytecodeKeccak256: ethers.keccak256(deployedBytecode),
      deployedBytecodeBytes: (deployedBytecode.length - 2) / 2,
      storageLayoutSha256: sha256(JSON.stringify(normalizedLayout)),
      storageEntries: normalizedLayout.length,
    },
    remediationInvariants: {
      recorderRolePresentInSource: /RECORDER_ROLE/.test(source),
      recordTransactionRoleGated: /function\s+recordTransaction[\s\S]*?onlyRole\(RECORDER_ROLE\)/m.test(source),
      migrationReinitializerPresent: /migrateRecorderRoleAndOracleAge[\s\S]*?reinitializer\(2\)/m.test(source),
      syntheticOneDollarFallbackAbsent: !/Default \$1|rate\s*=\s*100000000/.test(source),
      maxOracleAgePresent: /maxOracleAge/.test(source),
    },
  };

  const failed = Object.entries(evidence.remediationInvariants).filter(([, value]) => value !== true);
  if (failed.length > 0) {
    throw new Error(
      `Accounting candidate invariant failure: ${failed.map(([name]) => name).join(", ")}`
    );
  }

  const out =
    process.env.ACCOUNTING_LOCAL_FINGERPRINT_OUT ||
    path.join(root, "evidence", "accounting", "ctg-accounting-local-fingerprint.json");

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2) + "\n");

  console.log(`CTGAccounting local candidate fingerprint: ${out}`);
  console.log(`Bytecode keccak256: ${evidence.candidate.deployedBytecodeKeccak256}`);
  console.log(`Storage layout sha256: ${evidence.candidate.storageLayoutSha256}`);
  console.log("UUPS validation passed. No contract was deployed and no transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
