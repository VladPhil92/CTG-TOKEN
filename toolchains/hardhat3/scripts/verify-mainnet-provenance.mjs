import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import hre from "hardhat";

const EXPECTED_CHAIN_ID = 137;
const IMPLEMENTATION_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const ECOSYSTEM_CONTRACTS = [
  "CTGOneV3",
  "CTGAccounting",
  "CTGRewards",
  "CTGStaking",
  "CTGBooking",
];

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

function implementationAddressFromStorage(ethers, value) {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error("EIP-1967 implementation storage must be a 32-byte hex value");
  }
  return ethers.getAddress(`0x${value.slice(-40)}`);
}

function hashRuntimeCode(ethers, code) {
  if (typeof code !== "string" || !/^0x[0-9a-fA-F]*$/.test(code)) {
    throw new Error("Runtime bytecode must be a hex string");
  }
  return code === "0x" ? null : ethers.keccak256(code);
}

function validateRegistryShape(ethers, registry) {
  const errors = [];
  if (!registry || typeof registry !== "object") return ["Registry must be an object"];
  if (Number(registry.chainId) !== EXPECTED_CHAIN_ID) errors.push(`Registry chainId must be ${EXPECTED_CHAIN_ID}`);
  if (registry.canonical !== true) errors.push("Registry must be canonical=true");
  if (!registry.ecosystem || typeof registry.ecosystem !== "object") return [...errors, "Registry ecosystem is missing"];

  for (const name of ECOSYSTEM_CONTRACTS) {
    const entry = registry.ecosystem[name];
    if (!entry) {
      errors.push(`${name}: registry entry is missing`);
      continue;
    }
    for (const field of ["proxy", "implementation"]) {
      try {
        ethers.getAddress(entry[field]);
      } catch {
        errors.push(`${name}: ${field} is not a valid address`);
      }
    }
  }
  return errors;
}

async function main() {
  if (process.env.CTG_MAINNET_SIGNING_ENABLED === "true") {
    throw new Error("Hardhat 3 provenance refuses CTG_MAINNET_SIGNING_ENABLED=true");
  }
  if (process.env.PRIVATE_KEY?.trim()) {
    throw new Error("Hardhat 3 provenance refuses PRIVATE_KEY in its environment");
  }

  const connection = await hre.network.create("polygonReadOnly");
  const { ethers } = connection;
  const network = await ethers.provider.getNetwork();
  if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Refusing provenance verification on chainId ${network.chainId}; expected ${EXPECTED_CHAIN_ID}`);
  }

  const registryPath = path.join(repositoryRoot, "deployments", "polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const registryErrors = validateRegistryShape(ethers, registry);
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
    const slotImplementation = implementationAddressFromStorage(ethers, slotValue);
    const implementationCode = await ethers.provider.getCode(slotImplementation);

    let localRuntimeHash = null;
    try {
      const artifact = await hre.artifacts.readArtifact(name);
      if (artifact.deployedBytecode && artifact.deployedBytecode !== "0x") {
        localRuntimeHash = hashRuntimeCode(ethers, artifact.deployedBytecode);
      }
    } catch {
      localRuntimeHash = null;
    }

    const liveRuntimeHash = hashRuntimeCode(ethers, implementationCode);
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
      proxyCodeHash: hashRuntimeCode(ethers, proxyCode),
      implementationCodeHash: liveRuntimeHash,
      localRuntimeHash,
      localRuntimeMatches,
      checks,
    });
  }

  const failures = contracts.flatMap((contract) => contract.checks).filter((check) => !check.ok);
  const report = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    toolchain: "hardhat3",
    runtimeDependency: "hardhat3-only",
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

  if (failures.length > 0) throw new Error(`${failures.length} Hardhat 3 provenance check(s) failed`);
  console.log("Hardhat 3 mainnet provenance passed. No transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
