import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { buildMainnetConvergencePlan } from "./governance-model.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "../../..");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
  const safeAddress = argValue("--safe") || process.env.SAFE_ADDRESS;
  if (!safeAddress) {
    throw new Error("SAFE_ADDRESS is required. This planner only emits calldata and never signs or broadcasts.");
  }

  const registry = JSON.parse(
    fs.readFileSync(path.join(repositoryRoot, "deployments", "polygon-mainnet.json"), "utf8")
  );
  const plan = buildMainnetConvergencePlan(registry, safeAddress);
  const outputPath = path.resolve(
    process.cwd(),
    argValue("--out") || process.env.GOVERNANCE_PLAN_PATH || "governance-convergence-plan-hh3.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`);

  console.log(`Hardhat 3 governance convergence plan: ${outputPath}`);
  console.log(`Phase 1 operation: ${plan.phase1SafeToTimelock.operationId}`);
  console.log(`Phase 2 operation: ${plan.phase2PrivilegedRolesToTimelock.operationId}`);
  console.log("No transaction was signed, scheduled, executed, or broadcast.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
