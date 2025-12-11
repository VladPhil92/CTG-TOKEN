const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

// Color codes for console output
const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m"
};

async function main() {
  console.log(colors.cyan + "\n🚀 Starting CTG Tourism Ecosystem Deployment..." + colors.reset);
  console.log("=" .repeat(80));
  
  // Get network info
  const network = await hre.ethers.provider.getNetwork();
  console.log(colors.blue + `\n📡 Network: ${network.name} (Chain ID: ${network.chainId})` + colors.reset);
  
  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  const deployerBalance = await hre.ethers.provider.getBalance(deployer.address);
  
  console.log(colors.yellow + `\n👤 Deployer Address: ${deployer.address}` + colors.reset);
  console.log(`💰 Deployer Balance: ${hre.ethers.formatEther(deployerBalance)} MATIC`);
  
  // Deployment configuration
  const deploymentConfig = {
    network: network.name,
    chainId: network.chainId,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {}
  };
  
  console.log(colors.cyan + "\n📦 Deploying Contracts..." + colors.reset);
  console.log("-".repeat(80));
  
  try {
    // ============ 1. Deploy CTGOneV3 Token ============
    console.log(colors.green + "\n[1/6] Deploying CTGOneV3 Token..." + colors.reset);
    
    const CTGOneV3 = await hre.ethers.getContractFactory("CTGOneV3");
    const ctgToken = await hre.upgrades.deployProxy(
      CTGOneV3,
      [deployer.address],
      { 
        initializer: "initialize",
        kind: 'uups'
      }
    );
    await ctgToken.waitForDeployment();
    const ctgTokenAddress = await ctgToken.getAddress();
    
    console.log(`✅ CTGOneV3 deployed at: ${ctgTokenAddress}`);
    deploymentConfig.contracts.CTGOneV3 = ctgTokenAddress;
    
    // ============ 2. Deploy CTGRewards ============
    console.log(colors.green + "\n[2/6] Deploying CTGRewards (Loyalty System)..." + colors.reset);
    
    const CTGRewards = await hre.ethers.getContractFactory("CTGRewards");
    const ctgRewards = await hre.upgrades.deployProxy(
      CTGRewards,
      [ctgTokenAddress, deployer.address],
      {
        initializer: "initialize",
        kind: 'uups'
      }
    );
    await ctgRewards.waitForDeployment();
    const ctgRewardsAddress = await ctgRewards.getAddress();
    
    console.log(`✅ CTGRewards deployed at: ${ctgRewardsAddress}`);
    deploymentConfig.contracts.CTGRewards = ctgRewardsAddress;
    
    // ============ 3. Deploy CTGBooking ============
    console.log(colors.green + "\n[3/6] Deploying CTGBooking (Escrow System)..." + colors.reset);
    
    const CTGBooking = await hre.ethers.getContractFactory("CTGBooking");
    const ctgBooking = await hre.upgrades.deployProxy(
      CTGBooking,
      [ctgTokenAddress, ctgRewardsAddress, deployer.address],
      {
        initializer: "initialize",
        kind: 'uups'
      }
    );
    await ctgBooking.waitForDeployment();
    const ctgBookingAddress = await ctgBooking.getAddress();
    
    console.log(`✅ CTGBooking deployed at: ${ctgBookingAddress}`);
    deploymentConfig.contracts.CTGBooking = ctgBookingAddress;
    
    // ============ 4. Deploy CTGStaking ============
    console.log(colors.green + "\n[4/6] Deploying CTGStaking (Staking System)..." + colors.reset);
    
    const CTGStaking = await hre.ethers.getContractFactory("CTGStaking");
    const ctgStaking = await hre.upgrades.deployProxy(
      CTGStaking,
      [ctgTokenAddress, ctgRewardsAddress, deployer.address],
      {
        initializer: "initialize",
        kind: 'uups'
      }
    );
    await ctgStaking.waitForDeployment();
    const ctgStakingAddress = await ctgStaking.getAddress();
    
    console.log(`✅ CTGStaking deployed at: ${ctgStakingAddress}`);
    deploymentConfig.contracts.CTGStaking = ctgStakingAddress;
    
    // ============ 5. Deploy CTGAccounting ============
    console.log(colors.green + "\n[5/6] Deploying CTGAccounting (Accounting System)..." + colors.reset);
    
    const CTGAccounting = await hre.ethers.getContractFactory("CTGAccounting");
    const ctgAccounting = await hre.upgrades.deployProxy(
      CTGAccounting,
      [ctgTokenAddress, deployer.address, deployer.address],
      {
        initializer: "initialize",
        kind: 'uups'
      }
    );
    await ctgAccounting.waitForDeployment();
    const ctgAccountingAddress = await ctgAccounting.getAddress();
    
    console.log(`✅ CTGAccounting deployed at: ${ctgAccountingAddress}`);
    deploymentConfig.contracts.CTGAccounting = ctgAccountingAddress;
    
    // ============ 6. Configure Integrations ============
    console.log(colors.cyan + "\n[6/6] Configuring Contract Integrations..." + colors.reset);
    
    // Set accounting contract in token
    console.log("  🔗 Linking accounting to token...");
    const setAccountingTx = await ctgToken.setAccountingContract(ctgAccountingAddress);
    await setAccountingTx.wait();
    console.log("  ✅ Accounting linked to token");
    
    // Grant PARTNER_ROLE to booking contract in rewards
    console.log("  🔗 Granting partner role to booking...");
    const PARTNER_ROLE = await ctgRewards.PARTNER_ROLE();
    const grantPartnerTx = await ctgRewards.grantRole(PARTNER_ROLE, ctgBookingAddress);
    await grantPartnerTx.wait();
    console.log("  ✅ Partner role granted to booking");
    
    // Setup initial staking pools
    console.log("  🏊 Creating initial staking pools...");
    
    // Flexible pool
    const flexiblePoolTx = await ctgStaking.createPool(
      "Flexible Staking",
      0, // FLEXIBLE
      hre.ethers.parseEther("1000000"), // 1M CTG capacity
      500, // 5% APY
      hre.ethers.parseEther("100"), // Min 100 CTG
      hre.ethers.parseEther("100000"), // Max 100k CTG
      0, // No lock
      0, // GLOBAL destination
      0, // REGULAR season
      0 // No end time
    );
    await flexiblePoolTx.wait();
    console.log("  ✅ Flexible pool created");
    
    // 30-day locked pool
    const locked30Tx = await ctgStaking.createPool(
      "30-Day Locked",
      1, // LOCKED_30
      hre.ethers.parseEther("500000"), // 500k CTG capacity
      800, // 8% APY
      hre.ethers.parseEther("500"), // Min 500 CTG
      hre.ethers.parseEther("50000"), // Max 50k CTG
      30 * 24 * 60 * 60, // 30 days lock
      0, // GLOBAL
      0, // REGULAR
      0
    );
    await locked30Tx.wait();
    console.log("  ✅ 30-day locked pool created");
    
    // Setup initial rewards catalog
    console.log("  🎁 Setting up rewards catalog...");
    
    const rewards = [
      {
        name: "Bronze Travel Voucher",
        description: "5% discount on next booking",
        pointsCost: 500,
        tokenValue: hre.ethers.parseEther("50"),
        discountPercentage: 500,
        quantity: 1000,
        minimumTier: 0 // BRONZE
      },
      {
        name: "Silver Experience Package",
        description: "10% discount + priority support",
        pointsCost: 2000,
        tokenValue: hre.ethers.parseEther("200"),
        discountPercentage: 1000,
        quantity: 500,
        minimumTier: 1 // SILVER
      },
      {
        name: "Gold VIP Upgrade",
        description: "Free upgrade + 15% discount",
        pointsCost: 5000,
        tokenValue: hre.ethers.parseEther("500"),
        discountPercentage: 1500,
        quantity: 200,
        minimumTier: 2 // GOLD
      }
    ];
    
    for (const reward of rewards) {
      const addRewardTx = await ctgRewards.addReward(
        reward.name,
        reward.description,
        reward.pointsCost,
        reward.tokenValue,
        reward.discountPercentage,
        reward.quantity,
        reward.minimumTier
      );
      await addRewardTx.wait();
    }
    console.log("  ✅ Rewards catalog initialized");
    
    // Register initial service providers
    console.log("  🏨 Registering initial service providers...");
    
    const providers = [
      { address: "0x1234567890123456789012345678901234567890", name: "Global Hotels Network", type: "Hotel Chain", commission: 200 },
      { address: "0x2345678901234567890123456789012345678901", name: "Sky Airlines", type: "Airline", commission: 250 },
      { address: "0x3456789012345678901234567890123456789012", name: "Adventure Tours", type: "Tour Operator", commission: 300 }
    ];
    
    // Note: In production, these would be real addresses
    console.log("  ⚠️  Service provider registration skipped (demo addresses)");
    
    // ============ Save Deployment Info ============
    console.log(colors.cyan + "\n💾 Saving Deployment Information..." + colors.reset);
    
    const deploymentPath = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentPath)) {
      fs.mkdirSync(deploymentPath, { recursive: true });
    }
    
    const filename = `deployment-${network.name}-${Date.now()}.json`;
    const filepath = path.join(deploymentPath, filename);
    
    fs.writeFileSync(filepath, JSON.stringify(deploymentConfig, null, 2));
    console.log(`✅ Deployment info saved to: ${filename}`);
    
    // ============ Deployment Summary ============
    console.log(colors.green + "\n" + "=".repeat(80) + colors.reset);
    console.log(colors.green + "🎉 DEPLOYMENT SUCCESSFUL!" + colors.reset);
    console.log("=".repeat(80));
    
    console.log(colors.cyan + "\n📋 Contract Addresses:" + colors.reset);
    console.log(`  CTGOneV3 Token:    ${ctgTokenAddress}`);
    console.log(`  CTGRewards:        ${ctgRewardsAddress}`);
    console.log(`  CTGBooking:        ${ctgBookingAddress}`);
    console.log(`  CTGStaking:        ${ctgStakingAddress}`);
    console.log(`  CTGAccounting:     ${ctgAccountingAddress}`);
    
    console.log(colors.yellow + "\n📊 Token Information:" + colors.reset);
    const totalSupply = await ctgToken.totalSupply();
    const symbol = await ctgToken.symbol();
    const name = await ctgToken.name();
    console.log(`  Name: ${name}`);
    console.log(`  Symbol: ${symbol}`);
    console.log(`  Total Supply: ${hre.ethers.formatEther(totalSupply)} CTG`);
    
    console.log(colors.blue + "\n🔧 Next Steps:" + colors.reset);
    console.log("  1. Verify contracts on PolygonScan");
    console.log("  2. Transfer tokens to liquidity pools");
    console.log("  3. Configure oracle price feeds");
    console.log("  4. Add real service providers");
    console.log("  5. Initialize marketing campaigns");
    
    console.log(colors.green + "\n✨ CTG Tourism Ecosystem is ready for production!" + colors.reset);
    console.log("=".repeat(80) + "\n");
    
    // ============ Gas Usage Report ============
    const deploymentReceipt = await setAccountingTx.wait();
    const gasUsed = deploymentReceipt.gasUsed;
    const gasPrice = deploymentReceipt.gasPrice;
    const deploymentCost = gasUsed * gasPrice;
    
    console.log(colors.yellow + "⛽ Gas Usage Summary:" + colors.reset);
    console.log(`  Total Gas Used: ${gasUsed.toString()}`);
    console.log(`  Gas Price: ${hre.ethers.formatUnits(gasPrice, "gwei")} gwei`);
    console.log(`  Total Cost: ${hre.ethers.formatEther(deploymentCost)} MATIC`);
    
  } catch (error) {
    console.error(colors.red + "\n❌ Deployment failed:" + colors.reset);
    console.error(error);
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });