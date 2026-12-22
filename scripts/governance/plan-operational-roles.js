const fs = require("fs");
const path = require("path");
const { buildOperationalPlan } = require("./operational-plan");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
  const safeAddress = argValue("--safe") || process.env.SAFE_ADDRESS;
  const feeBps = argValue("--fee-bps") || process.env.CURRENT_FEE_BPS;
  if (!safeAddress) throw new Error("SAFE_ADDRESS is required. This script never signs or submits.");

  const registry = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../deployments/polygon-mainnet.json"), "utf8")
  );
  const plan = buildOperationalPlan(registry, safeAddress, feeBps);
  const outputPath = path.resolve(process.cwd(), argValue("--out") || "governance-operational-plan.json");
  fs.writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`);

  console.log(`Phase 3 operation: ${plan.phase3OperationalRolesToSafe.operationId}`);
  console.log(`Evidence file: ${outputPath}`);
  console.log("No transaction was signed, scheduled, executed, or broadcast.");
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
