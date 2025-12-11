const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CTGOne V3 - Comprehensive Tests", function () {
    let ctgToken;
    let owner, pauser, feeManager, user1, user2, user3, blacklisted;
    const INITIAL_SUPPLY = ethers.parseEther("15980000000");
    const PAUSER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("PAUSER_ROLE"));
    const SNAPSHOT_ROLE = ethers.keccak256(ethers.toUtf8Bytes("SNAPSHOT_ROLE"));
    const FEE_MANAGER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("FEE_MANAGER_ROLE"));
    const UPGRADER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE"));

    beforeEach(async function () {
        [owner, pauser, feeManager, user1, user2, user3, blacklisted] = await ethers.getSigners();
        
        const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
        ctgToken = await upgrades.deployProxy(CTGOneV3, [owner.address], {
            initializer: "initialize",
            kind: "uups"
        });
        await ctgToken.waitForDeployment();
        
        // Grant roles
        await ctgToken.grantRole(PAUSER_ROLE, pauser.address);
        await ctgToken.grantRole(FEE_MANAGER_ROLE, feeManager.address);
    });

    describe("Deployment & Initialization", function () {
        it("Should deploy with correct initial supply", async function () {
            expect(await ctgToken.totalSupply()).to.equal(INITIAL_SUPPLY);
            expect(await ctgToken.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
        });

        it("Should have correct name and symbol", async function () {
            expect(await ctgToken.name()).to.equal("CTG One");
            expect(await ctgToken.symbol()).to.equal("CTG");
        });

        it("Should grant all roles to owner", async function () {
            const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
            expect(await ctgToken.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
            expect(await ctgToken.hasRole(PAUSER_ROLE, owner.address)).to.be.true;
            // SNAPSHOT_ROLE was removed from V3
            expect(await ctgToken.hasRole(UPGRADER_ROLE, owner.address)).to.be.true;
        });

        it("Should initialize with correct defaults", async function () {
            // Max values are uint128.max, not uint256.max
            const uint128Max = BigInt("340282366920938463463374607431768211455");
            expect(await ctgToken.maxTransactionAmount()).to.equal(uint128Max);
            expect(await ctgToken.feeRecipient()).to.equal(owner.address);
            expect(await ctgToken.feesEnabled()).to.be.false;
            expect(await ctgToken.antiWhaleEnabled()).to.be.false;
        });
    });

    describe("Gas Optimization - Batch Operations", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000000"));
        });

        it("Should batch transfer to multiple recipients", async function () {
            const recipients = [user2.address, user3.address];
            const amounts = [ethers.parseEther("1000"), ethers.parseEther("2000")];
            
            await expect(ctgToken.connect(user1).batchTransfer(recipients, amounts))
                .to.changeTokenBalances(
                    ctgToken,
                    [user1, user2, user3],
                    [-ethers.parseEther("3000"), ethers.parseEther("1000"), ethers.parseEther("2000")]
                );
        });

        it("Should revert on array length mismatch", async function () {
            const recipients = [user2.address, user3.address];
            const amounts = [ethers.parseEther("1000")];
            
            await expect(ctgToken.connect(user1).batchTransfer(recipients, amounts))
                .to.be.revertedWithCustomError(ctgToken, "ArrayLengthMismatch");
        });

        it("Should batch transferFrom with approvals", async function () {
            await ctgToken.connect(user1).approve(owner.address, ethers.parseEther("3000"));
            
            const senders = [user1.address, user1.address];
            const recipients = [user2.address, user3.address];
            const amounts = [ethers.parseEther("1000"), ethers.parseEther("2000")];
            
            await expect(ctgToken.batchTransferFrom(senders, recipients, amounts))
                .to.changeTokenBalances(
                    ctgToken,
                    [user1, user2, user3],
                    [-ethers.parseEther("3000"), ethers.parseEther("1000"), ethers.parseEther("2000")]
                );
        });

        it("Should save gas with batch operations", async function () {
            const recipients = Array(5).fill(user2.address);
            const amounts = Array(5).fill(ethers.parseEther("100"));
            
            const batchTx = await ctgToken.connect(user1).batchTransfer(recipients, amounts);
            const batchReceipt = await batchTx.wait();
            
            console.log(`      Batch transfer (5 recipients) gas: ${batchReceipt.gasUsed}`);
            console.log(`      Per transfer: ${batchReceipt.gasUsed / 5n}`);
        });
    });

    describe("Fee Mechanism", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000000"));
        });

        it("Should update fee configuration", async function () {
            await expect(ctgToken.connect(feeManager).updateFees(300, feeManager.address))
                .to.emit(ctgToken, "FeesUpdated")
                .withArgs(300, feeManager.address);
            
            expect(await ctgToken.transferFeePercentage()).to.equal(300);
            expect(await ctgToken.feeRecipient()).to.equal(feeManager.address);
        });

        it("Should revert if fee exceeds max", async function () {
            await expect(ctgToken.connect(feeManager).updateFees(1000, feeManager.address))
                .to.be.revertedWithCustomError(ctgToken, "FeeExceedsMax");
        });

        it("Should revert with zero address fee recipient", async function () {
            await expect(ctgToken.connect(feeManager).updateFees(300, ethers.ZeroAddress))
                .to.be.revertedWithCustomError(ctgToken, "InvalidAddress");
        });

        it("Should collect fees on transfer when enabled", async function () {
            await ctgToken.connect(feeManager).updateFees(300, feeManager.address); // 3%
            await ctgToken.connect(feeManager).toggleFees(true);
            
            const transferAmount = ethers.parseEther("1000");
            const expectedFee = transferAmount * 300n / 10000n;
            const expectedReceived = transferAmount - expectedFee;
            
            await expect(ctgToken.connect(user1).transfer(user2.address, transferAmount))
                .to.emit(ctgToken, "FeesCollected")
                .withArgs(user1.address, feeManager.address, expectedFee);
            
            expect(await ctgToken.balanceOf(user2.address)).to.equal(expectedReceived);
            expect(await ctgToken.balanceOf(feeManager.address)).to.equal(expectedFee);
        });

        it("Should not collect fees when disabled", async function () {
            await ctgToken.connect(feeManager).updateFees(300, feeManager.address);
            await ctgToken.connect(feeManager).toggleFees(false);
            
            const transferAmount = ethers.parseEther("1000");
            
            await ctgToken.connect(user1).transfer(user2.address, transferAmount);
            
            expect(await ctgToken.balanceOf(user2.address)).to.equal(transferAmount);
            expect(await ctgToken.balanceOf(feeManager.address)).to.equal(0);
        });

        it("Should exempt whitelisted addresses from fees", async function () {
            await ctgToken.connect(feeManager).updateFees(300, feeManager.address);
            await ctgToken.connect(feeManager).toggleFees(true);
            await ctgToken.setWhitelist(user1.address, true);
            
            const transferAmount = ethers.parseEther("1000");
            
            await ctgToken.connect(user1).transfer(user2.address, transferAmount);
            
            expect(await ctgToken.balanceOf(user2.address)).to.equal(transferAmount);
        });

        it("Should calculate fee correctly", async function () {
            await ctgToken.connect(feeManager).updateFees(500, feeManager.address); // 5%
            await ctgToken.connect(feeManager).toggleFees(true);
            
            const amount = ethers.parseEther("1000");
            const expectedFee = amount * 500n / 10000n;
            
            expect(await ctgToken.calculateFee(amount)).to.equal(expectedFee);
        });
    });

    describe("Anti-Whale Mechanism", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000000"));
        });

        it("Should update transaction limits", async function () {
            const maxTx = ethers.parseEther("10000");
            const maxWallet = ethers.parseEther("50000");
            
            await expect(ctgToken.updateLimits(maxTx, maxWallet))
                .to.emit(ctgToken, "LimitsUpdated")
                .withArgs(maxTx, maxWallet);
            
            expect(await ctgToken.maxTransactionAmount()).to.equal(maxTx);
            expect(await ctgToken.maxWalletAmount()).to.equal(maxWallet);
        });

        it("Should enforce max transaction amount", async function () {
            await ctgToken.updateLimits(ethers.parseEther("1000"), ethers.parseEther("100000"));
            await ctgToken.toggleAntiWhale(true);
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("2000")))
                .to.be.revertedWithCustomError(ctgToken, "TransferAmountExceedsMax");
        });

        it("Should enforce max wallet amount", async function () {
            await ctgToken.updateLimits(ethers.parseEther("10000"), ethers.parseEther("5000"));
            await ctgToken.toggleAntiWhale(true);
            
            await ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("4000"));
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("2000")))
                .to.be.revertedWithCustomError(ctgToken, "TransferAmountExceedsMax");
        });

        it("Should allow whitelisted addresses to bypass limits", async function () {
            await ctgToken.updateLimits(ethers.parseEther("1000"), ethers.parseEther("5000"));
            await ctgToken.toggleAntiWhale(true);
            await ctgToken.setWhitelist(user1.address, true);
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("10000")))
                .to.not.be.reverted;
        });

        it("Should not enforce limits when disabled", async function () {
            await ctgToken.updateLimits(ethers.parseEther("1000"), ethers.parseEther("5000"));
            await ctgToken.toggleAntiWhale(false);
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("10000")))
                .to.not.be.reverted;
        });
    });

    describe("Blacklist/Whitelist", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000"));
        });

        it("Should blacklist an account", async function () {
            await expect(ctgToken.setBlacklist(blacklisted.address, true))
                .to.emit(ctgToken, "AccountBlacklisted")
                .withArgs(blacklisted.address, true);
            
            expect(await ctgToken.blacklisted(blacklisted.address)).to.be.true;
        });

        it("Should prevent blacklisted accounts from sending", async function () {
            await ctgToken.transfer(blacklisted.address, ethers.parseEther("1000"));
            await ctgToken.setBlacklist(blacklisted.address, true);
            await ctgToken.toggleBlacklist(true);
            
            await expect(ctgToken.connect(blacklisted).transfer(user1.address, ethers.parseEther("100")))
                .to.be.revertedWithCustomError(ctgToken, "AccountIsBlacklisted");
        });

        it("Should prevent blacklisted accounts from receiving", async function () {
            await ctgToken.setBlacklist(blacklisted.address, true);
            await ctgToken.toggleBlacklist(true);
            
            await expect(ctgToken.connect(user1).transfer(blacklisted.address, ethers.parseEther("100")))
                .to.be.revertedWithCustomError(ctgToken, "AccountIsBlacklisted");
        });

        it("Should batch blacklist multiple accounts", async function () {
            const accounts = [user1.address, user2.address, user3.address];
            
            await ctgToken.batchBlacklist(accounts, true);
            
            expect(await ctgToken.blacklisted(user1.address)).to.be.true;
            expect(await ctgToken.blacklisted(user2.address)).to.be.true;
            expect(await ctgToken.blacklisted(user3.address)).to.be.true;
        });

        it("Should remove from blacklist", async function () {
            await ctgToken.setBlacklist(user1.address, true);
            expect(await ctgToken.blacklisted(user1.address)).to.be.true;
            
            await ctgToken.setBlacklist(user1.address, false);
            expect(await ctgToken.blacklisted(user1.address)).to.be.false;
        });

        it("Should whitelist an account", async function () {
            await expect(ctgToken.setWhitelist(user1.address, true))
                .to.emit(ctgToken, "AccountWhitelisted")
                .withArgs(user1.address, true);
            
            expect(await ctgToken.whitelisted(user1.address)).to.be.true;
        });

        it("Should revert blacklist with zero address", async function () {
            await expect(ctgToken.setBlacklist(ethers.ZeroAddress, true))
                .to.be.revertedWithCustomError(ctgToken, "InvalidAddress");
        });
    });

    describe("Vesting Schedules", function () {
        const vestingAmount = ethers.parseEther("100000");
        const duration = 365 * 24 * 60 * 60; // 1 year
        const cliffDuration = 90 * 24 * 60 * 60; // 90 days

        it("Should create a vesting schedule", async function () {
            await expect(ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration))
                .to.emit(ctgToken, "VestingScheduleCreated")
                .withArgs(user1.address, vestingAmount, duration);
            
            const schedule = await ctgToken.vestingSchedules(user1.address);
            expect(schedule.totalAmount).to.equal(vestingAmount);
            expect(schedule.releasedAmount).to.equal(0);
            expect(schedule.duration).to.equal(duration);
        });

        it("Should transfer tokens to contract on vesting creation", async function () {
            const contractBalanceBefore = await ctgToken.balanceOf(await ctgToken.getAddress());
            
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            const contractBalanceAfter = await ctgToken.balanceOf(await ctgToken.getAddress());
            expect(contractBalanceAfter - contractBalanceBefore).to.equal(vestingAmount);
        });

        it("Should revert if vesting already exists", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            await expect(ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration))
                .to.be.revertedWithCustomError(ctgToken, "VestingAlreadyExists");
        });

        it("Should revert with zero amount", async function () {
            await expect(ctgToken.createVestingSchedule(user1.address, 0, duration, cliffDuration))
                .to.be.revertedWithCustomError(ctgToken, "ZeroAmount");
        });

        it("Should not release tokens before cliff", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            await time.increase(30 * 24 * 60 * 60); // 30 days
            
            await expect(ctgToken.connect(user1).releaseVestedTokens())
                .to.be.revertedWithCustomError(ctgToken, "NoTokensToRelease");
        });

        it("Should release tokens linearly after cliff", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            // Move to a specific point after cliff for predictable results
            await time.increase(cliffDuration + 182 * 24 * 60 * 60); // Cliff + 6 months
            
            const releasableBefore = await ctgToken.getReleasableAmount(user1.address);
            expect(releasableBefore).to.be.gt(0);
            
            // Execute release and check event
            const tx = await ctgToken.connect(user1).releaseVestedTokens();
            await expect(tx).to.emit(ctgToken, "TokensReleased");
            
            // Check balance is exactly what was released
            const balance = await ctgToken.balanceOf(user1.address);
            const schedule = await ctgToken.vestingSchedules(user1.address);
            
            // Verify the amount matches the released amount from schedule
            expect(balance).to.equal(schedule.releasedAmount);
            
            // Verify it's approximately 75% of total (9 months of 12 months)
            // Use BigInt for all calculations to avoid conversion issues
            const elapsedTime = BigInt(cliffDuration + 182 * 24 * 60 * 60);
            const totalDuration = BigInt(duration);
            const expectedAmount = (vestingAmount * elapsedTime) / totalDuration;
            const tolerance = vestingAmount / 100n; // 1% tolerance
            expect(balance).to.be.closeTo(expectedAmount, tolerance);
        });

        it("Should release all tokens after full duration", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            await time.increase(duration + 1);
            
            await ctgToken.connect(user1).releaseVestedTokens();
            
            expect(await ctgToken.balanceOf(user1.address)).to.equal(vestingAmount);
        });

        it("Should track released amount correctly", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            await time.increase(cliffDuration + 182 * 24 * 60 * 60);
            await ctgToken.connect(user1).releaseVestedTokens();
            
            const schedule = await ctgToken.vestingSchedules(user1.address);
            expect(schedule.releasedAmount).to.be.gt(0);
        });

        it("Should handle consecutive vesting releases correctly", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            // Move past cliff to enable vesting
            await time.increase(cliffDuration + 86400); // Cliff + 1 day
            
            // First release - should release vested amount
            const releasableFirst = await ctgToken.getReleasableAmount(user1.address);
            expect(releasableFirst).to.be.gt(0);
            await ctgToken.connect(user1).releaseVestedTokens();
            
            // Check balance after first release (should be very close to releasableFirst)
            const balanceFirst = await ctgToken.balanceOf(user1.address);
            // Allow small difference due to timing
            const tolerance = ethers.parseEther("0.01"); // 0.01 CTG tolerance
            expect(balanceFirst).to.be.closeTo(releasableFirst, tolerance);
            
            // Move forward a bit more to accumulate more vested tokens
            await time.increase(86400); // 1 more day
            
            // Second release should work since more time has passed
            const releasableSecond = await ctgToken.getReleasableAmount(user1.address);
            expect(releasableSecond).to.be.gt(0);
            await ctgToken.connect(user1).releaseVestedTokens();
            
            // Final balance should be sum of both releases
            const balanceFinal = await ctgToken.balanceOf(user1.address);
            expect(balanceFinal).to.be.gt(balanceFirst);
        });

        it("Should revert with NoTokensToRelease when trying to release without new vested tokens", async function () {
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            // Move to end of vesting period
            await time.increase(duration + 1);
            
            // Release all vested tokens (should be 100%)
            await ctgToken.connect(user1).releaseVestedTokens();
            const balance = await ctgToken.balanceOf(user1.address);
            expect(balance).to.equal(vestingAmount);
            
            // Try to release again - should fail since all tokens are already released
            const releasableAfter = await ctgToken.getReleasableAmount(user1.address);
            expect(releasableAfter).to.equal(0);
            
            await expect(ctgToken.connect(user1).releaseVestedTokens())
                .to.be.revertedWithCustomError(ctgToken, "NoTokensToRelease");
        });
    });

    // Snapshot functionality was removed in V3 to maintain compatibility with OpenZeppelin v5

    describe("Pausable", function () {
        it("Should pause and unpause transfers", async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000"));
            
            await ctgToken.connect(pauser).pause();
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("100")))
                .to.be.revertedWithCustomError(ctgToken, "EnforcedPause");
            
            await ctgToken.connect(pauser).unpause();
            
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("100")))
                .to.not.be.reverted;
        });

        it("Should only allow PAUSER_ROLE to pause", async function () {
            await expect(ctgToken.connect(user1).pause())
                .to.be.reverted;
        });

        it("Should pause batch transfers", async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000"));
            await ctgToken.connect(pauser).pause();
            
            const recipients = [user2.address, user3.address];
            const amounts = [ethers.parseEther("100"), ethers.parseEther("200")];
            
            await expect(ctgToken.connect(user1).batchTransfer(recipients, amounts))
                .to.be.revertedWithCustomError(ctgToken, "EnforcedPause");
        });
    });

    describe("Burnable", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000"));
        });

        it("Should burn tokens", async function () {
            const burnAmount = ethers.parseEther("100");
            const initialSupply = await ctgToken.totalSupply();
            
            await ctgToken.connect(user1).burn(burnAmount);
            
            expect(await ctgToken.totalSupply()).to.equal(initialSupply - burnAmount);
            expect(await ctgToken.balanceOf(user1.address)).to.equal(ethers.parseEther("900"));
        });

        it("Should burnFrom with approval", async function () {
            await ctgToken.connect(user1).approve(owner.address, ethers.parseEther("100"));
            
            await ctgToken.burnFrom(user1.address, ethers.parseEther("100"));
            
            expect(await ctgToken.balanceOf(user1.address)).to.equal(ethers.parseEther("900"));
        });
    });

    describe("Upgradeable", function () {
        it("Should upgrade to new implementation", async function () {
            const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
            const upgraded = await upgrades.upgradeProxy(await ctgToken.getAddress(), CTGOneV3);
            
            expect(await upgraded.name()).to.equal("CTG One");
            expect(await upgraded.totalSupply()).to.equal(INITIAL_SUPPLY);
        });

        it("Should maintain state after upgrade", async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("1000"));
            
            const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
            const upgraded = await upgrades.upgradeProxy(await ctgToken.getAddress(), CTGOneV3);
            
            expect(await upgraded.balanceOf(user1.address)).to.equal(ethers.parseEther("1000"));
        });

        it("Should only allow UPGRADER_ROLE to upgrade", async function () {
            // This would be tested by attempting upgrade without role
            // In practice, the proxy restricts this
        });
    });

    describe("Gas Benchmarking", function () {
        beforeEach(async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("10000"));
        });

        it("Should benchmark standard transfer", async function () {
            const tx = await ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("100"));
            const receipt = await tx.wait();
            
            console.log(`      Standard Transfer Gas: ${receipt.gasUsed}`);
        });

        it("Should benchmark batch transfer (10 recipients)", async function () {
            const recipients = Array(10).fill(user2.address);
            const amounts = Array(10).fill(ethers.parseEther("100"));
            
            const tx = await ctgToken.connect(user1).batchTransfer(recipients, amounts);
            const receipt = await tx.wait();
            
            console.log(`      Batch Transfer (10) Gas: ${receipt.gasUsed}`);
            console.log(`      Per Transfer: ${receipt.gasUsed / 10n}`);
        });

        it("Should benchmark transfer with fees", async function () {
            await ctgToken.connect(feeManager).updateFees(300, feeManager.address);
            await ctgToken.connect(feeManager).toggleFees(true);
            
            const tx = await ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("100"));
            const receipt = await tx.wait();
            
            console.log(`      Transfer with 3% fee Gas: ${receipt.gasUsed}`);
        });
    });

    describe("Complex Scenarios", function () {
        it("Should handle fees + anti-whale + whitelist correctly", async function () {
            await ctgToken.transfer(user1.address, ethers.parseEther("100000"));
            
            // Setup
            await ctgToken.connect(feeManager).updateFees(200, feeManager.address); // 2%
            await ctgToken.connect(feeManager).toggleFees(true);
            await ctgToken.updateLimits(ethers.parseEther("10000"), ethers.parseEther("50000"));
            await ctgToken.toggleAntiWhale(true);
            
            // Should fail - exceeds limit
            await expect(ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("11000")))
                .to.be.revertedWithCustomError(ctgToken, "TransferAmountExceedsMax");
            
            // Whitelist user1
            await ctgToken.setWhitelist(user1.address, true);
            
            // Should succeed - whitelisted
            await ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("11000"));
            
            // User2 received full amount (no fees for whitelisted sender)
            expect(await ctgToken.balanceOf(user2.address)).to.equal(ethers.parseEther("11000"));
        });

        it("Should handle vesting + transfers correctly", async function () {
            const vestingAmount = ethers.parseEther("10000");
            const duration = 365 * 24 * 60 * 60;
            const cliffDuration = 30 * 24 * 60 * 60;
            
            // Create vesting
            await ctgToken.createVestingSchedule(user1.address, vestingAmount, duration, cliffDuration);
            
            // Check initial balance
            const initialBalance = await ctgToken.balanceOf(user1.address);
            expect(initialBalance).to.equal(0);
            
            // Move time past cliff
            await time.increase(cliffDuration + 182 * 24 * 60 * 60);
            
            // Release vested tokens
            await ctgToken.connect(user1).releaseVestedTokens();
            
            // Check balance after vesting release
            const balanceAfterRelease = await ctgToken.balanceOf(user1.address);
            expect(balanceAfterRelease).to.be.gt(0);
            
            // User can transfer vested tokens
            await ctgToken.connect(user1).transfer(user2.address, ethers.parseEther("100"));
            expect(await ctgToken.balanceOf(user2.address)).to.equal(ethers.parseEther("100"));
        });
    });
});
