const fs = require("fs");
const path = require("path");
const { ethers, network, upgrades } = require("hardhat");
const { roleHash, ROLE_NAMES, normalizeAddress, validateRegistry } = require("./convergence-plan");

async function snapshotAccounting(accounting) {
  return {
    ctgToken: await accounting.ctgToken(),
    priceOracle: await accounting.priceOracle(),
    nextTransactionId: (await accounting.nextTransactionId()).toString(),
    taxReportingThreshold: (await accounting.taxReportingThreshold()).toString(),
    autoTrackingEnabled: await accounting.autoTrackingEnabled(),
  };
}

function assertEqual(before, after, label) {
  if (String(before).toLowerCase() !== String(after).toLowerCase()) {
    throw new Error(`${label} changed unexpectedly: ${before} -> ${after}`);
  }
}

async function main() {
  if (network.name !== "hardhat") {
    throw new Error("Fork simulation must run on --network hardhat. It must never run directly against Polygon.");
  }

  const rpcUrl = process.env.POLYGON_RPC_URL;
  const recorderInput = process.env.RECORDER_ADDRESS;
  if (!rpcUrl) {
    throw new Error("POLYGON_RPC_URL is required for a local Polygon fork simulation.");
  }
  if (!recorderInput) {
    throw new Error("RECORDER_ADDRESS is required so migration postconditions can be tested.");
  }

  const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const { timelock } = validateRegistry(registry);
  const accountingProxy = normalizeAddress(registry.ecosystem.CTGAccounting.proxy, "CTGAccounting proxy");
  const recorder = normalizeAddress(recorderInput, "Recorder address");

  await network.provider.request({
    method: "hardhat_reset",
    params: [{ forking: { jsonRpcUrl: rpcUrl } }],
  });

  // The Timelock is already DEFAULT_ADMIN_ROLE on the live Accounting proxy.
  // Impersonation reproduces the msg.sender that executeBatch() supplies to
  // the target call without requiring or exposing any production private key.
  await network.provider.request({
    method: "hardhat_impersonateAccount",
    params: [timelock],
  });
  await network.provider.send("hardhat_setBalance", [
    timelock,
    "0x56BC75E2D63100000", // 100 ETH-equivalent native units on the local fork
  ]);
  const timelockSigner = await ethers.getSigner(timelock);

  const oldAccounting = await ethers.getContractAt("CTGAccounting", accountingProxy, timelockSigner);
  const before = await snapshotAccounting(oldAccounting);
  const oldImplementation = await upgrades.erc1967.getImplementationAddress(accountingProxy);

  const defaultAdminRole = ethers.ZeroHash;
  if (!(await oldAccounting.hasRole(defaultAdminRole, timelock))) {
    throw new Error("Fork does not match registry: Timelock lacks CTGAccounting DEFAULT_ADMIN_ROLE.");
  }

  // Reproduce Governance Convergence phase 2 locally. This changes only the
  // disposable fork and makes the later UUPS authorization match the target
  // production governance state.
  const upgraderRole = roleHash(ROLE_NAMES.UPGRADER_ROLE);
  if (!(await oldAccounting.hasRole(upgraderRole, timelock))) {
    await (await oldAccounting.grantRole(upgraderRole, timelock)).wait();
  }

  const Accounting = await ethers.getContractFactory("CTGAccounting");
  await upgrades.validateImplementation(Accounting, { kind: "uups" });
  const newImplementationContract = await Accounting.deploy();
  await newImplementationContract.waitForDeployment();
  const newImplementation = await newImplementationContract.getAddress();

  const migrationData = oldAccounting.interface.encodeFunctionData("migrateRecorderRoleAndOracleAge", [recorder]);
  await (await oldAccounting.upgradeToAndCall(newImplementation, migrationData)).wait();

  const upgradedAccounting = await ethers.getContractAt("CTGAccounting", accountingProxy, timelockSigner);
  const after = await snapshotAccounting(upgradedAccounting);
  const activeImplementation = await upgrades.erc1967.getImplementationAddress(accountingProxy);
  const recorderRole = roleHash("RECORDER_ROLE");
  const maxOracleAge = await upgradedAccounting.maxOracleAge();

  assertEqual(before.ctgToken, after.ctgToken, "ctgToken");
  assertEqual(before.priceOracle, after.priceOracle, "priceOracle");
  assertEqual(before.nextTransactionId, after.nextTransactionId, "nextTransactionId");
  assertEqual(before.taxReportingThreshold, after.taxReportingThreshold, "taxReportingThreshold");
  assertEqual(before.autoTrackingEnabled, after.autoTrackingEnabled, "autoTrackingEnabled");
  assertEqual(newImplementation, activeImplementation, "implementation");

  if (maxOracleAge !== 3600n) {
    throw new Error(`Expected maxOracleAge=3600 after migration, got ${maxOracleAge}.`);
  }
  if (!(await upgradedAccounting.hasRole(recorderRole, recorder))) {
    throw new Error("RECORDER_ROLE was not granted to the configured recorder during migration.");
  }

  const evidence = {
    generatedAt: new Date().toISOString(),
    simulationOnly: true,
    source: "Polygon mainnet fork",
    proxy: accountingProxy,
    oldImplementation,
    simulatedNewImplementation: newImplementation,
    recorder,
    stateBefore: before,
    stateAfter: after,
    postconditions: {
      implementationChanged: oldImplementation.toLowerCase() !== newImplementation.toLowerCase(),
      selectedLegacyStatePreserved: true,
      maxOracleAgeSeconds: Number(maxOracleAge),
      recorderRoleGranted: true,
      newImplementationValidatedAsUUPS: true,
    },
  };

  const outputPath = path.resolve(
    process.cwd(),
    process.env.ACCOUNTING_FORK_REPORT_PATH || "ctg-accounting-fork-simulation.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);

  await network.provider.request({
    method: "hardhat_stopImpersonatingAccount",
    params: [timelock],
  });

  console.log(`Fork simulation passed. Evidence: ${outputPath}`);
  console.log("No Polygon mainnet transaction was signed or broadcast.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
