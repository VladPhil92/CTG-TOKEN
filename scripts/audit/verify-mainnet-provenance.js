const fs = require("fs");
const path = require("path");
const { ethers, artifacts } = require("hardhat");
const {
  EXPECTED_CHAIN_ID,
  IMPLEMENTATION_SLOT,
  ECOSYSTEM_CONTRACTS,
  implementationAddressFromStorage,
  hashRuntimeCode,
  validateRegistryShape,
} = require("./provenance-lib");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function requiredLocalMatches() {
  const raw =
    argValue("--require-local-match") || process.env.CTG_PROVENANCE_REQUIRE_LOCAL_MATCH || "";
  return new Set(
    raw
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  );
}

async function readLocalRuntime(name) {
  try {
    const artifact = await artifacts.readArtifact(name);
    if (!artifact.deployedBytecode || artifact.deployedBytecode === "0x") {
      return null;
    }
    return {
      hash: hashRuntimeCode(artifact.deployedBytecode),
      sizeBytes: (artifact.deployedBytecode.length - 2) / 2,
    };
  } catch (_error) {
    return null;
  }
}

async function inspectContract(name, registryEntry, requireLocalMatch) {
  const proxy = ethers.getAddress(registryEntry.proxy);
  const expectedImplementation = ethers.getAddress(registryEntry.implementation);
  const proxyCode = await ethers.provider.getCode(proxy);
  const implementationSlotValue = await ethers.provider.getStorage(proxy, IMPLEMENTATION_SLOT);
  const slotImplementation = implementationAddressFromStorage(implementationSlotValue);
  const implementationCode = await ethers.provider.getCode(slotImplementation);
  const localRuntime = await readLocalRuntime(name);
  const liveRuntimeHash = hashRuntimeCode(implementationCode);
  const localRuntimeMatches = Boolean(
    localRuntime && liveRuntimeHash && localRuntime.hash === liveRuntimeHash
  );

  const checks = [
    {
      ok: proxyCode !== "0x",
      message: `${name}: proxy has deployed bytecode`,
    },
    {
      ok: slotImplementation.toLowerCase() === expectedImplementation.toLowerCase(),
      message: `${name}: EIP-1967 implementation matches canonical registry`,
    },
    {
      ok: implementationCode !== "0x",
      message: `${name}: implementation has deployed bytecode`,
    },
  ];

  if (requireLocalMatch) {
    checks.push({
      ok: localRuntimeMatches,
      message: `${name}: live implementation runtime matches the current local artifact`,
    });
  }

  return {
    name,
    proxy,
    proxyCodeHash: hashRuntimeCode(proxyCode),
    expectedImplementation,
    slotImplementation,
    implementationCodeHash: liveRuntimeHash,
    implementationCodeSizeBytes:
      implementationCode === "0x" ? 0 : (implementationCode.length - 2) / 2,
    localRuntimeHash: localRuntime ? localRuntime.hash : null,
    localRuntimeSizeBytes: localRuntime ? localRuntime.sizeBytes : null,
    localRuntimeMatches,
    registryStatus: registryEntry.implementationStatus || null,
    checks,
  };
}

async function main() {
  const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const registryErrors = validateRegistryShape(registry);
  if (registryErrors.length > 0) {
    throw new Error(`Canonical registry is invalid:\n- ${registryErrors.join("\n- ")}`);
  }

  const network = await ethers.provider.getNetwork();
  if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(
      `Refusing provenance verification on chainId ${network.chainId}; expected Polygon ${EXPECTED_CHAIN_ID}.`
    );
  }

  const required = requiredLocalMatches();
  for (const name of required) {
    if (!ECOSYSTEM_CONTRACTS.includes(name)) {
      throw new Error(`Unknown contract in --require-local-match: ${name}`);
    }
  }

  const contracts = [];
  for (const name of ECOSYSTEM_CONTRACTS) {
    contracts.push(
      await inspectContract(name, registry.ecosystem[name], required.has(name))
    );
  }

  const checks = contracts.flatMap((contract) => contract.checks);
  const failures = checks.filter((check) => !check.ok);
  const report = {
    generatedAt: new Date().toISOString(),
    mode: "read-only",
    chainId: Number(network.chainId),
    implementationSlot: IMPLEMENTATION_SLOT,
    requiredLocalMatches: Array.from(required),
    contracts,
    passed: failures.length === 0,
  };

  const reportPath = argValue("--out") || process.env.CTG_PROVENANCE_REPORT_PATH;
  if (reportPath) {
    fs.writeFileSync(path.resolve(process.cwd(), reportPath), `${JSON.stringify(report, null, 2)}\n`);
  }

  for (const contract of contracts) {
    console.log(`\n${contract.name}`);
    console.log(`  proxy: ${contract.proxy}`);
    console.log(`  implementation: ${contract.slotImplementation}`);
    console.log(`  live runtime hash: ${contract.implementationCodeHash}`);
    console.log(`  local runtime hash: ${contract.localRuntimeHash || "unavailable"}`);
    console.log(`  local runtime match: ${contract.localRuntimeMatches}`);
    for (const check of contract.checks) {
      console.log(`  ${check.ok ? "PASS" : "FAIL"}: ${check.message}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`${failures.length} provenance verification check(s) failed.`);
  }

  console.log("\nMainnet ecosystem provenance gate passed. No transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
