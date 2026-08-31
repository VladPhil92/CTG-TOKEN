const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");
const { buildBatch, normalizeAddress, validateRegistry } = require("./convergence-plan");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
  const implementationInput = argValue("--implementation") || process.env.ACCOUNTING_IMPLEMENTATION;
  const recorderInput = argValue("--recorder") || process.env.RECORDER_ADDRESS;

  if (!implementationInput || !recorderInput) {
    throw new Error(
      "Both --implementation 0x... and --recorder 0x... are required. " +
      "This command only prepares immutable calldata; it never broadcasts a transaction."
    );
  }

  const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const { timelock } = validateRegistry(registry);
  const accountingProxy = normalizeAddress(registry.ecosystem.CTGAccounting.proxy, "CTGAccounting proxy");
  const currentImplementation = normalizeAddress(
    registry.ecosystem.CTGAccounting.implementation,
    "Current CTGAccounting implementation"
  );
  const newImplementation = normalizeAddress(implementationInput, "New CTGAccounting implementation");
  const recorder = normalizeAddress(recorderInput, "RECORDER_ROLE target");

  if (newImplementation === ethers.ZeroAddress) {
    throw new Error("New implementation cannot be the zero address.");
  }
  if (newImplementation.toLowerCase() === accountingProxy.toLowerCase()) {
    throw new Error("New implementation cannot be the proxy address.");
  }
  if (newImplementation.toLowerCase() === currentImplementation.toLowerCase()) {
    throw new Error("New implementation is identical to the currently registered implementation.");
  }
  if (recorder === ethers.ZeroAddress) {
    throw new Error("RECORDER_ROLE target cannot be zero for the production migration plan.");
  }

  const accountingInterface = new ethers.Interface([
    "function migrateRecorderRoleAndOracleAge(address recorder)",
    "function upgradeToAndCall(address newImplementation,bytes data)",
  ]);
  const migrationData = accountingInterface.encodeFunctionData("migrateRecorderRoleAndOracleAge", [recorder]);
  const upgradeData = accountingInterface.encodeFunctionData("upgradeToAndCall", [newImplementation, migrationData]);

  const action = {
    label: "CTGAccounting: upgrade implementation and run reinitializer(2)",
    target: accountingProxy,
    method: "upgradeToAndCall",
    implementation: newImplementation,
    recorder,
    migrationData,
    data: upgradeData,
  };

  const batch = buildBatch(
    timelock,
    [action],
    `CTG_ACCOUNTING_UPGRADE_V1:137:${accountingProxy.toLowerCase()}:${newImplementation.toLowerCase()}:${recorder.toLowerCase()}`
  );

  const evidence = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    network: "polygon",
    chainId: 137,
    safety: {
      transactionSubmission: false,
      signing: false,
      prerequisites: [
        "Governance Production Convergence phase 1 is complete (Safe controls Timelock roles)",
        "Governance Production Convergence phase 2 is complete (Timelock holds CTGAccounting UPGRADER_ROLE)",
        "Storage-layout validation passed against the live proxy",
        "Fork simulation passed with preserved state and migration postconditions",
      ],
    },
    accounting: {
      proxy: accountingProxy,
      currentImplementation,
      proposedImplementation: newImplementation,
      recorder,
    },
    timelockBatch: batch,
    expectedPostconditions: {
      implementation: newImplementation,
      maxOracleAgeSeconds: 3600,
      recorderRoleGrantedTo: recorder,
      recordTransactionRequiresRecorderRole: true,
      autoTrackingHasNoSyntheticOneDollarFallback: true,
    },
  };

  const outputPath = path.resolve(
    process.cwd(),
    argValue("--out") || process.env.ACCOUNTING_UPGRADE_PLAN_PATH || "ctg-accounting-upgrade-plan.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);

  console.log(`CTGAccounting upgrade evidence generated: ${outputPath}`);
  console.log(`Timelock operation: ${batch.operationId}`);
  console.log("No implementation was deployed and no transaction was signed or broadcast.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
