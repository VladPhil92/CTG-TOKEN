// Phase 3 of the governance cutover: operational roles, payment recipients and
// auxiliary contracts. Builds calldata only; never signs or submits.
//
// Function names follow the LIVE mainnet interfaces (Sourcify exact_match),
// which differ from contracts/ for Staking and Booking.
const { ethers } = require("hardhat");
const {
  EXPECTED_CHAIN_ID,
  roleHash,
  normalizeAddress,
  assertSafeCandidate,
  buildBatch,
  validateRegistry,
} = require("./convergence-plan");

const MAX_FEE_BPS = 960;

const OPERATIONAL_ROLES = Object.freeze({
  CTGAccounting: ["ACCOUNTANT_ROLE", "AUDITOR_ROLE"], // ORACLE_ROLE moves through setPriceOracle
  CTGRewards: ["REWARDS_MANAGER_ROLE"],
  CTGStaking: ["STAKING_MANAGER_ROLE", "POOL_MANAGER_ROLE"],
  CTGBooking: ["BOOKING_MANAGER_ROLE", "ARBITRATOR_ROLE"],
});

// Not administered by the timelock: the deployer is their admin and acts directly.
const AUXILIARY_ROLES = Object.freeze({
  CTGEmergencyController: ["EMERGENCY_ROLE"],
  CTGBuybackBurn: ["OPERATOR_ROLE"],
});

const setters = new ethers.Interface([
  "function setPriceOracle(address oracle)",
  "function updateFees(uint96 feePercentage,address feeRecipient)",
  "function updateTreasuryWallet(address wallet)",
  "function updatePlatformWallet(address wallet)",
  "function setWhitelist(address account,bool status)",
  "function grantRole(bytes32 role,address account)",
  "function revokeRole(bytes32 role,address account)",
]);

function call(target, method, args, label) {
  return { label, target, method, args: args.map(String), data: setters.encodeFunctionData(method, args) };
}

function roleCall(target, method, roleName, account, label) {
  const role = roleName === "DEFAULT_ADMIN_ROLE" ? ethers.ZeroHash : roleHash(roleName);
  return { ...call(target, method, [role, account], label), roleName, account };
}

function parseFeeBps(value) {
  if (value === undefined || value === null || !/^\d+$/.test(String(value))) {
    throw new Error("Current transfer fee (basis points) is required: read transferFeePercentage() on-chain.");
  }
  const fee = Number(value);
  if (fee > MAX_FEE_BPS) throw new Error(`Transfer fee ${fee} exceeds the contract maximum ${MAX_FEE_BPS}.`);
  return fee;
}

function auxiliaryAddresses(registry) {
  return Object.keys(AUXILIARY_ROLES).map((name) => ({
    name,
    address: normalizeAddress(registry.otherMainnetContracts?.[name]?.address, `${name} address`),
  }));
}

function buildOperationalPlan(registry, safeAddress, currentFeeBps) {
  const { deployer, timelock, proxies } = validateRegistry(registry);
  const safe = assertSafeCandidate(safeAddress, deployer, timelock);
  const feeBps = parseFeeBps(currentFeeBps);
  const proxy = Object.fromEntries(proxies.map(({ name, proxy: address }) => [name, address]));

  const actions = [];
  for (const [name, roles] of Object.entries(OPERATIONAL_ROLES)) {
    for (const roleName of roles) {
      actions.push(
        roleCall(proxy[name], "grantRole", roleName, safe, `${name}: grant Safe ${roleName}`),
        roleCall(proxy[name], "revokeRole", roleName, deployer, `${name}: revoke deployer ${roleName}`)
      );
    }
  }
  actions.push(
    call(proxy.CTGAccounting, "setPriceOracle", [safe], "CTGAccounting: move price oracle to Safe"),
    call(proxy.CTGOneV3, "updateFees", [feeBps, safe], "CTGOneV3: fee recipient to Safe, fee unchanged"),
    call(proxy.CTGStaking, "updateTreasuryWallet", [safe], "CTGStaking: treasury wallet to Safe"),
    call(proxy.CTGBooking, "updatePlatformWallet", [safe], "CTGBooking: platform wallet to Safe"),
    call(proxy.CTGOneV3, "setWhitelist", [safe, true], "CTGOneV3: exempt Safe from limits"),
    call(proxy.CTGOneV3, "setWhitelist", [deployer, false], "CTGOneV3: remove deployer exemption")
  );

  // Direct transactions, in this order: grant, verify on-chain, only then revoke.
  const grants = [];
  const revocations = [];
  for (const { name, address } of auxiliaryAddresses(registry)) {
    for (const roleName of ["DEFAULT_ADMIN_ROLE", ...AUXILIARY_ROLES[name]]) {
      grants.push(roleCall(address, "grantRole", roleName, safe, `${name}: grant Safe ${roleName}`));
    }
    // Admin is revoked last, or the deployer could not revoke the other roles.
    for (const roleName of [...AUXILIARY_ROLES[name], "DEFAULT_ADMIN_ROLE"]) {
      revocations.push(roleCall(address, "revokeRole", roleName, deployer, `${name}: revoke deployer ${roleName}`));
    }
  }

  return {
    schemaVersion: 1,
    network: "polygon",
    chainId: EXPECTED_CHAIN_ID,
    safety: {
      transactionSubmission: false,
      signing: false,
      requiresPhase2Complete: true,
      verifyGrantsBeforeRevocations: true,
    },
    actors: { currentDeployer: deployer, timelock, targetSafe: safe },
    currentFeeBps: feeBps,
    phase3OperationalRolesToSafe: buildBatch(
      timelock,
      actions,
      `CTG_GOVERNANCE_CONVERGENCE_V1_OPERATIONAL:${EXPECTED_CHAIN_ID}:${safe.toLowerCase()}`
    ),
    auxiliaryDirectTransactions: { from: deployer, grants, revocations },
  };
}

