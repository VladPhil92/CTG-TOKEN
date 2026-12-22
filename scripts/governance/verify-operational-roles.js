// Read-only. Run with: SAFE_ADDRESS=0x... npm run governance:verify-operational
const { ethers } = require("hardhat");
const registry = require("../../deployments/polygon-mainnet.json");
const candidates = require("../../deployments/polygon-market-candidates.json");
const { collectOperationalFindings } = require("./operational-plan");

// A mistyped address or a single-owner wallet must never pass as the production Safe.
async function assertProductionSafe(address) {
  if (!address || !ethers.isAddress(address)) throw new Error("SAFE_ADDRESS is required.");
  if ((await ethers.provider.getCode(address)) === "0x") {
    throw new Error(`SAFE_ADDRESS ${address} has no deployed bytecode on Polygon.`);
  }
  const safe = new ethers.Contract(
    address,
    ["function getOwners() view returns (address[])", "function getThreshold() view returns (uint256)"],
    ethers.provider
  );
  const owners = await safe.getOwners();
  const threshold = Number(await safe.getThreshold());
  if (owners.length < 3 || threshold < 2) {
    throw new Error(`Safe must have at least 3 owners and threshold 2; found ${threshold} of ${owners.length}.`);
  }
}

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  if (Number(chainId) !== 137) throw new Error(`Refusing verification on chainId ${chainId}; expected 137.`);

  await assertProductionSafe(process.env.SAFE_ADDRESS);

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
