const { expect } = require("chai");
const registry = require("../deployments/polygon-mainnet.json");
const { buildMainnetConvergencePlan } = require("../scripts/governance/convergence-plan");
const { ACTORS, build } = require("../frontend/governance/phase1");

describe("Phase 1 signing page", function () {
  it("builds exactly the reviewed Phase 1 plan", function () {
    const plan = buildMainnetConvergencePlan(registry, ACTORS.safe).phase1SafeToTimelock;
    const page = build();
    expect(page.operationId).to.equal(plan.operationId);
    expect(page.schedule).to.equal(plan.schedule.data);
    expect(page.execute).to.equal(plan.execute.data);
  });
});
