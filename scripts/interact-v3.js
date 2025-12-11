const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("🔧 CTG One V3 - Interactive Script\n");

    // Get signers
    const [owner, user1, user2] = await ethers.getSigners();
    console.log("👤 Owner:", owner.address);
    console.log("👤 User1:", user1.address);
    console.log("👤 User2:", user2.address, "\n");

    // Load deployment info
    const deploymentFiles = fs.readdirSync(__dirname.replace("/scripts", ""))
        .filter(f => f.startsWith("deployment-v3-"));
    
    if (deploymentFiles.length === 0) {
        console.log("❌ No deployment found. Please deploy first.");
        process.exit(1);
    }

    const latestDeployment = deploymentFiles.sort().pop();
    const deploymentInfo = JSON.parse(
        fs.readFileSync(path.join(__dirname, "..", latestDeployment), "utf8")
    );

    const proxyAddress = deploymentInfo.contracts.proxy;
    console.log("📍 Using proxy at:", proxyAddress, "\n");

    // Connect to contract
    const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
    const ctgToken = CTGOneV3.attach(proxyAddress);

    // ============ BASIC OPERATIONS ============
    console.log("=== BASIC OPERATIONS ===\n");

    // Check initial balances
    const ownerBalance = await ctgToken.balanceOf(owner.address);
    console.log("💰 Owner balance:", ethers.formatEther(ownerBalance), "CTG");

    // Transfer to user1
    console.log("\n📤 Transferring 100,000 CTG to user1...");
    const transferTx = await ctgToken.transfer(user1.address, ethers.parseEther("100000"));
    await transferTx.wait();
    console.log("✅ Transfer complete");

    const user1Balance = await ctgToken.balanceOf(user1.address);
    console.log("💰 User1 balance:", ethers.formatEther(user1Balance), "CTG");

    // ============ BATCH OPERATIONS ============
    console.log("\n=== BATCH OPERATIONS ===\n");

    console.log("📤 Batch transferring to multiple recipients...");
    const recipients = [user1.address, user2.address];
    const amounts = [ethers.parseEther("5000"), ethers.parseEther("10000")];
    
    const batchTx = await ctgToken.batchTransfer(recipients, amounts);
    const batchReceipt = await batchTx.wait();
    console.log("✅ Batch transfer complete");
    console.log("⛽ Gas used:", batchReceipt.gasUsed.toString());

    // ============ FEE MECHANISM ============
    console.log("\n=== FEE MECHANISM ===\n");

    const FEE_MANAGER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("FEE_MANAGER_ROLE"));
    
    console.log("⚙️  Setting up 2% transfer fee...");
    const updateFeeTx = await ctgToken.updateFees(200, owner.address);
    await updateFeeTx.wait();
    
    const toggleFeeTx = await ctgToken.toggleFees(true);
    await toggleFeeTx.wait();
    console.log("✅ Fee enabled: 2% to", owner.address);

    // Test fee transfer
    console.log("\n📤 Testing transfer with fees (user1 → user2: 1000 CTG)...");
    const user1Contract = ctgToken.connect(user1);
    const feeTransferTx = await user1Contract.transfer(user2.address, ethers.parseEther("1000"));
    const feeReceipt = await feeTransferTx.wait();
    
    // Find FeesCollected event
    const feeEvent = feeReceipt.logs.find(log => {
        try {
            const parsed = ctgToken.interface.parseLog(log);
            return parsed.name === "FeesCollected";
        } catch {
            return false;
        }
    });

    if (feeEvent) {
        const parsed = ctgToken.interface.parseLog(feeEvent);
        console.log("💸 Fee collected:", ethers.formatEther(parsed.args.fee), "CTG");
    }

    const user2Balance = await ctgToken.balanceOf(user2.address);
    console.log("💰 User2 received:", ethers.formatEther(user2Balance), "CTG (after fees)");

    // Disable fees
    await ctgToken.toggleFees(false);
    console.log("✅ Fees disabled");

    // ============ ANTI-WHALE ============
    console.log("\n=== ANTI-WHALE MECHANISM ===\n");

    console.log("⚙️  Setting transaction limit to 50,000 CTG...");
    const updateLimitsTx = await ctgToken.updateLimits(
        ethers.parseEther("50000"),
        ethers.parseEther("200000")
    );
    await updateLimitsTx.wait();
    
    const toggleAntiWhaleTx = await ctgToken.toggleAntiWhale(true);
    await toggleAntiWhaleTx.wait();
    console.log("✅ Anti-whale enabled");

    console.log("❌ Attempting to transfer 100,000 CTG (should fail)...");
    try {
        await user1Contract.transfer(user2.address, ethers.parseEther("100000"));
        console.log("⚠️  Transfer succeeded (unexpected)");
    } catch (error) {
        console.log("✅ Transfer blocked as expected");
    }

    console.log("✅ Attempting to transfer 40,000 CTG (should succeed)...");
    const validTransferTx = await user1Contract.transfer(user2.address, ethers.parseEther("40000"));
    await validTransferTx.wait();
    console.log("✅ Transfer successful");

    // Disable anti-whale
    await ctgToken.toggleAntiWhale(false);
    console.log("✅ Anti-whale disabled");

    // ============ SNAPSHOT ============
    console.log("\n=== SNAPSHOT FUNCTIONALITY ===\n");

    console.log("📸 Creating snapshot...");
    const snapshotTx = await ctgToken.snapshot();
    const snapshotReceipt = await snapshotTx.wait();
    
    const snapshotEvent = snapshotReceipt.logs.find(log => {
        try {
            const parsed = ctgToken.interface.parseLog(log);
            return parsed.name === "SnapshotCreated";
        } catch {
            return false;
        }
    });

    let snapshotId = 1;
    if (snapshotEvent) {
        const parsed = ctgToken.interface.parseLog(snapshotEvent);
        snapshotId = parsed.args.snapshotId;
        console.log("✅ Snapshot created, ID:", snapshotId.toString());
    }

    const balanceAtSnapshot = await ctgToken.balanceOfAt(user1.address, snapshotId);
    console.log("💰 User1 balance at snapshot:", ethers.formatEther(balanceAtSnapshot), "CTG");

    // Make some transfers
    console.log("\n📤 Making transfers after snapshot...");
    await user1Contract.transfer(user2.address, ethers.parseEther("5000"));
    
    const currentBalance = await ctgToken.balanceOf(user1.address);
    console.log("💰 User1 current balance:", ethers.formatEther(currentBalance), "CTG");
    console.log("💰 User1 balance at snapshot still:", ethers.formatEther(balanceAtSnapshot), "CTG");

    // ============ VESTING ============
    console.log("\n=== VESTING SCHEDULES ===\n");

    const vestingAmount = ethers.parseEther("50000");
    const duration = 365 * 24 * 60 * 60; // 1 year
    const cliffDuration = 90 * 24 * 60 * 60; // 90 days

    console.log("⏰ Creating vesting schedule for user2...");
    console.log("   Amount:", ethers.formatEther(vestingAmount), "CTG");
    console.log("   Duration: 1 year");
    console.log("   Cliff: 90 days");
    
    const vestingTx = await ctgToken.createVestingSchedule(
        user2.address,
        vestingAmount,
        duration,
        cliffDuration
    );
    await vestingTx.wait();
    console.log("✅ Vesting schedule created");

    const schedule = await ctgToken.vestingSchedules(user2.address);
    console.log("\n📋 Vesting Details:");
    console.log("   Total Amount:", ethers.formatEther(schedule.totalAmount), "CTG");
    console.log("   Released:", ethers.formatEther(schedule.releasedAmount), "CTG");
    console.log("   Start Time:", new Date(Number(schedule.startTime) * 1000).toISOString());

    const releasable = await ctgToken.getReleasableAmount(user2.address);
    console.log("   Currently Releasable:", ethers.formatEther(releasable), "CTG");

    // ============ WHITELIST/BLACKLIST ============
    console.log("\n=== WHITELIST/BLACKLIST ===\n");

    console.log("✅ Adding user1 to whitelist...");
    const whitelistTx = await ctgToken.setWhitelist(user1.address, true);
    await whitelistTx.wait();
    console.log("✅ User1 whitelisted");

    const isWhitelisted = await ctgToken.whitelisted(user1.address);
    console.log("   Whitelisted:", isWhitelisted);

    // ============ PAUSE/UNPAUSE ============
    console.log("\n=== PAUSE FUNCTIONALITY ===\n");

    console.log("⏸️  Pausing contract...");
    const pauseTx = await ctgToken.pause();
    await pauseTx.wait();
    console.log("✅ Contract paused");

    console.log("❌ Attempting transfer while paused...");
    try {
        await user1Contract.transfer(user2.address, ethers.parseEther("100"));
        console.log("⚠️  Transfer succeeded (unexpected)");
    } catch (error) {
        console.log("✅ Transfer blocked as expected");
    }

    console.log("▶️  Unpausing contract...");
    const unpauseTx = await ctgToken.unpause();
    await unpauseTx.wait();
    console.log("✅ Contract unpaused");

    // ============ FINAL BALANCES ============
    console.log("\n=== FINAL BALANCES ===\n");

    const finalOwnerBalance = await ctgToken.balanceOf(owner.address);
    const finalUser1Balance = await ctgToken.balanceOf(user1.address);
    const finalUser2Balance = await ctgToken.balanceOf(user2.address);
    const contractBalance = await ctgToken.balanceOf(await ctgToken.getAddress());

    console.log("💰 Owner:", ethers.formatEther(finalOwnerBalance), "CTG");
    console.log("💰 User1:", ethers.formatEther(finalUser1Balance), "CTG");
    console.log("💰 User2:", ethers.formatEther(finalUser2Balance), "CTG");
    console.log("💰 Contract (vesting):", ethers.formatEther(contractBalance), "CTG");

    const totalSupply = await ctgToken.totalSupply();
    console.log("\n📊 Total Supply:", ethers.formatEther(totalSupply), "CTG");

    console.log("\n✅ All operations completed successfully!\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Error:", error);
        process.exit(1);
    });
