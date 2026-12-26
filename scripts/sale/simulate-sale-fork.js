// Rehearses a sale against the real CTG and native USDC on a disposable Polygon fork.
// Nothing reaches the real network.
//
//   POLYGON_RPC_URL=... npm run sale:simulate
const { ethers, network } = require("hardhat");
const registry = require("../../deployments/polygon-mainnet.json");
const candidates = require("../../deployments/polygon-market-candidates.json");

const USDC = "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359";

async function impersonate(address) {
  await network.provider.request({ method: "hardhat_impersonateAccount", params: [address] });
  await network.provider.send("hardhat_setBalance", [address, "0x56BC75E2D63100000"]);
  return ethers.getSigner(address);
}

async function main() {
  if (network.name !== "hardhat") throw new Error("Simulation only runs on the in-process hardhat network.");
  if (!process.env.POLYGON_RPC_URL) throw new Error("POLYGON_RPC_URL is required to fork Polygon.");
  await network.provider.request({
    method: "hardhat_reset",
    params: [{ forking: { jsonRpcUrl: process.env.POLYGON_RPC_URL } }],
  });
  await network.provider.send("hardhat_mine", ["0x2"]);

  const [, safe, treasury, liquidity, buyer] = await ethers.getSigners();
  const deployer = await impersonate(registry.deployment.deployer);
  const pair = await impersonate(candidates.candidates[0].pair); // only as a USDC source on the fork
  const token = await ethers.getContractAt("CTGOneV3", registry.token.address);
  const usdc = await ethers.getContractAt("IERC20", USDC);

  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const sale = await (await ethers.getContractFactory("CTGSale")).deploy(
    token.target, USDC, safe.address, treasury.address, liquidity.address, 5000,
    {
      price: 30_000n, // 0.03 USDC, illustrative only
      minPurchase: ethers.parseUnits("10", 6),
      walletCap: ethers.parseUnits("500", 6),
      saleCap: ethers.parseUnits("10000", 6),
      startTime: now,
      endTime: now + 3600,
    }
  );
  await sale.waitForDeployment();
  await (await sale.connect(safe).grantRole(await sale.OPERATOR_ROLE(), safe.address)).wait();
  await (await sale.connect(safe).setBuyers([buyer.address], true)).wait();
  await (await token.connect(deployer).transfer(sale.target, ethers.parseEther("350000"))).wait();
  await (await usdc.connect(pair).transfer(buyer.address, ethers.parseUnits("100", 6))).wait();
  await (await sale.connect(safe).unpause()).wait();

  const amount = ethers.parseEther("3000");
  const cost = await sale.quote(amount);
  await (await usdc.connect(buyer).approve(sale.target, cost)).wait();
  const before = {
    buyer: await token.balanceOf(buyer.address),
    treasury: await usdc.balanceOf(treasury.address),
    liquidity: await usdc.balanceOf(liquidity.address),
  };
  const receipt = await (await sale.connect(buyer).buy(amount, cost)).wait();

  const check = (ok, message) => {
    if (!ok) throw new Error(`FAIL: ${message}`);
    console.log(`PASS: ${message}`);
  };
  check((await token.balanceOf(buyer.address)) - before.buyer === amount, "buyer received the exact CTG");
  check((await usdc.balanceOf(treasury.address)) - before.treasury === cost / 2n, "treasury received half");
  check((await usdc.balanceOf(liquidity.address)) - before.liquidity === cost / 2n, "liquidity received half");
  check((await usdc.balanceOf(sale.target)) === 0n, "sale kept no USDC");
  console.log(`Purchase gas used: ${receipt.gasUsed}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
