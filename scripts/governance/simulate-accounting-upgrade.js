const fs = require("fs");
const path = require("path");
const { ethers, network, upgrades } = require("hardhat");
const { expectedRuntimeBytecode } = require("./runtime-bytecode");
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

async function expectRevert(operation, label) {
  try {
    await operation();
  } catch (error) {
    return { rejected: true, reason: error.shortMessage || error.message || String(error) };
  }
  throw new Error(`${label} unexpectedly succeeded.`);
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
  const { deployer, timelock } = validateRegistry(registry);
  const accountingProxy = normalizeAddress(registry.ecosystem.CTGAccounting.proxy, "CTGAccounting proxy");
  const recorder = normalizeAddress(recorderInput, "Recorder address");

  await network.provider.request({
    method: "hardhat_reset",
    params: [{ forking: { jsonRpcUrl: rpcUrl } }],
  });
  // Hardhat has no hardfork history for chain 137, so calls against the fork
  // block itself fail. Mine locally before reading state.
  await network.provider.send("hardhat_mine", ["0x2"]);

  // The Timelock is already DEFAULT_ADMIN_ROLE on the live Accounting proxy.
  // Impersonation reproduces target calls on a disposable fork without exposing
  // or using any production key.
  await network.provider.request({ method: "hardhat_impersonateAccount", params: [timelock] });
  await network.provider.send("hardhat_setBalance", [timelock, "0x56BC75E2D63100000"]);
  const timelockSigner = await ethers.getSigner(timelock);

  const oldAccounting = await ethers.getContractAt("CTGAccounting", accountingProxy, timelockSigner);
  const before = await snapshotAccounting(oldAccounting);
  const oldImplementation = await upgrades.erc1967.getImplementationAddress(accountingProxy);

  const defaultAdminRole = ethers.ZeroHash;
  const upgraderRole = roleHash(ROLE_NAMES.UPGRADER_ROLE);
  if (!(await oldAccounting.hasRole(defaultAdminRole, timelock))) {
    throw new Error("Fork does not match registry: Timelock lacks CTGAccounting DEFAULT_ADMIN_ROLE.");
  }

  // Reproduce Governance Convergence phase 2 completely on the fork: the
  // Timelock receives upgrade authority and the deployer EOA loses it.
  if (!(await oldAccounting.hasRole(upgraderRole, timelock))) {
    await (await oldAccounting.grantRole(upgraderRole, timelock)).wait();
  }
  if (await oldAccounting.hasRole(upgraderRole, deployer)) {
    await (await oldAccounting.revokeRole(upgraderRole, deployer)).wait();
  }
  if (!(await oldAccounting.hasRole(upgraderRole, timelock))) {
    throw new Error("Fork convergence failed: Timelock lacks CTGAccounting UPGRADER_ROLE.");
  }
  if (await oldAccounting.hasRole(upgraderRole, deployer)) {
    throw new Error("Fork convergence failed: deployer still has CTGAccounting UPGRADER_ROLE.");
  }

  const Accounting = await ethers.getContractFactory("CTGAccounting");
  await upgrades.validateImplementation(Accounting, { kind: "uups" });
  const newImplementationContract = await Accounting.deploy();
  await newImplementationContract.waitForDeployment();
  const newImplementation = await newImplementationContract.getAddress();

  const deployedCode = await ethers.provider.getCode(newImplementation);
  const localRuntimeHash = ethers.keccak256(await expectedRuntimeBytecode("CTGAccounting", newImplementation));
  const deployedRuntimeHash = ethers.keccak256(deployedCode);
  if (localRuntimeHash !== deployedRuntimeHash) {
    throw new Error("Fork implementation runtime bytecode does not match the compiled CTGAccounting artifact.");
  }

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
  if (!(await upgradedAccounting.hasRole(defaultAdminRole, timelock))) {
    throw new Error("DEFAULT_ADMIN_ROLE was not preserved on the Timelock.");
  }
  if (!(await upgradedAccounting.hasRole(upgraderRole, timelock))) {
    throw new Error("UPGRADER_ROLE was not preserved on the Timelock after upgrade.");
  }
  if (await upgradedAccounting.hasRole(upgraderRole, deployer)) {
    throw new Error("Deployer unexpectedly regained UPGRADER_ROLE after upgrade.");
  }

  const migrationReplay = await expectRevert(
    () => upgradedAccounting.migrateRecorderRoleAndOracleAge(recorder),
    "reinitializer(2) replay"
  );

  const [outsider] = await ethers.getSigners();
  const unauthorizedRecord = await expectRevert(
    () =>
      upgradedAccounting.connect(outsider).recordTransaction.staticCall(
        outsider.address,
        recorder,
        ethers.parseEther("1"),
        0,
        100000000n,
        0,
        "unauthorized probe"
      ),
    "unauthorized recordTransaction"
  );

  // RECORDER_ROLE must be operational after migration, not merely present.
  await network.provider.request({ method: "hardhat_impersonateAccount", params: [recorder] });
  await network.provider.send("hardhat_setBalance", [recorder, "0x56BC75E2D63100000"]);
  const recorderSigner = await ethers.getSigner(recorder);
  await upgradedAccounting.connect(recorderSigner).recordTransaction.staticCall(
    recorder,
    outsider.address,
    ethers.parseEther("1"),
    0,
    100000000n,
    0,
    "authorized probe"
  );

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
    bytecode: {
      compiledRuntimeHash: localRuntimeHash,
      deployedRuntimeHash,
      exactRuntimeMatch: localRuntimeHash === deployedRuntimeHash,
    },
    governance: {
      timelockHasDefaultAdminRole: true,
      timelockHasUpgraderRole: true,
      deployerUpgraderRoleRevoked: true,
    },
    postconditions: {
      implementationChanged: oldImplementation.toLowerCase() !== newImplementation.toLowerCase(),
      selectedLegacyStatePreserved: true,
      maxOracleAgeSeconds: Number(maxOracleAge),
      recorderRoleGranted: true,
      recorderRoleOperational: true,
      unauthorizedRecordTransactionRejected: unauthorizedRecord.rejected,
      migrationReplayRejected: migrationReplay.rejected,
      newImplementationValidatedAsUUPS: true,
    },
  };

  const outputPath = path.resolve(
    process.cwd(),
    process.env.ACCOUNTING_FORK_REPORT_PATH || "ctg-accounting-fork-simulation.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);

  await network.provider.request({ method: "hardhat_stopImpersonatingAccount", params: [recorder] });
  await network.provider.request({ method: "hardhat_stopImpersonatingAccount", params: [timelock] });

  console.log(`Fork simulation passed. Evidence: ${outputPath}`);
  console.log("No Polygon mainnet transaction was signed or broadcast.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
