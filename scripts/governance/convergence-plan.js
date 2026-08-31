const { ethers } = require("hardhat");

const EXPECTED_CHAIN_ID = 137;
const EXPECTED_TIMELOCK_DELAY = 48 * 60 * 60;
const ZERO_HASH = ethers.ZeroHash;

const ROLE_NAMES = Object.freeze({
  PROPOSER_ROLE: "PROPOSER_ROLE",
  EXECUTOR_ROLE: "EXECUTOR_ROLE",
  CANCELLER_ROLE: "CANCELLER_ROLE",
  UPGRADER_ROLE: "UPGRADER_ROLE",
  FEE_MANAGER_ROLE: "FEE_MANAGER_ROLE",
  PAUSER_ROLE: "PAUSER_ROLE",
});

const timelockInterface = new ethers.Interface([
  "function grantRole(bytes32 role,address account)",
  "function revokeRole(bytes32 role,address account)",
  "function scheduleBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt,uint256 delay)",
  "function executeBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt)",
]);

const accessControlInterface = new ethers.Interface([
  "function grantRole(bytes32 role,address account)",
  "function revokeRole(bytes32 role,address account)",
]);

function roleHash(roleName) {
  return ethers.keccak256(ethers.toUtf8Bytes(roleName));
}

function normalizeAddress(address, label) {
  if (!address || !ethers.isAddress(address)) {
    throw new Error(`${label} is not a valid EVM address: ${address || "<empty>"}`);
  }
  return ethers.getAddress(address);
}

function assertSafeCandidate(safeAddress, deployerAddress, timelockAddress) {
  const safe = normalizeAddress(safeAddress, "Safe address");
  const deployer = normalizeAddress(deployerAddress, "Deployer address");
  const timelock = normalizeAddress(timelockAddress, "Timelock address");

  if (safe === ethers.ZeroAddress) {
    throw new Error("Safe address cannot be the zero address.");
  }
  if (safe.toLowerCase() === deployer.toLowerCase()) {
    throw new Error("Safe address cannot be the deployer EOA.");
  }
  if (safe.toLowerCase() === timelock.toLowerCase()) {
    throw new Error("Safe address cannot be the timelock itself.");
  }

  return safe;
}

function hashBatch(targets, values, payloads, predecessor, salt) {
  const encoded = ethers.AbiCoder.defaultAbiCoder().encode(
    ["address[]", "uint256[]", "bytes[]", "bytes32", "bytes32"],
    [targets, values, payloads, predecessor, salt]
  );
  return ethers.keccak256(encoded);
}

