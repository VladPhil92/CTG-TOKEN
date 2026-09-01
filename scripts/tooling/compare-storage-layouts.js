#!/usr/bin/env node

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const rootBuildInfo = path.join(root, "artifacts", "build-info");
const hh3BuildInfo = path.join(root, "toolchains", "hardhat3", "artifacts", "build-info");
const outputPath = path.join(root, "artifacts", "toolchain-storage-parity.json");

const targets = [
  ["contracts/CTGOneV3.sol", "CTGOneV3"],
  ["contracts/CTGOneV3Remediation.sol", "CTGOneV3Remediation"],
];

function fail(message) {
  console.error(`Storage parity failed: ${message}`);
  process.exit(1);
}

function jsonFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const found = [];
  const stack = [directory];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name.endsWith(".json")) found.push(full);
    }
  }
  return found.sort();
}

function findLayout(directory, sourceSuffix, contractName) {
  for (const file of jsonFiles(directory)) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    const contracts = parsed?.output?.contracts;
    if (!contracts || typeof contracts !== "object") continue;

    for (const [sourceName, sourceContracts] of Object.entries(contracts)) {
      const normalizedSource = sourceName.replaceAll("\\", "/");
      if (!normalizedSource.endsWith(sourceSuffix)) continue;
      const candidate = sourceContracts?.[contractName];
      if (candidate?.storageLayout?.storage && candidate?.storageLayout?.types) {
        return {
          file,
          compilerVersion: parsed?.solcVersion || parsed?.solcLongVersion || null,
          sourceName,
          layout: candidate.storageLayout,
        };
      }
    }
  }
  return null;
}

function normalizeType(layout, typeId, ancestry = new Set()) {
  const type = layout.types[typeId];
  if (!type) return { id: typeId, missing: true };

  const identity = `${type.label || typeId}|${type.encoding || ""}|${type.numberOfBytes || ""}`;
  if (ancestry.has(typeId)) {
    return { recursiveRef: identity };
  }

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

function fingerprint(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const report = {
  generatedAt: new Date().toISOString(),
  policy: "Hardhat 2 and Hardhat 3 must emit semantically identical storage layouts for canonical upgrade targets.",
  targets: {},
};

let mismatch = false;
for (const [source, contractName] of targets) {
  const rootResult = findLayout(rootBuildInfo, source, contractName);
  const hh3Result = findLayout(hh3BuildInfo, source, contractName);
  if (!rootResult) fail(`missing Hardhat 2 storageLayout for ${contractName}; compile root first`);
  if (!hh3Result) fail(`missing Hardhat 3 storageLayout for ${contractName}; run hardhat3 build first`);

  const canonical = normalizeLayout(rootResult.layout);
  const modern = normalizeLayout(hh3Result.layout);
  const rootHash = fingerprint(canonical);
  const hh3Hash = fingerprint(modern);
  const match = rootHash === hh3Hash;
  mismatch ||= !match;

  report.targets[contractName] = {
    source,
    match,
    hardhat2: {
      compilerVersion: rootResult.compilerVersion,
      sourceName: rootResult.sourceName,
      fingerprint: rootHash,
      entries: canonical.length,
    },
    hardhat3: {
      compilerVersion: hh3Result.compilerVersion,
      sourceName: hh3Result.sourceName,
      fingerprint: hh3Hash,
      entries: modern.length,
    },
  };
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);

for (const [contractName, result] of Object.entries(report.targets)) {
  console.log(`${contractName}: ${result.match ? "MATCH" : "MISMATCH"}`);
  console.log(`  Hardhat 2: ${result.hardhat2.fingerprint}`);
  console.log(`  Hardhat 3: ${result.hardhat3.fingerprint}`);
}
console.log(`Report: ${path.relative(root, outputPath)}`);

if (mismatch) fail("one or more storage layouts differ between toolchains");
console.log("Cross-toolchain storage parity passed.");
