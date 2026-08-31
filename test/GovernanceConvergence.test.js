const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");
const {
  EXPECTED_TIMELOCK_DELAY,
  buildMainnetConvergencePlan,
  assertSafeCandidate,
  validateRegistry,
} = require("../scripts/governance/convergence-plan");

describe("Governance Production Convergence", function () {
  const registry = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../deployments/polygon-mainnet.json"), "utf8")
  );
  const safe = "0x1111111111111111111111111111111111111111";

  it("builds deterministic Safe and privileged-role operation IDs", function () {
    const first = buildMainnetConvergencePlan(registry, safe);
    const second = buildMainnetConvergencePlan(registry, safe);

    expect(first.phase1SafeToTimelock.operationId).to.equal(second.phase1SafeToTimelock.operationId);
    expect(first.phase2PrivilegedRolesToTimelock.operationId).to.equal(
      second.phase2PrivilegedRolesToTimelock.operationId
    );
    expect(first.phase1SafeToTimelock.delaySeconds).to.equal(EXPECTED_TIMELOCK_DELAY);
    expect(first.phase2PrivilegedRolesToTimelock.delaySeconds).to.equal(EXPECTED_TIMELOCK_DELAY);
  });

  it("grants Safe roles before revoking the deployer and revokes executor last", function () {
    const plan = buildMainnetConvergencePlan(registry, safe);
    const actions = plan.phase1SafeToTimelock.actions;

    expect(actions).to.have.length(6);
    expect(actions.slice(0, 3).every((action) => action.method === "grantRole")).to.equal(true);
    expect(actions.slice(3).every((action) => action.method === "revokeRole")).to.equal(true);
    expect(actions[5].roleName).to.equal("EXECUTOR_ROLE");
    expect(actions[5].account.toLowerCase()).to.equal(plan.actors.currentDeployer.toLowerCase());
  });

  it("migrates all five upgrader roles plus token fee manager and deployer pauser", function () {
    const plan = buildMainnetConvergencePlan(registry, safe);
    const actions = plan.phase2PrivilegedRolesToTimelock.actions;

    expect(actions).to.have.length(13);
    expect(actions.filter((action) => action.roleName === "UPGRADER_ROLE")).to.have.length(10);
    expect(actions.filter((action) => action.roleName === "FEE_MANAGER_ROLE")).to.have.length(2);
    expect(actions.filter((action) => action.roleName === "PAUSER_ROLE")).to.have.length(1);
  });

  it("produces scheduleBatch and executeBatch calldata without signing data", function () {
    const plan = buildMainnetConvergencePlan(registry, safe);
    const timelockInterface = new ethers.Interface([
      "function scheduleBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt,uint256 delay)",
      "function executeBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt)",
    ]);

    expect(plan.phase1SafeToTimelock.schedule.data.slice(0, 10)).to.equal(
      timelockInterface.getFunction("scheduleBatch").selector
    );
    expect(plan.phase1SafeToTimelock.execute.data.slice(0, 10)).to.equal(
      timelockInterface.getFunction("executeBatch").selector
    );
    expect(plan.safety.transactionSubmission).to.equal(false);
    expect(plan.safety.signing).to.equal(false);
  });

  it("rejects zero, deployer, and timelock as Safe candidates", function () {
    const { deployer, timelock } = validateRegistry(registry);

    expect(() => assertSafeCandidate(ethers.ZeroAddress, deployer, timelock)).to.throw("zero address");
    expect(() => assertSafeCandidate(deployer, deployer, timelock)).to.throw("deployer EOA");
    expect(() => assertSafeCandidate(timelock, deployer, timelock)).to.throw("timelock itself");
  });
});
