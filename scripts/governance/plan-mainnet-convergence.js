const fs = require("fs");
const path = require("path");
const { buildMainnetConvergencePlan } = require("./convergence-plan");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
  const safeAddress = argValue("--safe") || process.env.SAFE_ADDRESS;
  if (!safeAddress) {
    throw new Error(
      "SAFE_ADDRESS is required. Pass --safe 0x... or set SAFE_ADDRESS. " +
      "This script only generates calldata/evidence; it never signs or submits transactions."
    );
  }

  const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const plan = buildMainnetConvergencePlan(registry, safeAddress);

  const outputPath = path.resolve(
    process.cwd(),
    argValue("--out") || process.env.GOVERNANCE_PLAN_PATH || "governance-convergence-plan.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`);

  console.log("Governance Production Convergence plan generated.");
  console.log(`Safe candidate: ${plan.actors.targetSafe}`);
  console.log(`Timelock: ${plan.actors.timelock}`);
  console.log(`Phase 1 operation: ${plan.phase1SafeToTimelock.operationId}`);
  console.log(`Phase 2 operation: ${plan.phase2PrivilegedRolesToTimelock.operationId}`);
  console.log(`Evidence file: ${outputPath}`);
  console.log("No transaction was signed, scheduled, executed, or broadcast.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