// Read-only postcondition check for Phase 3, auxiliary contracts and asset custody.
async function collectOperationalFindings(provider, registry, safeAddress, lpPairAddress) {
  const { deployer, timelock, proxies } = validateRegistry(registry);
  const safe = assertSafeCandidate(safeAddress, deployer, timelock);
  const proxy = Object.fromEntries(proxies.map(({ name, proxy: address }) => [name, address]));
  const findings = [];
  const check = (ok, message) => findings.push({ ok: Boolean(ok), message });
  const at = (address, abi) => new ethers.Contract(address, abi, provider);
  const hasRoleAbi = ["function hasRole(bytes32,address) view returns (bool)"];

  const targets = [
    ...Object.entries(OPERATIONAL_ROLES).map(([name, roles]) => ({ name, address: proxy[name], roles })),
    ...auxiliaryAddresses(registry).map(({ name, address }) => ({
      name,
      address,
      roles: ["DEFAULT_ADMIN_ROLE", ...AUXILIARY_ROLES[name]],
    })),
  ];
  for (const { name, address, roles } of targets) {
    for (const roleName of roles) {
      const role = roleName === "DEFAULT_ADMIN_ROLE" ? ethers.ZeroHash : roleHash(roleName);
      const contract = at(address, hasRoleAbi);
      check(await contract.hasRole(role, safe), `${name}: Safe has ${roleName}`);
      check(!(await contract.hasRole(role, deployer)), `${name}: deployer has no ${roleName}`);
    }
  }

  const accounting = at(proxy.CTGAccounting, hasRoleAbi);
  check(await accounting.hasRole(roleHash("ORACLE_ROLE"), safe), "CTGAccounting: Safe has ORACLE_ROLE");
  check(!(await accounting.hasRole(roleHash("ORACLE_ROLE"), deployer)), "CTGAccounting: deployer has no ORACLE_ROLE");

  for (const [name, getter] of [
    ["CTGAccounting", "priceOracle"],
    ["CTGOneV3", "feeRecipient"],
    ["CTGStaking", "treasuryWallet"],
    ["CTGBooking", "platformWallet"],
  ]) {
    const value = await at(proxy[name], [`function ${getter}() view returns (address)`])[getter]();
    check(value === safe, `${name}: ${getter} is the Safe`);
  }

  const token = at(proxy.CTGOneV3, [
    "function whitelisted(address) view returns (bool)",
    "function balanceOf(address) view returns (uint256)",
  ]);
  check(await token.whitelisted(safe), "CTGOneV3: Safe is whitelisted");
  check(!(await token.whitelisted(deployer)), "CTGOneV3: deployer is not whitelisted");
  check((await token.balanceOf(deployer)) === 0n, "Custody: deployer holds no CTG");
  const pair = at(normalizeAddress(lpPairAddress, "LP pair"), ["function balanceOf(address) view returns (uint256)"]);
  check((await pair.balanceOf(deployer)) === 0n, "Custody: deployer holds no LP tokens");

  return findings;
}

module.exports = {
  MAX_FEE_BPS,
  OPERATIONAL_ROLES,
  AUXILIARY_ROLES,
  buildOperationalPlan,
  collectOperationalFindings,
};
