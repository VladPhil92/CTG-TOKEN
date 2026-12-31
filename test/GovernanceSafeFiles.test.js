const { expect } = require("chai");
const registry = require("../deployments/polygon-mainnet.json");
const { buildSafeFiles } = require("../scripts/governance/build-safe-files");
const { buildMainnetConvergencePlan } = require("../scripts/governance/convergence-plan");
const { buildOperationalPlan } = require("../scripts/governance/operational-plan");

describe("Safe transaction files for Phases 2 and 3", function () {
  const safe = "0xcb532bF5D295492C512F81Bc538621F2454fA70E";

  it("carry exactly the reviewed plan calldata", function () {
    const files = buildSafeFiles(registry, safe, 0);
    const phase2 = buildMainnetConvergencePlan(registry, safe).phase2PrivilegedRolesToTimelock;
    const phase3 = buildOperationalPlan(registry, safe, 0).phase3OperationalRolesToSafe;
    for (const [name, batch] of [["fase2", phase2], ["fase3", phase3]]) {
      expect(files[`${name}-programar.json`].transactions).to.deep.equal([batch.schedule]);
      expect(files[`${name}-ejecutar.json`].transactions).to.deep.equal([batch.execute]);
    }
  });
});
