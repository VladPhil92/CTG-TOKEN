import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import hre from "hardhat";
import {
  EXPECTED_CHAIN_ID,
  EXPECTED_TIMELOCK_DELAY,
  ROLE_NAMES,
  roleHash,
  validateRegistry,
  assertSafeCandidate,
} from "./governance-model.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../../..");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function requireBoolean(condition, message, findings) {
  findings.push({ ok: Boolean(condition), message });
}

async function readSafe(ethers, safeAddress) {
  const code = await ethers.provider.getCode(safeAddress);
  if (code === "0x") throw new Error(`SAFE_ADDRESS ${safeAddress} has no deployed bytecode on Polygon.`);
  const safe = new ethers.Contract(
    safeAddress,
    ["function getOwners() view returns (address[])", "function getThreshold() view returns (uint256)"],
    ethers.provider
  );
  const owners = await safe.getOwners();
  const threshold = Number(await safe.getThreshold());
  return { owners, threshold, codeSizeBytes: (code.length - 2) / 2 };
}

async function main() {
  if (process.env.CTG_MAINNET_SIGNING_ENABLED === "true") {
    throw new Error("Hardhat 3 governance verification refuses CTG_MAINNET_SIGNING_ENABLED=true");
  }
  if (process.env.PRIVATE_KEY?.trim()) {
    throw new Error("Hardhat 3 governance verification refuses PRIVATE_KEY in its environment");
  }

  const mode = argValue("--mode") || process.env.GOVERNANCE_VERIFY_MODE || "target";
  if (!["current", "safe", "target"].includes(mode)) throw new Error("--mode must be current, safe, or target.");

  const registry = JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "deployments", "polygon-mainnet.json"), "utf8")
  );
  const { deployer, timelock, proxies } = validateRegistry(registry);
  const safeInput = argValue("--safe") || process.env.SAFE_ADDRESS;

  const connection = await hre.network.create("polygonReadOnly");
  const { ethers } = connection;
  const network = await ethers.provider.getNetwork();
  if (Number(network.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Refusing verification on chainId ${network.chainId}; expected Polygon ${EXPECTED_CHAIN_ID}.`);
  }

  const findings = [];
  let safe = null;
  let safeInfo = null;
  if (mode !== "current") {
    if (!safeInput) throw new Error("SAFE_ADDRESS is required for safe/target verification modes.");
    safe = assertSafeCandidate(safeInput, deployer, timelock);
    safeInfo = await readSafe(ethers, safe);
    const minOwners = Number(argValue("--min-owners") || process.env.GOVERNANCE_MIN_SAFE_OWNERS || 3);
    const minThreshold = Number(argValue("--min-threshold") || process.env.GOVERNANCE_MIN_SAFE_THRESHOLD || 2);
    requireBoolean(safeInfo.owners.length >= minOwners, `Safe has at least ${minOwners} owners`, findings);
    requireBoolean(safeInfo.threshold >= minThreshold, `Safe threshold is at least ${minThreshold}`, findings);
    requireBoolean(safeInfo.threshold <= safeInfo.owners.length, "Safe threshold does not exceed owner count", findings);
    requireBoolean(new Set(safeInfo.owners.map((owner) => owner.toLowerCase())).size === safeInfo.owners.length, "Safe owners are unique", findings);
  }

  const timelockContract = new ethers.Contract(
    timelock,
    ["function getMinDelay() view returns (uint256)", "function hasRole(bytes32 role,address account) view returns (bool)"],
    ethers.provider
  );
  requireBoolean(Number(await timelockContract.getMinDelay()) === EXPECTED_TIMELOCK_DELAY, `Timelock delay is exactly ${EXPECTED_TIMELOCK_DELAY} seconds`, findings);

  const proposer = roleHash(ROLE_NAMES.PROPOSER_ROLE);
  const executor = roleHash(ROLE_NAMES.EXECUTOR_ROLE);
  const canceller = roleHash(ROLE_NAMES.CANCELLER_ROLE);
  if (mode === "current") {
    requireBoolean(await timelockContract.hasRole(proposer, deployer), "Current deployer has PROPOSER_ROLE", findings);
    requireBoolean(await timelockContract.hasRole(executor, deployer), "Current deployer has EXECUTOR_ROLE", findings);
    requireBoolean(await timelockContract.hasRole(canceller, deployer), "Current deployer has CANCELLER_ROLE", findings);
  }
  if (mode === "target") {
    requireBoolean(await timelockContract.hasRole(proposer, safe), "Safe has PROPOSER_ROLE", findings);
    requireBoolean(await timelockContract.hasRole(executor, safe), "Safe has EXECUTOR_ROLE", findings);
    requireBoolean(await timelockContract.hasRole(canceller, safe), "Safe has CANCELLER_ROLE", findings);
    requireBoolean(!(await timelockContract.hasRole(proposer, deployer)), "Deployer PROPOSER_ROLE revoked", findings);
    requireBoolean(!(await timelockContract.hasRole(executor, deployer)), "Deployer EXECUTOR_ROLE revoked", findings);
    requireBoolean(!(await timelockContract.hasRole(canceller, deployer)), "Deployer CANCELLER_ROLE revoked", findings);
  }

  const accessControlAbi = ["function hasRole(bytes32 role,address account) view returns (bool)"];
  const defaultAdminRole = ethers.ZeroHash;
  const upgraderRole = roleHash(ROLE_NAMES.UPGRADER_ROLE);
  const feeManagerRole = roleHash(ROLE_NAMES.FEE_MANAGER_ROLE);
  const pauserRole = roleHash(ROLE_NAMES.PAUSER_ROLE);

  for (const { name, proxy } of proxies) {
    const contract = new ethers.Contract(proxy, accessControlAbi, ethers.provider);
    requireBoolean(await contract.hasRole(defaultAdminRole, timelock), `${name}: Timelock retains DEFAULT_ADMIN_ROLE`, findings);
    requireBoolean(!(await contract.hasRole(defaultAdminRole, deployer)), `${name}: deployer has no DEFAULT_ADMIN_ROLE`, findings);
    if (mode === "current") {
      requireBoolean(await contract.hasRole(upgraderRole, deployer), `${name}: current deployer has UPGRADER_ROLE`, findings);
      requireBoolean(!(await contract.hasRole(upgraderRole, timelock)), `${name}: Timelock does not yet have UPGRADER_ROLE`, findings);
    }
    if (mode === "target") {
      requireBoolean(await contract.hasRole(upgraderRole, timelock), `${name}: Timelock has UPGRADER_ROLE`, findings);
      requireBoolean(!(await contract.hasRole(upgraderRole, deployer)), `${name}: deployer UPGRADER_ROLE revoked`, findings);
    }
  }

  const tokenAddress = proxies.find(({ name }) => name === "CTGOneV3").proxy;
  const token = new ethers.Contract(tokenAddress, accessControlAbi, ethers.provider);
  const emergencyController = registry.otherMainnetContracts?.CTGEmergencyController?.address || null;
  if (mode === "current") {
    requireBoolean(await token.hasRole(feeManagerRole, deployer), "Token: current deployer has FEE_MANAGER_ROLE", findings);
    requireBoolean(!(await token.hasRole(feeManagerRole, timelock)), "Token: Timelock does not yet have FEE_MANAGER_ROLE", findings);
  }
  if (mode === "target") {
    requireBoolean(await token.hasRole(feeManagerRole, timelock), "Token: Timelock has FEE_MANAGER_ROLE", findings);
    requireBoolean(!(await token.hasRole(feeManagerRole, deployer)), "Token: deployer FEE_MANAGER_ROLE revoked", findings);
    requireBoolean(!(await token.hasRole(pauserRole, deployer)), "Token: deployer PAUSER_ROLE revoked", findings);
    if (emergencyController) requireBoolean(await token.hasRole(pauserRole, emergencyController), "Token: EmergencyController retains PAUSER_ROLE", findings);
  }

  const failed = findings.filter((finding) => !finding.ok);
  const report = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    toolchain: "hardhat3",
    mode,
    chainId: Number(network.chainId),
    readOnly: true,
    signing: false,
    transactionSubmission: false,
    safe,
    safeInfo,
    deployer,
    timelock,
    findings,
    passed: failed.length === 0,
  };

  const reportPath = argValue("--out") || process.env.GOVERNANCE_REPORT_PATH;
  if (reportPath) fs.writeFileSync(path.resolve(process.cwd(), reportPath), `${JSON.stringify(report, null, 2)}\n`);
  for (const finding of findings) console.log(`${finding.ok ? "PASS" : "FAIL"}: ${finding.message}`);
  if (failed.length > 0) throw new Error(`${failed.length} governance verification check(s) failed.`);
  console.log(`Hardhat 3 governance verification passed in ${mode} mode. No transaction was submitted.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
