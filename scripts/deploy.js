const hre = require("hardhat");

async function main() {
  console.log("🚀 Starting CTG One Token deployment...\n");

  // Get the deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deploying contracts with account:", deployer.address);
  
  // Get deployer balance
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "MATIC\n");

  // For PoC, we'll use the deployer as initial owner
  // In production, this should be a multi-sig wallet address
  const initialOwner = deployer.address;
  
  console.log("⚙️  Initial owner (multi-sig in production):", initialOwner);
  console.log("⚙️  This address will receive all 15,980,000,000 CTG tokens\n");

  // Deploy the CTG One token
  console.log("📝 Deploying CTGOne contract...");
  const CTGOne = await hre.ethers.getContractFactory("CTGOne");
  const ctgOne = await CTGOne.deploy(initialOwner);
  
  await ctgOne.waitForDeployment();
  const ctgOneAddress = await ctgOne.getAddress();

  console.log("✅ CTGOne deployed to:", ctgOneAddress);
  console.log("\n" + "=".repeat(60));
  
  // Get token information
  const name = await ctgOne.name();
  const symbol = await ctgOne.symbol();
  const decimals = await ctgOne.decimals();
  const totalSupply = await ctgOne.totalSupply();
  const ownerBalance = await ctgOne.balanceOf(initialOwner);
  
  console.log("\n📊 TOKEN INFORMATION");
  console.log("=".repeat(60));
  console.log("Name:", name);
  console.log("Symbol:", symbol);
  console.log("Decimals:", decimals.toString());
  console.log("Total Supply:", hre.ethers.formatEther(totalSupply), "CTG");
  console.log("Owner Balance:", hre.ethers.formatEther(ownerBalance), "CTG");
  console.log("Contract Owner:", await ctgOne.owner());
  console.log("Paused:", await ctgOne.paused());
  
  console.log("\n" + "=".repeat(60));
  console.log("🎉 Deployment completed successfully!");
  console.log("=".repeat(60) + "\n");
  
  console.log("📋 NEXT STEPS:");
  console.log("1. Save the contract address:", ctgOneAddress);
  console.log("2. Verify contract on PolygonScan:");
  console.log(`   npx hardhat verify --network ${hre.network.name} ${ctgOneAddress} "${initialOwner}"`);
  console.log("3. Add token to MetaMask using the contract address");
  console.log("4. Configure multi-sig wallet and transfer ownership");
  console.log("\n");

  // Save deployment info to file
  const fs = require("fs");
  const deploymentInfo = {
    network: hre.network.name,
    contractAddress: ctgOneAddress,
    deployer: deployer.address,
    initialOwner: initialOwner,
    timestamp: new Date().toISOString(),
    tokenInfo: {
      name,
      symbol,
      decimals: decimals.toString(),
      totalSupply: hre.ethers.formatEther(totalSupply)
    }
  };
  
  fs.writeFileSync(
    `deployment-${hre.network.name}-${Date.now()}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("💾 Deployment info saved to deployment-*.json\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:");
    console.error(error);
    process.exit(1);
  });
