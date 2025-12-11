const hre = require("hardhat");

async function main() {
  // Replace with your deployed contract address
  const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || "YOUR_CONTRACT_ADDRESS_HERE";
  
  if (CONTRACT_ADDRESS === "YOUR_CONTRACT_ADDRESS_HERE") {
    console.error("❌ Please set CONTRACT_ADDRESS environment variable or edit the script");
    console.log("Example: CONTRACT_ADDRESS=0x... node scripts/interact.js");
    process.exit(1);
  }

  console.log("🔗 Connecting to CTG One Token at:", CONTRACT_ADDRESS);
  console.log("🌐 Network:", hre.network.name, "\n");

  // Get signers
  const [owner, user1, user2] = await hre.ethers.getSigners();
  console.log("👤 Owner address:", owner.address);
  console.log("👤 User1 address:", user1.address);
  console.log("👤 User2 address:", user2.address, "\n");

  // Connect to the deployed contract
  const CTGOne = await hre.ethers.getContractFactory("CTGOne");
  const ctgOne = CTGOne.attach(CONTRACT_ADDRESS);

  // Display token information
  console.log("=" .repeat(60));
  console.log("📊 TOKEN INFORMATION");
  console.log("=".repeat(60));
  
  const name = await ctgOne.name();
  const symbol = await ctgOne.symbol();
  const decimals = await ctgOne.decimals();
  const totalSupply = await ctgOne.totalSupply();
  const contractOwner = await ctgOne.owner();
  const isPaused = await ctgOne.paused();
  
  console.log("Name:", name);
  console.log("Symbol:", symbol);
  console.log("Decimals:", decimals.toString());
  console.log("Total Supply:", hre.ethers.formatEther(totalSupply), "CTG");
  console.log("Contract Owner:", contractOwner);
  console.log("Is Paused:", isPaused);
  
  // Check balances
  console.log("\n" + "=".repeat(60));
  console.log("💰 BALANCES");
  console.log("=".repeat(60));
  
  const ownerBalance = await ctgOne.balanceOf(owner.address);
  const user1Balance = await ctgOne.balanceOf(user1.address);
  const user2Balance = await ctgOne.balanceOf(user2.address);
  
  console.log("Owner:", hre.ethers.formatEther(ownerBalance), "CTG");
  console.log("User1:", hre.ethers.formatEther(user1Balance), "CTG");
  console.log("User2:", hre.ethers.formatEther(user2Balance), "CTG");

  // Example: Transfer tokens
  console.log("\n" + "=".repeat(60));
  console.log("🔄 TESTING TRANSFER");
  console.log("=".repeat(60));
  
  const transferAmount = hre.ethers.parseEther("1000"); // 1,000 CTG
  console.log(`\n📤 Transferring ${hre.ethers.formatEther(transferAmount)} CTG from owner to user1...`);
  
  const transferTx = await ctgOne.connect(owner).transfer(user1.address, transferAmount);
  await transferTx.wait();
  console.log("✅ Transfer successful! Tx hash:", transferTx.hash);
  
  const newUser1Balance = await ctgOne.balanceOf(user1.address);
  console.log("👤 User1 new balance:", hre.ethers.formatEther(newUser1Balance), "CTG");

  // Example: Burn tokens
  console.log("\n" + "=".repeat(60));
  console.log("🔥 TESTING BURN MECHANISM");
  console.log("=".repeat(60));
  
  const burnAmount = hre.ethers.parseEther("100"); // 100 CTG
  console.log(`\n🔥 Burning ${hre.ethers.formatEther(burnAmount)} CTG from user1...`);
  
  const burnTx = await ctgOne.connect(user1).burn(burnAmount);
  await burnTx.wait();
  console.log("✅ Burn successful! Tx hash:", burnTx.hash);
  
  const afterBurnBalance = await ctgOne.balanceOf(user1.address);
  const newTotalSupply = await ctgOne.totalSupply();
  console.log("👤 User1 balance after burn:", hre.ethers.formatEther(afterBurnBalance), "CTG");
  console.log("📊 New total supply:", hre.ethers.formatEther(newTotalSupply), "CTG");

  // Example: Pause functionality (owner only)
  console.log("\n" + "=".repeat(60));
  console.log("⏸️  TESTING PAUSE/UNPAUSE (OWNER ONLY)");
  console.log("=".repeat(60));
  
  console.log("\n⏸️  Pausing token transfers...");
  const pauseTx = await ctgOne.connect(owner).pause();
  await pauseTx.wait();
  console.log("✅ Token paused! Tx hash:", pauseTx.hash);
  console.log("Is Paused:", await ctgOne.paused());
  
  console.log("\n▶️  Unpausing token transfers...");
  const unpauseTx = await ctgOne.connect(owner).unpause();
  await unpauseTx.wait();
  console.log("✅ Token unpaused! Tx hash:", unpauseTx.hash);
  console.log("Is Paused:", await ctgOne.paused());

  // Final summary
  console.log("\n" + "=".repeat(60));
  console.log("✅ ALL TESTS COMPLETED SUCCESSFULLY");
  console.log("=".repeat(60));
  console.log("\n📝 Summary:");
  console.log("- ✅ Token information retrieved");
  console.log("- ✅ Transfer functionality working");
  console.log("- ✅ Burn mechanism working");
  console.log("- ✅ Pause/Unpause functionality working");
  console.log("\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:");
    console.error(error);
    process.exit(1);
  });
