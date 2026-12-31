// Writes the Safe Transaction Builder files for Phases 2 and 3. Each phase has a
// "programar" file and, 48 hours later, an "ejecutar" file. Nothing is signed or sent.
//
//   npm run governance:safe-files -- --safe 0x... --fee-bps <current fee> [--out dir]
const fs = require("fs");
const path = require("path");
const { buildMainnetConvergencePlan } = require("./convergence-plan");
const { buildOperationalPlan } = require("./operational-plan");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function safeFile(name, call, chainId) {
  return {
    version: "1.0",
    chainId: String(chainId),
    createdAt: Date.now(),
    meta: { name },
    transactions: [{ to: call.to, value: call.value, data: call.data }],
  };
}

function buildSafeFiles(registry, safe, feeBps) {
  const convergence = buildMainnetConvergencePlan(registry, safe);
  const phases = {
    fase2: convergence.phase2PrivilegedRolesToTimelock,
    fase3: buildOperationalPlan(registry, safe, feeBps).phase3OperationalRolesToSafe,
  };
  const files = {};
  for (const [phase, batch] of Object.entries(phases)) {
    files[`${phase}-programar.json`] = safeFile(`CTG ${phase}: programar`, batch.schedule, 137);
    files[`${phase}-ejecutar.json`] = safeFile(`CTG ${phase}: ejecutar`, batch.execute, 137);
  }
  return files;
}

function main() {
  const safe = argValue("--safe") || process.env.SAFE_ADDRESS;
  if (!safe) throw new Error("SAFE_ADDRESS is required. This script never signs or submits.");
  const registry = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../deployments/polygon-mainnet.json"), "utf8")
  );
  const files = buildSafeFiles(registry, safe, argValue("--fee-bps") || process.env.CURRENT_FEE_BPS);
  const out = path.resolve(process.cwd(), argValue("--out") || "safe-transactions");
  fs.mkdirSync(out, { recursive: true });
  for (const [name, file] of Object.entries(files)) {
    fs.writeFileSync(path.join(out, name), `${JSON.stringify(file, null, 2)}\n`);
    console.log(`Written ${path.join(out, name)}`);
  }
  console.log("Nothing was signed or sent.");
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message || error);
    process.exit(1);
  }
}

module.exports = { buildSafeFiles };
