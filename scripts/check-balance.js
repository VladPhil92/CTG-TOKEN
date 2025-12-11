const hre = require("hardhat");

async function main() {
  console.log("🔍 Checking CTG One Token Balance...\n");
  
  const contractAddress = "0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB";
  const walletAddress = "0x9a2FC10E8c08533B675faaACCcCc4584402052f9";
  
  // Get the contract
  const CTGOne = await hre.ethers.getContractAt("CTGOne", contractAddress);
  
  console.log("📋 Contract Address:", contractAddress);
  console.log("👛 Wallet Address:", walletAddress);
  console.log("");
  
  // Check token details
  const name = await CTGOne.name();
  const symbol = await CTGOne.symbol();
  const decimals = await CTGOne.decimals();
  const totalSupply = await CTGOne.totalSupply();
  const balance = await CTGOne.balanceOf(walletAddress);
  
  console.log("Token Information:");
  console.log("=".repeat(50));
  console.log("Name:", name);
  console.log("Symbol:", symbol);
  console.log("Decimals:", decimals.toString());
  console.log("");
  
  console.log("Supply Information:");
  console.log("=".repeat(50));
  console.log("Total Supply:", hre.ethers.formatUnits(totalSupply, decimals), symbol);
  console.log("Your Balance:", hre.ethers.formatUnits(balance, decimals), symbol);
  console.log("");
  
  // Check percentage
  const percentage = (balance * 100n) / totalSupply;
  console.log("Ownership:", percentage.toString() + "%");
  console.log("");
  
  if (balance === 0n) {
    console.log("⚠️  WARNING: Balance is 0!");
    console.log("This shouldn't happen. The tokens should have been minted to your address during deployment.");
  } else {
    console.log("✅ Tokens found in your wallet!");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
