const { ethers, upgrades, run } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("🚀 Starting CTG One V3 Deployment...\n");

    // Get deployer account
    const [deployer] = await ethers.getSigners();
    console.log("📝 Deploying contracts with account:", deployer.address);

    const balance = await ethers.provider.getBalance(deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(balance), "ETH\n");

    // Deploy the proxy
    console.log("📦 Deploying CTGOne V3 with UUPS Proxy...");
    const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
    
    const startTime = Date.now();
    const ctgToken = await upgrades.deployProxy(
        CTGOneV3,
        [deployer.address],
        {
            initializer: "initialize",
            kind: "uups"
        }
    );
    
    await ctgToken.waitForDeployment();
    const deployTime = ((Date.now() - startTime) / 1000).toFixed(2);
    
    const proxyAddress = await ctgToken.getAddress();
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);
    const adminAddress = await upgrades.erc1967.getAdminAddress(proxyAddress);

    console.log("✅ Deployment successful!\n");
    console.log("📍 Contract Addresses:");
    console.log("   Proxy:", proxyAddress);
    console.log("   Implementation:", implementationAddress);
    console.log("   Admin:", adminAddress);
    console.log("⏱️  Deploy time:", deployTime, "seconds\n");

    // Verify contract details
    console.log("🔍 Verifying contract state...");
    const name = await ctgToken.name();
    const symbol = await ctgToken.symbol();
    const totalSupply = await ctgToken.totalSupply();
    const ownerBalance = await ctgToken.balanceOf(deployer.address);
    
    console.log("   Name:", name);
    console.log("   Symbol:", symbol);
    console.log("   Total Supply:", ethers.formatEther(totalSupply), "CTG");
    console.log("   Owner Balance:", ethers.formatEther(ownerBalance), "CTG");

    // Check roles. NOTE: CTGOneV3.sol defines DEFAULT_ADMIN_ROLE, PAUSER_ROLE,
    // UPGRADER_ROLE, FEE_MANAGER_ROLE only -- there is no SNAPSHOT_ROLE (and
    // no snapshot feature) on this contract. A previous version of this
    // script checked hasRole() for a SNAPSHOT_ROLE that doesn't exist and
    // set `snapshot: true` in the saved deployment metadata below; both were
    // configuration drift and have been removed rather than left silently
    // wrong. See docs/security/PRIVILEGED_ROLES.md.
    const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;
    const PAUSER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("PAUSER_ROLE"));
    const UPGRADER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE"));
    const FEE_MANAGER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("FEE_MANAGER_ROLE"));

    console.log("\n🔐 Role Assignments:");
    console.log("   ADMIN:", await ctgToken.hasRole(DEFAULT_ADMIN_ROLE, deployer.address));
    console.log("   PAUSER:", await ctgToken.hasRole(PAUSER_ROLE, deployer.address));
    console.log("   UPGRADER:", await ctgToken.hasRole(UPGRADER_ROLE, deployer.address));
    console.log("   FEE_MANAGER:", await ctgToken.hasRole(FEE_MANAGER_ROLE, deployer.address));

    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        deployTime: deployTime,
        contracts: {
            proxy: proxyAddress,
            implementation: implementationAddress,
            admin: adminAddress
        },
        token: {
            name: name,
            symbol: symbol,
            totalSupply: totalSupply.toString(),
            decimals: 18
        },
        features: {
            upgradeable: true,
            pausable: true,
            burnable: true,
            vesting: true,
            fees: true,
            antiWhale: true,
            blacklist: true,
            whitelist: true,
            batchTransfer: true
        }
    };

    const filename = `deployment-v3-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(__dirname, "..", filename),
        JSON.stringify(deploymentInfo, null, 2)
    );
    
    console.log("\n💾 Deployment info saved to:", filename);

    // Verify on block explorer (if not localhost)
    const network = await ethers.provider.getNetwork();
    if (network.chainId !== 31337n && network.chainId !== 1337n) {
        console.log("\n⏳ Waiting 30 seconds before verification...");
        await new Promise(resolve => setTimeout(resolve, 30000));

        try {
            console.log("🔍 Verifying contracts on block explorer...");
            
            await run("verify:verify", {
                address: implementationAddress,
                constructorArguments: []
            });
            
            console.log("✅ Implementation verified!");
        } catch (error) {
            console.log("⚠️  Verification failed:", error.message);
            console.log("   You can verify manually later with:");
            console.log(`   npx hardhat verify --network ${network.name} ${implementationAddress}`);
        }
    }

    // Generate interaction commands
    console.log("\n📋 Quick Interaction Commands:");
    console.log(`   Check balance: npx hardhat run scripts/check-balance.js --network ${network.name}`);
    console.log(`   Interact: npx hardhat run scripts/interact-v3.js --network ${network.name}`);

    console.log("\n🎉 Deployment Complete!\n");

    return {
        proxy: proxyAddress,
        implementation: implementationAddress,
        admin: adminAddress
    };
}

// Execute deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });
