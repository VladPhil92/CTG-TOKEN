const { expect } = require("chai");
const { ethers } = require("hardhat");
const registry = require("../deployments/polygon-mainnet.json");
const { buildOperationalPlan } = require("../scripts/governance/operational-plan");

describe("Governance Phase 3: operational roles", function () {
  const safe = "0x1111111111111111111111111111111111111111";
  const deployer = ethers.getAddress(registry.deployment.deployer);

  it("is deterministic and contains no signing data", function () {
    const first = buildOperationalPlan(registry, safe, 0);
    const second = buildOperationalPlan(registry, safe, 0);

    expect(first.phase3OperationalRolesToSafe.operationId).to.equal(second.phase3OperationalRolesToSafe.operationId);
    expect(first.phase3OperationalRolesToSafe.delaySeconds).to.equal(48 * 60 * 60);
    expect(first.safety.signing).to.equal(false);
    expect(first.safety.transactionSubmission).to.equal(false);
  });

  it("grants each operational role to the Safe before revoking it from the deployer", function () {
    const { actions } = buildOperationalPlan(registry, safe, 0).phase3OperationalRolesToSafe;
    const revocations = actions.filter((action) => action.method === "revokeRole");

    expect(revocations).to.have.length(7);
    for (const revocation of revocations) {
      const grant = actions.findIndex(
        (action) => action.method === "grantRole" &&
          action.target === revocation.target && action.roleName === revocation.roleName
      );
      expect(grant).to.be.greaterThan(-1).and.lessThan(actions.indexOf(revocation));
      expect(revocation.account).to.equal(deployer);
    }
  });

  it("points every recipient at the Safe and keeps the current fee", function () {
    const { actions } = buildOperationalPlan(registry, safe, 25).phase3OperationalRolesToSafe;
    const byMethod = (method) => actions.find((action) => action.method === method);

    expect(byMethod("updateFees").args).to.deep.equal(["25", safe]);
    for (const method of ["setPriceOracle", "updateTreasuryWallet", "updatePlatformWallet"]) {
      expect(byMethod(method).args).to.deep.equal([safe]);
    }
  });

  it("revokes auxiliary admin rights last", function () {
    const { revocations } = buildOperationalPlan(registry, safe, 0).auxiliaryDirectTransactions;

    expect(revocations.map((action) => action.roleName)).to.deep.equal([
      "EMERGENCY_ROLE", "DEFAULT_ADMIN_ROLE", "OPERATOR_ROLE", "DEFAULT_ADMIN_ROLE",
    ]);
  });

  it("requires a valid current fee and a Safe distinct from the deployer", function () {
    expect(() => buildOperationalPlan(registry, safe)).to.throw("Current transfer fee");
    expect(() => buildOperationalPlan(registry, safe, 961)).to.throw("exceeds");
    expect(() => buildOperationalPlan(registry, deployer, 0)).to.throw("deployer EOA");
  });
});
