const fs = require("fs");
const path = require("path");
const {
  SUPPORTED_TARGETS,
  validateEvidenceAgainstRegistry,
} = require("../audit/source-baseline-lib");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function readJson(relativePath) {
  const absolutePath = path.resolve(process.cwd(), relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Required evidence file is missing: ${relativePath}`);
  }
  return JSON.parse(fs.readFileSync(absolutePath, "utf8"));
}

function main() {
  const contractName = argValue("--contract") || process.env.CTG_UPGRADE_TARGET;
  if (!SUPPORTED_TARGETS.includes(contractName)) {
    throw new Error(
      `--contract must be one of: ${SUPPORTED_TARGETS.join(", ")}`
    );
  }

  const registry = readJson("deployments/polygon-mainnet.json");
  const readiness = readJson("deployments/mainnet-upgrade-readiness.json");
  const target = readiness.targets && readiness.targets[contractName];
  const registryEntry = registry.ecosystem && registry.ecosystem[contractName];

  if (!target || !registryEntry) {
    throw new Error(`${contractName}: readiness or canonical registry entry is missing.`);
  }

  const evidence = readJson(target.evidencePath);
  const errors = validateEvidenceAgainstRegistry(evidence, contractName, registryEntry);
  if (errors.length > 0) {
    throw new Error(`${contractName}: source provenance gate failed:\n- ${errors.join("\n- ")}`);
  }

  console.log(`${contractName}: verified-source baseline matches the canonical Polygon deployment.`);
  console.log(`source fingerprint: ${evidence.sourceFingerprint}`);
  console.log(`ABI fingerprint: ${evidence.abiFingerprint}`);
  console.log("Upgrade source-provenance precondition passed. No transaction was submitted.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
