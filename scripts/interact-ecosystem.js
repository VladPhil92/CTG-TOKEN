const hre = require("hardhat");
const readline = require("readline");

// Contract addresses from deployment
const ADDRESSES = {
  CTGOneV3: "0xDf2d28728f4a9bB32A9edeF5f6b590d2654c3f6f",
  CTGRewards: "0x073f528e64CcD4672BfFBAEfa1E2D55793c42474",
  CTGBooking: "0x31424E1348d9b3BddBc67a44Ed050D458e0e91d8",
  CTGStaking: "0x0F7acadfd28883DE6618Cd2b1585bAF7809ebF75",
  CTGAccounting: "0x792cee38F41EA2FC2cff87c2b91FdD9D36122981"
};

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function main() {
  console.log("\n🚀 CTG Tourism Ecosystem Interaction Tool");
  console.log("=".repeat(80));
  
  const [user] = await hre.ethers.getSigners();
  console.log(`\n👤 Connected wallet: ${user.address}`);
  
  // Get contract instances
  const ctgToken = await hre.ethers.getContractAt("CTGOneV3", ADDRESSES.CTGOneV3);
  const ctgRewards = await hre.ethers.getContractAt("CTGRewards", ADDRESSES.CTGRewards);
  const ctgBooking = await hre.ethers.getContractAt("CTGBooking", ADDRESSES.CTGBooking);
  const ctgStaking = await hre.ethers.getContractAt("CTGStaking", ADDRESSES.CTGStaking);
  const ctgAccounting = await hre.ethers.getContractAt("CTGAccounting", ADDRESSES.CTGAccounting);
  
  // Check user balance
  const balance = await ctgToken.balanceOf(user.address);
  console.log(`💰 CTG Balance: ${hre.ethers.formatEther(balance)} CTG`);
  
  while (true) {
    console.log("\n" + "=".repeat(80));
    console.log("📋 MENU:");
    console.log("  1. Check Rewards Status");
    console.log("  2. Stake CTG Tokens");
    console.log("  3. View Staking Info");
    console.log("  4. Make a Test Booking");
    console.log("  5. View Accounting Statistics");
    console.log("  6. Simulate Tourism Purchase");
    console.log("  7. Check Exchange Rates");
    console.log("  8. View All Balances");
    console.log("  0. Exit");
    console.log("=".repeat(80));
    
    const choice = await ask("\nSelect option (0-8): ");
    
    try {
      switch (choice) {
        case "1":
          // Check Rewards Status
          console.log("\n🎁 Checking Rewards Status...");
          const memberInfo = await ctgRewards.getMemberInfo(user.address);
          console.log(`  Tier: ${["None", "Bronze", "Silver", "Gold", "Platinum", "Diamond"][memberInfo.tier]}`);
          console.log(`  Points: ${memberInfo.points.toString()}`);
          console.log(`  Total Spent: ${hre.ethers.formatEther(memberInfo.totalSpent)} CTG`);
          console.log(`  Total Cashback: ${hre.ethers.formatEther(memberInfo.totalCashback)} CTG`);
          console.log(`  Join Date: ${new Date(Number(memberInfo.joinDate) * 1000).toLocaleDateString()}`);
          
          // Get cashback rate for current tier
          const cashbackRate = await ctgRewards.getCashbackRate(memberInfo.tier);
          console.log(`  Current Cashback Rate: ${cashbackRate / 100}%`);
          break;
          
        case "2":
          // Stake CTG Tokens
          console.log("\n💎 Available Staking Pools:");
          console.log("  0: STANDARD (30 days, 5% APY, 2% travel discount)");
          console.log("  1: PREMIUM (90 days, 8% APY, 5% travel discount)");
          console.log("  2: VIP (180 days, 12% APY, 10% travel discount)");
          
          const poolId = await ask("Select pool (0-2): ");
          const amountStr = await ask("Enter amount to stake (CTG): ");
          const amount = hre.ethers.parseEther(amountStr);
          
          // Approve tokens
          console.log("Approving tokens...");
          const approveTx = await ctgToken.approve(ADDRESSES.CTGStaking, amount);
          await approveTx.wait();
          
          // Stake tokens
          console.log("Staking tokens...");
          const stakeTx = await ctgStaking.stake(poolId, amount);
          await stakeTx.wait();
          
          console.log(`✅ Staked ${amountStr} CTG in pool ${poolId}`);
          break;
          
        case "3":
          // View Staking Info
          console.log("\n📊 Your Staking Positions:");
          const userStakes = await ctgStaking.getUserStakes(user.address);
          
          if (userStakes.length === 0) {
            console.log("  No active stakes");
          } else {
            for (let i = 0; i < userStakes.length; i++) {
              const stake = userStakes[i];
              console.log(`\n  Position ${i + 1}:`);
              console.log(`    Pool: ${["STANDARD", "PREMIUM", "VIP", "ELITE", "DESTINATION", "SEASONAL", "PARTNERSHIP"][stake.poolType]}`);
              console.log(`    Amount: ${hre.ethers.formatEther(stake.amount)} CTG`);
              console.log(`    Rewards: ${hre.ethers.formatEther(stake.rewards)} CTG`);
              console.log(`    Start: ${new Date(Number(stake.startTime) * 1000).toLocaleDateString()}`);
              console.log(`    End: ${new Date(Number(stake.endTime) * 1000).toLocaleDateString()}`);
            }
          }
          
          const totalStaked = await ctgStaking.getTotalStaked(user.address);
          console.log(`\n  Total Staked: ${hre.ethers.formatEther(totalStaked)} CTG`);
          break;
          
        case "4":
          // Make a Test Booking
          console.log("\n✈️ Creating Test Booking...");
          const bookingAmount = hre.ethers.parseEther("100");
          
          // Approve tokens for booking
          console.log("Approving tokens...");
          const bookingApproveTx = await ctgToken.approve(ADDRESSES.CTGBooking, bookingAmount);
          await bookingApproveTx.wait();
          
          // Create booking
          console.log("Creating booking...");
          const bookingTx = await ctgBooking.createBooking(
            hre.ethers.parseEther("100"), // amount
            user.address, // service provider (self for test)
            Math.floor(Date.now() / 1000) + 86400, // check-in (tomorrow)
            Math.floor(Date.now() / 1000) + 172800, // check-out (day after)
            1, // refund policy (MODERATE)
            "TEST_HOTEL_001" // metadata
          );
          const receipt = await bookingTx.wait();
          
          // Get booking ID from events
          const bookingEvent = receipt.logs.find(log => {
            try {
              const decoded = ctgBooking.interface.parseLog(log);
              return decoded && decoded.name === 'BookingCreated';
            } catch {
              return false;
            }
          });
          
          if (bookingEvent) {
            const decoded = ctgBooking.interface.parseLog(bookingEvent);
            console.log(`✅ Booking created with ID: ${decoded.args.bookingId}`);
          } else {
            console.log("✅ Booking created successfully");
          }
          break;
          
        case "5":
          // View Accounting Statistics
          console.log("\n📊 CTG Token Statistics:");
          const stats = await ctgAccounting.getTransactionStatistics();
          console.log(`  Total Volume: ${hre.ethers.formatEther(stats.totalVolume)} CTG`);
          console.log(`  Transaction Count: ${stats.transactionCount}`);
          console.log(`  Unique Addresses: ${stats.uniqueAddresses}`);
          console.log(`  Average Transaction: ${stats.transactionCount > 0 ? hre.ethers.formatEther(stats.totalVolume / stats.transactionCount) : 0} CTG`);
          
          // Get current exchange rates
          const ethRate = await ctgAccounting.getExchangeRate("ETH");
          const usdRate = await ctgAccounting.getExchangeRate("USD");
          console.log(`\n  Current Exchange Rates:`);
          console.log(`    1 CTG = ${hre.ethers.formatEther(ethRate)} ETH`);
          console.log(`    1 CTG = ${hre.ethers.formatEther(usdRate)} USD`);
          break;
          
        case "6":
          // Simulate Tourism Purchase
          console.log("\n🛍️ Simulating Tourism Purchase...");
          const purchaseAmount = await ask("Enter purchase amount (CTG): ");
          const amount6 = hre.ethers.parseEther(purchaseAmount);
          
          // Process through rewards system
          console.log("Approving tokens...");
          const approveTx6 = await ctgToken.approve(ADDRESSES.CTGRewards, amount6);
          await approveTx6.wait();
          
          console.log("Processing purchase...");
          const purchaseTx = await ctgRewards.processPurchase(
            user.address,
            amount6,
            0 // partner ID (0 for no partner)
          );
          await purchaseTx.wait();
          
          // Check cashback earned
          const memberInfo6 = await ctgRewards.getMemberInfo(user.address);
          console.log(`✅ Purchase processed!`);
          console.log(`  Points earned: ${(Number(amount6) / 1e18).toFixed(0)}`);
          console.log(`  New tier: ${["None", "Bronze", "Silver", "Gold", "Platinum", "Diamond"][memberInfo6.tier]}`);
          console.log(`  Total cashback: ${hre.ethers.formatEther(memberInfo6.totalCashback)} CTG`);
          break;
          
        case "7":
          // Check Exchange Rates
          console.log("\n💱 Current Exchange Rates (1 CTG = X):");
          const currencies = ["USD", "EUR", "GBP", "JPY", "CNY", "ETH", "BTC"];
          
          for (const currency of currencies) {
            try {
              const rate = await ctgAccounting.getExchangeRate(currency);
              const formattedRate = currency === "ETH" || currency === "BTC" 
                ? hre.ethers.formatEther(rate)
                : (Number(rate) / 1e18).toFixed(4);
              console.log(`  ${currency}: ${formattedRate}`);
            } catch {
              console.log(`  ${currency}: Not set`);
            }
          }
          break;
          
        case "8":
          // View All Balances
          console.log("\n💼 Your Balances:");
          const ctgBalance = await ctgToken.balanceOf(user.address);
          const maticBalance = await hre.ethers.provider.getBalance(user.address);
          const memberInfo8 = await ctgRewards.getMemberInfo(user.address);
          const totalStaked8 = await ctgStaking.getTotalStaked(user.address);
          
          console.log(`  CTG Token: ${hre.ethers.formatEther(ctgBalance)} CTG`);
          console.log(`  MATIC: ${hre.ethers.formatEther(maticBalance)} MATIC`);
          console.log(`  Rewards Points: ${memberInfo8.points}`);
          console.log(`  Staked CTG: ${hre.ethers.formatEther(totalStaked8)} CTG`);
          console.log(`  Total Cashback Earned: ${hre.ethers.formatEther(memberInfo8.totalCashback)} CTG`);
          break;
          
        case "0":
          console.log("\n👋 Goodbye!");
          rl.close();
          return;
          
        default:
          console.log("\n⚠️ Invalid option. Please try again.");
      }
    } catch (error) {
      console.error(`\n❌ Error: ${error.message}`);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });