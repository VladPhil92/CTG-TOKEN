const { ethers, upgrades } = require("hardhat");

/**
 * Propose a contract upgrade through the Timelock
 * 
 * This script demonstrates how to:
 * 1. Schedule an operation with the timelock
 * 2. Wait for the delay period
 * 3. Execute the operation
 */
async function main() {
    console.log("🗳️  Proposing Contract Upgrade via Timelock...\n");

    const [proposer] = await ethers.getSigners();
    const proposerAddress = await proposer.getAddress();

    console.log("Proposer:", proposerAddress);

    // Load deployment info (update with your actual deployment file)
    const fs = require("fs");
    const deploymentFiles = fs.readdirSync(".").filter(f => f.startsWith("deployment-governance-"));
    
    if (deploymentFiles.length === 0) {
        throw new Error("No governance deployment file found. Run deploy-with-governance.js first.");
    }

    const latestDeployment = deploymentFiles.sort().reverse()[0];
    const deploymentInfo = JSON.parse(fs.readFileSync(latestDeployment, "utf8"));

    console.log("Using deployment:", latestDeployment);
    console.log("Timelock:", deploymentInfo.contracts.timelock);
    console.log("Current Proxy:", deploymentInfo.contracts.proxy);
    console.log("Current Implementation:", deploymentInfo.contracts.implementation, "\n");

    // Get contract instances
    const timelock = await ethers.getContractAt("CTGOneGovernance", deploymentInfo.contracts.timelock);
    const proxy = await ethers.getContractAt("CTGOneV3", deploymentInfo.contracts.proxy);

    // Example: Deploy new implementation (V4)
    console.log("📋 Step 1: Deploying new implementation...");
    // const CTGOneV4 = await ethers.getContractFactory("CTGOneV4");
    // const newImplementation = await CTGOneV4.deploy();
    // await newImplementation.waitForDeployment();
    // const newImplementationAddress = await newImplementation.getTarget();
    
    // For demo purposes, we'll use the existing implementation
    const newImplementationAddress = deploymentInfo.contracts.implementation;
    console.log("   New implementation:", newImplementationAddress, "\n");

    // Prepare upgrade call data
    console.log("📋 Step 2: Preparing upgrade call data...");
    const upgradeData = proxy.interface.encodeFunctionData("upgradeToAndCall", [
        newImplementationAddress,
        "0x" // No initialization call
    ]);

    // Timelock parameters
    const target = deploymentInfo.contracts.proxy;
    const value = 0;
    const data = upgradeData;
    const predecessor = ethers.ZeroHash; // No dependency on other operations
    const salt = ethers.randomBytes(32); // Random salt for uniqueness

    // Calculate operation ID
    const operationId = await timelock.hashOperation(target, value, data, predecessor, salt);
    console.log("   Operation ID:", operationId, "\n");

    // Check if operation is already scheduled
    const isScheduled = await timelock.isOperation(operationId);
    const isReady = await timelock.isOperationReady(operationId);
    const isPending = await timelock.isOperationPending(operationId);

    console.log("📊 Operation Status:");
    console.log("   Is Scheduled:", isScheduled);
    console.log("   Is Ready:", isReady);
    console.log("   Is Pending:", isPending, "\n");

    if (!isScheduled) {
        // Step 3: Schedule the operation
        console.log("📋 Step 3: Scheduling operation...");
        const minDelay = await timelock.getMinDelay();
        console.log("   Minimum delay:", minDelay.toString(), "seconds (", minDelay / 3600n, "hours)");

        const scheduleTx = await timelock.schedule(
            target,
            value,
            data,
            predecessor,
            salt,
            minDelay
        );
        await scheduleTx.wait();

        console.log("✅ Operation scheduled!");
        console.log("   Transaction:", scheduleTx.hash);
        
        const timestamp = await timelock.getTimestamp(operationId);
        const readyTime = new Date(Number(timestamp) * 1000);
        console.log("   Ready at:", readyTime.toISOString());
        console.log("   Ready in:", minDelay / 3600n, "hours\n");

        console.log("⏳ NEXT STEPS:");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("1. Wait for the timelock delay to pass");
        console.log("2. Run this script again to execute the operation");
        console.log("3. The operation ID is:", operationId);
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    } else if (isReady) {
        // Step 4: Execute the operation
        console.log("📋 Step 4: Executing operation...");
        
        const executeTx = await timelock.execute(
            target,
            value,
            data,
            predecessor,
            salt
        );
        await executeTx.wait();

        console.log("✅ Operation executed!");
        console.log("   Transaction:", executeTx.hash);
        console.log("   Contract upgraded successfully!\n");

        // Verify upgrade
        const currentImpl = await upgrades.erc1967.getImplementationAddress(deploymentInfo.contracts.proxy);
        console.log("📊 Verification:");
        console.log("   Previous implementation:", deploymentInfo.contracts.implementation);
        console.log("   Current implementation:", currentImpl);
        console.log("   Upgrade successful:", currentImpl === newImplementationAddress ? "✅" : "❌", "\n");
    } else if (isPending) {
        const timestamp = await timelock.getTimestamp(operationId);
        const readyTime = new Date(Number(timestamp) * 1000);
        const now = new Date();
        const remainingSeconds = Math.max(0, Math.floor((readyTime - now) / 1000));
        const remainingHours = (remainingSeconds / 3600).toFixed(1);

        console.log("⏳ Operation is pending...");
        console.log("   Ready at:", readyTime.toISOString());
        console.log("   Remaining time:", remainingHours, "hours");
        console.log("   Run this script again after the delay to execute.\n");
    }

    console.log("✅ Script complete!\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
