// Test deployment only: a throwaway CTG, a mock USDC and an open CTGSale.
// Refuses Polygon mainnet. Never point the production page at these addresses.
const { ethers, upgrades, network } = require("hardhat");

const TEST_CHAINS = [80002, 1337, 31337];

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  if (!TEST_CHAINS.includes(Number(chainId))) {
    throw new Error(`Refusing to deploy a test sale on chainId ${chainId} (${network.name}).`);
  }
  const [deployer] = await ethers.getSigners();
  const buyer = process.env.TEST_BUYER || deployer.address;

  const Token = await ethers.getContractFactory("CTGOneV3");
  const token = await upgrades.deployProxy(Token, [deployer.address], { initializer: "initialize", kind: "uups" });
  await token.waitForDeployment();
  const usdc = await (await ethers.getContractFactory("MockUSDC")).deploy();
  await usdc.waitForDeployment();

  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const sale = await (await ethers.getContractFactory("CTGSale")).deploy(
    token.target, usdc.target, deployer.address, deployer.address, deployer.address, 5000,
    {
      price: 30_000n,
      minPurchase: ethers.parseUnits("10", 6),
      walletCap: ethers.parseUnits("500", 6),
      saleCap: ethers.parseUnits("10000", 6),
      startTime: now - 60,
      endTime: now + 30 * 24 * 3600,
    }
  );
  await sale.waitForDeployment();
  await (await sale.grantRole(await sale.OPERATOR_ROLE(), deployer.address)).wait();
  await (await sale.setBuyers([buyer], true)).wait();
  await (await token.transfer(sale.target, ethers.parseEther("350000"))).wait();
  await (await usdc.mint(buyer, ethers.parseUnits("1000", 6))).wait();
  await (await sale.unpause()).wait();
  // Give the buyer test gas so only the deployer address needs the faucet.
  if (buyer !== deployer.address && (await ethers.provider.getBalance(buyer)) < ethers.parseEther("0.05")) {
    await (await deployer.sendTransaction({ to: buyer, value: ethers.parseEther("0.1") })).wait();
  }

  console.log(JSON.stringify({ saleAddress: sale.target, ctgAddress: token.target, usdcAddress: usdc.target, buyer }));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