function buildBatch(timelockAddress, actions, saltLabel) {
  const timelock = normalizeAddress(timelockAddress, "Timelock address");
  const targets = actions.map((action) => normalizeAddress(action.target, action.label));
  const values = actions.map(() => 0n);
  const payloads = actions.map((action) => action.data);
  const predecessor = ZERO_HASH;
  const salt = ethers.keccak256(ethers.toUtf8Bytes(saltLabel));
  const operationId = hashBatch(targets, values, payloads, predecessor, salt);

  return {
    timelock,
    delaySeconds: EXPECTED_TIMELOCK_DELAY,
    delayHours: EXPECTED_TIMELOCK_DELAY / 3600,
    predecessor,
    salt,
    operationId,
    actions,
    schedule: {
      to: timelock,
      value: "0",
      data: timelockInterface.encodeFunctionData("scheduleBatch", [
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
      data: timelockInterface.encodeFunctionData("executeBatch", [
        targets,
        values,
        payloads,
        predecessor,
        salt,
      ]),
    },
  };
}

function roleAction(target, method, roleName, account, label) {
  const normalizedAccount = normalizeAddress(account, `${label} account`);
  const normalizedTarget = normalizeAddress(target, `${label} target`);
  const role = roleHash(roleName);
  return {
    label,
    target: normalizedTarget,
    method,
    roleName,
    role,
    account: normalizedAccount,
    data: accessControlInterface.encodeFunctionData(method, [role, normalizedAccount]),
  };
}

function proxyAddresses(registry) {
  const expectedContracts = ["CTGOneV3", "CTGAccounting", "CTGRewards", "CTGStaking", "CTGBooking"];
  return expectedContracts.map((name) => {
    const proxy = registry.ecosystem && registry.ecosystem[name] && registry.ecosystem[name].proxy;
    if (!proxy) {
      throw new Error(`Canonical registry is missing ecosystem.${name}.proxy`);
    }
    return { name, proxy: normalizeAddress(proxy, `${name} proxy`) };
  });
}

function validateRegistry(registry) {
  if (!registry || registry.canonical !== true) {
    throw new Error("deployments/polygon-mainnet.json must be marked canonical=true.");
  }
  if (Number(registry.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Expected Polygon chainId ${EXPECTED_CHAIN_ID}, got ${registry.chainId}.`);
  }
  if (!registry.deployment || !registry.deployment.deployer) {
    throw new Error("Canonical registry is missing deployment.deployer.");
  }
  if (!registry.governance || !registry.governance.timelock || !registry.governance.timelock.address) {
    throw new Error("Canonical registry is missing governance.timelock.address.");
  }

  const deployer = normalizeAddress(registry.deployment.deployer, "Registry deployer");
  const timelock = normalizeAddress(registry.governance.timelock.address, "Registry timelock");
  const proxies = proxyAddresses(registry);
  const unique = new Set(proxies.map(({ proxy }) => proxy.toLowerCase()));
  if (unique.size !== proxies.length) {
    throw new Error("Canonical registry contains duplicate ecosystem proxy addresses.");
  }
  if (deployer.toLowerCase() === timelock.toLowerCase()) {
    throw new Error("Deployer and timelock must be distinct addresses.");
  }

  return { deployer, timelock, proxies };
}

function buildMainnetConvergencePlan(registry, safeAddress) {
  const { deployer, timelock, proxies } = validateRegistry(registry);
  const safe = assertSafeCandidate(safeAddress, deployer, timelock);
  const token = proxies.find(({ name }) => name === "CTGOneV3");

  const timelockRoleActions = [
    roleAction(timelock, "grantRole", ROLE_NAMES.PROPOSER_ROLE, safe, "Grant Safe PROPOSER_ROLE"),
    roleAction(timelock, "grantRole", ROLE_NAMES.EXECUTOR_ROLE, safe, "Grant Safe EXECUTOR_ROLE"),
    roleAction(timelock, "grantRole", ROLE_NAMES.CANCELLER_ROLE, safe, "Grant Safe CANCELLER_ROLE"),
    roleAction(timelock, "revokeRole", ROLE_NAMES.PROPOSER_ROLE, deployer, "Revoke deployer PROPOSER_ROLE"),
    roleAction(timelock, "revokeRole", ROLE_NAMES.CANCELLER_ROLE, deployer, "Revoke deployer CANCELLER_ROLE"),
    // Keep EXECUTOR_ROLE until the last inner call. executeBatch checks the
    // caller at entry, so revoking it last makes the migration easier to audit
    // and avoids needless ambiguity during manual review.
    roleAction(timelock, "revokeRole", ROLE_NAMES.EXECUTOR_ROLE, deployer, "Revoke deployer EXECUTOR_ROLE"),
  ];

  const privilegedRoleActions = [];
  for (const { name, proxy } of proxies) {
    privilegedRoleActions.push(
      roleAction(proxy, "grantRole", ROLE_NAMES.UPGRADER_ROLE, timelock, `${name}: grant Timelock UPGRADER_ROLE`),
      roleAction(proxy, "revokeRole", ROLE_NAMES.UPGRADER_ROLE, deployer, `${name}: revoke deployer UPGRADER_ROLE`)
    );
  }
  privilegedRoleActions.push(
    roleAction(token.proxy, "grantRole", ROLE_NAMES.FEE_MANAGER_ROLE, timelock, "CTGOneV3: grant Timelock FEE_MANAGER_ROLE"),
    roleAction(token.proxy, "revokeRole", ROLE_NAMES.FEE_MANAGER_ROLE, deployer, "CTGOneV3: revoke deployer FEE_MANAGER_ROLE"),
    roleAction(token.proxy, "revokeRole", ROLE_NAMES.PAUSER_ROLE, deployer, "CTGOneV3: revoke deployer PAUSER_ROLE")
  );

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    network: "polygon",
    chainId: EXPECTED_CHAIN_ID,
    canonicalRegistry: "deployments/polygon-mainnet.json",
    safety: {
      transactionSubmission: false,
      signing: false,
      safeContractValidationRequiredBeforePhase1: true,
      recommendedSafePolicy: "2-of-3 or stronger with independent signers",
      timelockDelaySeconds: EXPECTED_TIMELOCK_DELAY,
    },
    actors: {
      currentDeployer: deployer,
      timelock,
      targetSafe: safe,
    },
    phase1SafeToTimelock: buildBatch(
      timelock,
      timelockRoleActions,
      `CTG_GOVERNANCE_CONVERGENCE_V1_SAFE_ROLES:${EXPECTED_CHAIN_ID}:${safe.toLowerCase()}`
    ),
    phase2PrivilegedRolesToTimelock: buildBatch(
      timelock,
      privilegedRoleActions,
      `CTG_GOVERNANCE_CONVERGENCE_V1_PRIVILEGED_ROLES:${EXPECTED_CHAIN_ID}:${safe.toLowerCase()}`
    ),
  };
}

module.exports = {
  EXPECTED_CHAIN_ID,
  EXPECTED_TIMELOCK_DELAY,
  ROLE_NAMES,
  roleHash,
  normalizeAddress,
  assertSafeCandidate,
  hashBatch,
  buildBatch,
  validateRegistry,
  buildMainnetConvergencePlan,
};
