import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { ethers } from "ethers";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../../..");
const EXPECTED_CHAIN_ID = 137;
const EXPECTED_TIMELOCK_DELAY = 48 * 60 * 60;

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function address(value, label) {
  if (!value || !ethers.isAddress(value)) throw new Error(`${label} is not a valid address`);
  return ethers.getAddress(value);
}

function readJson(file, label) {
  if (!file || !fs.existsSync(file)) throw new Error(`${label} evidence is required: ${file || "<missing>"}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function assertEvidence(parity, provenance) {
  const parityTargets = ["CTGOneV3", "CTGOneV3Remediation"];
  for (const target of parityTargets) {
    if (parity?.targets?.[target]?.match !== true) {
      throw new Error(`Storage parity evidence does not certify ${target}`);
    }
  }
  if (provenance?.toolchain !== "hardhat3" || provenance?.mode !== "read-only" || provenance?.passed !== true) {
    throw new Error("Hardhat 3 provenance evidence is missing, unsafe, or failed");
  }
  if (Number(provenance.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Provenance chainId must be ${EXPECTED_CHAIN_ID}`);
  }
}

function buildBatch(timelock, action, saltLabel) {
  const predecessor = ethers.ZeroHash;
  const salt = ethers.keccak256(ethers.toUtf8Bytes(saltLabel));
  const targets = [action.target];
  const values = [0n];
  const payloads = [action.data];
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const operationId = ethers.keccak256(
    coder.encode(
      ["address[]", "uint256[]", "bytes[]", "bytes32", "bytes32"],
      [targets, values, payloads, predecessor, salt]
    )
  );
  const iface = new ethers.Interface([
    "function scheduleBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt,uint256 delay)",
    "function executeBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt)",
  ]);

  return {
    timelock,
    delaySeconds: EXPECTED_TIMELOCK_DELAY,
    predecessor,
    salt,
    operationId,
    actions: [action],
    schedule: {
      to: timelock,
      value: "0",
      data: iface.encodeFunctionData("scheduleBatch", [
        targets,
        values,
        payloads,
        predecessor,
        salt,
        EXPECTED_TIMELOCK_DELAY,
      ]),
    },
    execute: {
      to: timelock,
      value: "0",
      data: iface.encodeFunctionData("executeBatch", [targets, values, payloads, predecessor, salt]),
    },
  };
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

  const registry = readJson(
    path.join(repositoryRoot, "deployments", "polygon-mainnet.json"),
    "canonical registry"
  );
  if (registry.canonical !== true || Number(registry.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error("Canonical registry is invalid");
  }

  const timelock = address(registry.governance?.timelock?.address, "Timelock");
  const proxy = address(registry.ecosystem?.CTGOneV3?.proxy, "CTGOneV3 proxy");
  const currentImplementation = address(
    registry.ecosystem?.CTGOneV3?.implementation,
    "Current CTGOneV3 implementation"
  );
  const proposedImplementation = address(implementationInput, "Proposed remediation implementation");

  if (proposedImplementation === ethers.ZeroAddress) throw new Error("Proposed implementation cannot be zero");
  if (proposedImplementation.toLowerCase() === proxy.toLowerCase()) throw new Error("Proposed implementation cannot equal proxy");
  if (proposedImplementation.toLowerCase() === currentImplementation.toLowerCase()) {
    throw new Error("Proposed implementation is already current");
  }

  const historicalV4 = registry.otherMainnetContracts?.CTGOneV4?.address;
  if (historicalV4 && address(historicalV4, "Historical V4").toLowerCase() === proposedImplementation.toLowerCase()) {
    throw new Error("Historical unreviewed CTGOneV4 cannot be used as remediation candidate");
  }

  const iface = new ethers.Interface([
    "function upgradeToAndCall(address newImplementation,bytes data)",
  ]);
  const action = {
    label: "CTGOneV3 -> CTGOneV3Remediation",
    target: proxy,
    method: "upgradeToAndCall",
    implementation: proposedImplementation,
    migrationData: "0x",
    data: iface.encodeFunctionData("upgradeToAndCall", [proposedImplementation, "0x"]),
  };
  const batch = buildBatch(
    timelock,
    action,
    `CTG_TOKEN_REMEDIATION_HH3_V1:${EXPECTED_CHAIN_ID}:${proxy.toLowerCase()}:${proposedImplementation.toLowerCase()}`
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
    token: { proxy, currentImplementation, proposedImplementation },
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
