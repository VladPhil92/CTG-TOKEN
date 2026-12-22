// Read-only. Run with: SAFE_ADDRESS=0x... npm run governance:verify-operational
const { ethers } = require("hardhat");
const registry = require("../../deployments/polygon-mainnet.json");
const candidates = require("../../deployments/polygon-market-candidates.json");
const { collectOperationalFindings } = require("./operational-plan");

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  if (Number(chainId) !== 137) throw new Error(`Refusing verification on chainId ${chainId}; expected 137.`);

  const findings = await collectOperationalFindings(
    ethers.provider,
    registry,
    process.env.SAFE_ADDRESS,
    candidates.candidates[0].pair
  );
  for (const finding of findings) console.log(`${finding.ok ? "PASS" : "FAIL"}: ${finding.message}`);

  const failed = findings.filter((finding) => !finding.ok).length;
  if (failed > 0) throw new Error(`${failed} operational governance check(s) failed.`);
  console.log("Operational governance verification passed. No transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
