import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import hre from "hardhat";

const require = createRequire(import.meta.url);
const {
  EXPECTED_CHAIN_ID,
  IMPLEMENTATION_SLOT,
  ECOSYSTEM_CONTRACTS,
  implementationAddressFromStorage,
  hashRuntimeCode,
  validateRegistryShape,
} = require("../../../scripts/audit/provenance-lib.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../../..");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function requiredLocalMatches() {
  const raw = argValue("--require-local-match") || process.env.CTG_PROVENANCE_REQUIRE_LOCAL_MATCH || "";
  return new Set(raw.split(",").map((value) => value.trim()).filter(Boolean));
}

async function main() {
  if (process.env.CTG_MAINNET_SIGNING_ENABLED === "true") {
    throw new Error("Hardhat 3 provenance refuses CTG_MAINNET_SIGNING_ENABLED=true");
  }

  const connection = await hre.network.create("polygonReadOnly");
  const { ethers } = connection;
  const network = await ethers.provider.getNetwork();
  if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Refusing provenance verification on chainId ${network.chainId}; expected ${EXPECTED_CHAIN_ID}.`);
  }

  const registryPath = path.join(repositoryRoot, "deployments", "polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const registryErrors = validateRegistryShape(registry);
  if (registryErrors.length > 0) {
    throw new Error(`Canonical registry is invalid:\n- ${registryErrors.join("\n- ")}`);
  }

  const required = requiredLocalMatches();
  for (const name of required) {
    if (!ECOSYSTEM_CONTRACTS.includes(name)) throw new Error(`Unknown local-match target ${name}`);
  }

  const contracts = [];
  for (const name of ECOSYSTEM_CONTRACTS) {
    const entry = registry.ecosystem[name];
    const proxy = ethers.getAddress(entry.proxy);
    const expectedImplementation = ethers.getAddress(entry.implementation);
    const proxyCode = await ethers.provider.getCode(proxy);
    const slotValue = await ethers.provider.getStorage(proxy, IMPLEMENTATION_SLOT);
    const slotImplementation = implementationAddressFromStorage(slotValue);
    const implementationCode = await ethers.provider.getCode(slotImplementation);

    let localRuntimeHash = null;
    try {
      const artifact = await hre.artifacts.readArtifact(name);
      if (artifact.deployedBytecode && artifact.deployedBytecode !== "0x") {
        localRuntimeHash = hashRuntimeCode(artifact.deployedBytecode);
      }
    } catch (_error) {
      localRuntimeHash = null;
    }

    const liveRuntimeHash = hashRuntimeCode(implementationCode);
    const localRuntimeMatches = Boolean(localRuntimeHash && liveRuntimeHash === localRuntimeHash);
    const checks = [
      { ok: proxyCode !== "0x", message: `${name}: proxy has bytecode` },
      {
        ok: slotImplementation.toLowerCase() === expectedImplementation.toLowerCase(),
        message: `${name}: EIP-1967 implementation matches registry`,
      },
      { ok: implementationCode !== "0x", message: `${name}: implementation has bytecode` },
    ];
    if (required.has(name)) {
      checks.push({ ok: localRuntimeMatches, message: `${name}: live runtime matches Hardhat 3 artifact` });
    }

    contracts.push({
      name,
      proxy,
      expectedImplementation,
      slotImplementation,
      proxyCodeHash: hashRuntimeCode(proxyCode),
      implementationCodeHash: liveRuntimeHash,
      localRuntimeHash,
      localRuntimeMatches,
      checks,
    });
  }

  const failures = contracts.flatMap((contract) => contract.checks).filter((check) => !check.ok);
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    toolchain: "hardhat3",
    mode: "read-only",
    chainId: Number(network.chainId),
    implementationSlot: IMPLEMENTATION_SLOT,
    requiredLocalMatches: [...required],
    contracts,
    passed: failures.length === 0,
  };

  const out = argValue("--out") || process.env.CTG_PROVENANCE_REPORT_PATH;
  if (out) fs.writeFileSync(path.resolve(process.cwd(), out), `${JSON.stringify(report, null, 2)}\n`);

  for (const contract of contracts) {
    console.log(`${contract.name}: ${contract.checks.every((check) => check.ok) ? "PASS" : "FAIL"}`);
    console.log(`  proxy ${contract.proxy}`);
    console.log(`  implementation ${contract.slotImplementation}`);
    console.log(`  local runtime match ${contract.localRuntimeMatches}`);
  }

  if (failures.length > 0) throw new Error(`${failures.length} Hardhat 3 provenance check(s) failed.`);
  console.log("Hardhat 3 mainnet provenance passed. No transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
