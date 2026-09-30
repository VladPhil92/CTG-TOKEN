import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { ethers } from "ethers";
import { fileURLToPath } from "node:url";
import { EXPECTED_CHAIN_ID, buildBatch, normalizeAddress, validateRegistry } from "./governance-model.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../../..");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function readJson(file, label) {
  if (!file || !fs.existsSync(file)) throw new Error(`${label} evidence is required: ${file || "<missing>"}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function assertEvidence(parity, provenance) {
  for (const target of ["CTGOneV3", "CTGOneV3Remediation"]) {
    if (parity?.targets?.[target]?.match !== true) throw new Error(`Storage parity evidence does not certify ${target}`);
  }
  if (provenance?.toolchain !== "hardhat3" || provenance?.mode !== "read-only" || provenance?.passed !== true) {
    throw new Error("Hardhat 3 provenance evidence is missing, unsafe, or failed");
  }
  if (Number(provenance.chainId) !== EXPECTED_CHAIN_ID) throw new Error(`Provenance chainId must be ${EXPECTED_CHAIN_ID}`);
}

function main() {
  const implementationInput = argValue("--implementation") || process.env.CTG_TOKEN_REMEDIATION_IMPLEMENTATION;
  if (!implementationInput) throw new Error("--implementation 0x... is required");

  const parityPath = path.resolve(
    process.cwd(),
    argValue("--parity-report") || process.env.CTG_STORAGE_PARITY_REPORT || "../../artifacts/toolchain-storage-parity.json"
  );
  const provenancePath = path.resolve(
    process.cwd(),
    argValue("--provenance-report") || process.env.CTG_HH3_PROVENANCE_REPORT || "mainnet-provenance-hh3.json"
  );
  const parity = readJson(parityPath, "storage parity");
  const provenance = readJson(provenancePath, "Hardhat 3 provenance");
  assertEvidence(parity, provenance);

  const registry = readJson(path.join(repositoryRoot, "deployments", "polygon-mainnet.json"), "canonical registry");
  const { timelock } = validateRegistry(registry);
  const proxy = normalizeAddress(registry.ecosystem.CTGOneV3.proxy, "CTGOneV3 proxy");
  const currentImplementation = normalizeAddress(registry.ecosystem.CTGOneV3.implementation, "Current CTGOneV3 implementation");
  const proposedImplementation = normalizeAddress(implementationInput, "Proposed CTGOneV3Remediation implementation");
  const historicalV4 = registry.otherMainnetContracts?.CTGOneV4?.address
    ? normalizeAddress(registry.otherMainnetContracts.CTGOneV4.address, "Historical V4")
    : null;

  if (proposedImplementation === ethers.ZeroAddress) throw new Error("Proposed implementation cannot be zero");
  if (proposedImplementation.toLowerCase() === proxy.toLowerCase()) throw new Error("Proposed implementation cannot equal proxy");
  if (proposedImplementation.toLowerCase() === currentImplementation.toLowerCase()) throw new Error("Proposed implementation is already current");
  if (historicalV4 && historicalV4.toLowerCase() === proposedImplementation.toLowerCase()) {
    throw new Error("Historical unreviewed CTGOneV4 cannot be used as remediation candidate");
  }

  const iface = new ethers.Interface(["function upgradeToAndCall(address newImplementation,bytes data)"]);
  const action = {
    label: "CTGOne: upgrade canonical proxy to CTGOneV3Remediation",
    target: proxy,
    method: "upgradeToAndCall",
    implementation: proposedImplementation,
    migrationData: "0x",
    data: iface.encodeFunctionData("upgradeToAndCall", [proposedImplementation, "0x"]),
  };
  const batch = buildBatch(
    timelock,
    [action],
    `CTG_TOKEN_REMEDIATION_V1:${EXPECTED_CHAIN_ID}:${proxy.toLowerCase()}:${proposedImplementation.toLowerCase()}`
  );

  const evidence = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    toolchain: "hardhat3",
    network: "polygon",
    chainId: EXPECTED_CHAIN_ID,
    safety: {
      signing: false,
      transactionSubmission: false,
      parityEvidence: parityPath,
      provenanceEvidence: provenancePath,
    },
    token: { proxy, currentImplementation, proposedImplementation, historicalUnreviewedV4: historicalV4 },
    timelockBatch: batch,
  };

  const out = path.resolve(
    process.cwd(),
    argValue("--out") || process.env.CTG_TOKEN_REMEDIATION_PLAN_PATH || "ctg-token-remediation-hh3-plan.json"
  );
  fs.writeFileSync(out, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`Hardhat 3 remediation plan prepared: ${out}`);
  console.log(`Operation ID: ${batch.operationId}`);
  console.log("No implementation was deployed and no transaction was signed or broadcast.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
