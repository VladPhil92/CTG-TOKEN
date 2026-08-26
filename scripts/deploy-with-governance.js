const { ethers, upgrades } = require("hardhat");

/**
 * Deploy CTG One V3 with Multi-sig and Timelock Governance
 * 
 * Security Architecture:
 * 1. Multi-sig wallet controls the Timelock
 * 2. Timelock has 48-hour delay for all operations
 * 3. Timelock is the admin of CTG One V3
 * 4. Emergency actions require multi-sig + time delay
 */
async function main() {
    console.log("🚀 Deploying CTG One V3 with Governance...\n");

    const [deployer] = await ethers.getSigners();
    const deployerAddress = await deployer.getAddress();

    console.log("Deploying contracts with account:", deployerAddress);
    console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployerAddress)), "MATIC\n");

    // Configuration
    const TIMELOCK_DELAY = 48 * 60 * 60; // 48 hours in seconds

    // A single EOA (even the deployer's own address) is NOT a multisig.
    // This must be a real Gnosis Safe (or equivalent contract wallet)
    // address, or a genuine list of independent owner EOAs, supplied
    // explicitly -- never defaulted. Fail closed rather than silently
    // deploying governance controlled by one key.
    const SAFE_ADDRESS = process.env.SAFE_ADDRESS;
    const MULTISIG_OWNERS_ENV = process.env.MULTISIG_OWNERS; // comma-separated addresses, used only if SAFE_ADDRESS is not set

    let MULTISIG_OWNERS;
    if (SAFE_ADDRESS) {
        MULTISIG_OWNERS = [SAFE_ADDRESS];
    } else if (MULTISIG_OWNERS_ENV) {
        MULTISIG_OWNERS = MULTISIG_OWNERS_ENV.split(",").map((a) => a.trim()).filter(Boolean);
    } else {
        MULTISIG_OWNERS = [];
    }

    if (MULTISIG_OWNERS.length === 0) {
        throw new Error(
            "Refusing to deploy governance: no SAFE_ADDRESS or MULTISIG_OWNERS env var set. " +
            "Set SAFE_ADDRESS to a deployed Gnosis Safe address, or MULTISIG_OWNERS to a comma-separated " +
            "list of independent owner addresses. A single deployer EOA is not a multisig -- see " +
            "docs/security/GOVERNANCE_ARCHITECTURE.md."
        );
    }
    if (MULTISIG_OWNERS.length === 1 && MULTISIG_OWNERS[0].toLowerCase() === deployerAddress.toLowerCase()) {
        throw new Error(
            "Refusing to deploy governance: the only configured owner is the deployer's own address. " +
            "That is a single EOA, not a multisig. Set SAFE_ADDRESS to a real Safe, or provide multiple " +
            "independent MULTISIG_OWNERS."
        );
    }

    // Step 1: Deploy Timelock Controller
    console.log("📋 Step 1: Deploying Timelock Controller...");
    const TimelockController = await ethers.getContractFactory("CTGOneGovernance");
    
    const timelock = await TimelockController.deploy(
        TIMELOCK_DELAY,
        MULTISIG_OWNERS, // proposers
        MULTISIG_OWNERS, // executors
        ethers.ZeroAddress // no admin (governance only)
    );
    await timelock.waitForDeployment();
    const timelockAddress = await timelock.getTarget();

    console.log("✅ Timelock deployed to:", timelockAddress);
    console.log("   Delay:", TIMELOCK_DELAY / 3600, "hours");
    console.log("   Proposers:", MULTISIG_OWNERS.length);
    console.log("   Executors:", MULTISIG_OWNERS.length, "\n");

    // Step 2: Deploy CTG One V3 with Timelock as owner
    console.log("📋 Step 2: Deploying CTG One V3 (UUPS Proxy)...");
    const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
    
    const ctgToken = await upgrades.deployProxy(
        CTGOneV3,
        [timelockAddress], // Timelock is the initial owner
        {
            initializer: "initialize",
            kind: "uups"
        }
    );
    await ctgToken.waitForDeployment();
    const proxyAddress = await ctgToken.getTarget();
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

    console.log("✅ CTG One V3 Proxy deployed to:", proxyAddress);
    console.log("   Implementation at:", implementationAddress);
    console.log("   Owner (Timelock):", timelockAddress, "\n");

    // Step 3: Verify roles
    console.log("📋 Step 3: Verifying Role Configuration...");
    // NOTE: CTGOneV3.sol does not define a SNAPSHOT_ROLE (its roles are
    // DEFAULT_ADMIN_ROLE, PAUSER_ROLE, UPGRADER_ROLE, FEE_MANAGER_ROLE --
    // see contracts/CTGOneV3.sol and docs/security/PRIVILEGED_ROLES.md).
    // A previous version of this script checked for SNAPSHOT_ROLE anyway;
    // AccessControl.hasRole() doesn't revert for an unknown role (it's just
    // a mapping lookup), so that check silently always printed the same
    // result rather than failing loudly. Removed rather than left as
    // configuration drift.
    const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;
    const PAUSER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("PAUSER_ROLE"));
    const UPGRADER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE"));

    const hasAdminRole = await ctgToken.hasRole(DEFAULT_ADMIN_ROLE, timelockAddress);
    const hasPauserRole = await ctgToken.hasRole(PAUSER_ROLE, timelockAddress);
    const hasUpgraderRole = await ctgToken.hasRole(UPGRADER_ROLE, timelockAddress);

    console.log("   Timelock has DEFAULT_ADMIN_ROLE:", hasAdminRole ? "✅" : "❌");
    console.log("   Timelock has PAUSER_ROLE:", hasPauserRole ? "✅" : "❌");
    console.log("   Timelock has UPGRADER_ROLE:", hasUpgraderRole ? "✅" : "❌");

    // Step 4: Get token info
    const name = await ctgToken.name();
    const symbol = await ctgToken.symbol();
    const totalSupply = await ctgToken.totalSupply();
    const ownerBalance = await ctgToken.balanceOf(timelockAddress);

    console.log("\n📊 Token Information:");
    console.log("   Name:", name);
    console.log("   Symbol:", symbol);
    console.log("   Total Supply:", ethers.formatEther(totalSupply), "CTG");
    console.log("   Timelock Balance:", ethers.formatEther(ownerBalance), "CTG");

    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: Number((await ethers.provider.getNetwork()).chainId),
        timestamp: new Date().toISOString(),
        deployer: deployerAddress,
        contracts: {
            timelock: timelockAddress,
            proxy: proxyAddress,
            implementation: implementationAddress
        },
        governance: {
            timelockDelay: TIMELOCK_DELAY,
            timelockDelayHours: TIMELOCK_DELAY / 3600,
            multisigOwners: MULTISIG_OWNERS,
            architecture: "Timelock controls CTG One V3"
        },
        token: {
            name,
            symbol,
            totalSupply: totalSupply.toString(),
            decimals: 18
        },
        roles: {
            admin: timelockAddress,
            pauser: timelockAddress,
            upgrader: timelockAddress
        }
    };

    const fs = require("fs");
    const filename = `deployment-governance-${Date.now()}.json`;
    fs.writeFileSync(filename, JSON.stringify(deploymentInfo, null, 2));

    console.log("\n💾 Deployment info saved to:", filename);

    // Security reminders
    console.log("\n⚠️  SECURITY REMINDERS:");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1. All admin operations require 48-hour timelock delay");
    console.log("2. Set up Gnosis Safe with multiple owners for the timelock");
    console.log("3. Configure OpenZeppelin Defender for monitoring");
    console.log("4. Test governance flow on testnet before mainnet");
    console.log("5. Document emergency procedures for security incidents");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Usage examples
    console.log("📖 GOVERNANCE USAGE:");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("To pause the contract:");
    console.log("1. Propose operation to Timelock (multi-sig)");
    console.log("2. Wait 48 hours");
    console.log("3. Execute operation (multi-sig)");
    console.log("\nTo upgrade the contract:");
    console.log("1. Deploy new implementation");
    console.log("2. Propose upgrade through Timelock");
    console.log("3. Wait 48 hours (community can review)");
    console.log("4. Execute upgrade");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("✅ Deployment complete!\n");

    return {
        timelock: timelockAddress,
        proxy: proxyAddress,
        implementation: implementationAddress
    };
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
