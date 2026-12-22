// Rehearses the whole cutover (Phases 1-3, auxiliary contracts, custody) on a
// disposable in-process fork of Polygon. Nothing reaches the real network.
//
//   POLYGON_RPC_URL=... [SAFE_ADDRESS=0x...] npm run governance:simulate-cutover
const { ethers, network } = require("hardhat");
const registry = require("../../deployments/polygon-mainnet.json");
const candidates = require("../../deployments/polygon-market-candidates.json");
const { buildMainnetConvergencePlan } = require("./convergence-plan");
const { buildOperationalPlan, collectOperationalFindings } = require("./operational-plan");

const PLACEHOLDER_SAFE = "0x1111111111111111111111111111111111115afe";

async function impersonate(address) {
  await network.provider.request({ method: "hardhat_impersonateAccount", params: [address] });
  await network.provider.send("hardhat_setBalance", [address, "0x56BC75E2D63100000"]);
  return ethers.getSigner(address);
}

async function send(signer, transaction) {
  await (await signer.sendTransaction(transaction)).wait();
}

async function runBatch(signer, batch, label) {
  await send(signer, batch.schedule);
  await network.provider.send("evm_increaseTime", [batch.delaySeconds + 1]);
  await network.provider.send("evm_mine");
  await send(signer, batch.execute);
  console.log(`${label} executed on fork`);
}

async function main() {
  if (network.name !== "hardhat") throw new Error("Simulation only runs on the in-process hardhat network.");
  if (!process.env.POLYGON_RPC_URL) throw new Error("POLYGON_RPC_URL is required to fork Polygon.");
  await network.provider.request({
    method: "hardhat_reset",
    params: [{ forking: { jsonRpcUrl: process.env.POLYGON_RPC_URL } }],
  });
  await network.provider.send("hardhat_mine", ["0x2"]);

  const safeAddress = process.env.SAFE_ADDRESS || PLACEHOLDER_SAFE;
  const tokenAbi = [
    "function transferFeePercentage() view returns (uint96)",
    "function balanceOf(address) view returns (uint256)",
    "function transfer(address,uint256) returns (bool)",
  ];
  const fee = await new ethers.Contract(registry.token.address, tokenAbi, ethers.provider).transferFeePercentage();

  const convergence = buildMainnetConvergencePlan(registry, safeAddress);
  const operational = buildOperationalPlan(registry, safeAddress, fee);
  const deployer = await impersonate(convergence.actors.currentDeployer);
  const safe = await impersonate(convergence.actors.targetSafe);

  await runBatch(deployer, convergence.phase1SafeToTimelock, "Phase 1");
  await runBatch(safe, convergence.phase2PrivilegedRolesToTimelock, "Phase 2");
  await runBatch(safe, operational.phase3OperationalRolesToSafe, "Phase 3");

  const { grants, revocations } = operational.auxiliaryDirectTransactions;
  for (const action of [...grants, ...revocations]) {
    await send(deployer, { to: action.target, data: action.data });
  }
  console.log("Auxiliary contract roles moved on fork");

  const pairAddress = candidates.candidates[0].pair;
  for (const asset of [registry.token.address, pairAddress]) {
    const erc20 = new ethers.Contract(asset, tokenAbi, deployer);
    await (await erc20.transfer(safe.address, await erc20.balanceOf(deployer.address))).wait();
  }
  console.log("CTG treasury and LP tokens moved on fork");

  const findings = await collectOperationalFindings(ethers.provider, registry, safe.address, pairAddress);
  for (const finding of findings) console.log(`${finding.ok ? "PASS" : "FAIL"}: ${finding.message}`);
  const failed = findings.filter((finding) => !finding.ok).length;
  if (failed > 0) throw new Error(`${failed} check(s) failed on the fork.`);
  console.log(`All ${findings.length} checks passed on the fork.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
