const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CTGOneV3Remediation - upgrade candidate", function () {
    let tokenV3;
    let owner;
    let beneficiary;
    let feeCollector;
    let user1;
    let user2;

    const UPGRADER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE"));

    beforeEach(async function () {
        [owner, beneficiary, feeCollector, user1, user2] = await ethers.getSigners();

        const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
        tokenV3 = await upgrades.deployProxy(CTGOneV3, [owner.address], {
            initializer: "initialize",
            kind: "uups",
        });
        await tokenV3.waitForDeployment();
    });

    async function upgradeCandidate() {
        const Candidate = await ethers.getContractFactory("CTGOneV3Remediation");
        await upgrades.validateUpgrade(await tokenV3.getAddress(), Candidate, { kind: "uups" });
        const upgraded = await upgrades.upgradeProxy(await tokenV3.getAddress(), Candidate, {
            kind: "uups",
        });
        await upgraded.waitForDeployment();
        return upgraded;
    }

    it("passes OpenZeppelin storage-layout validation and preserves V3 state", async function () {
        const maxTx = ethers.parseEther("12345");
        const maxWallet = ethers.parseEther("98765");
        const userBalance = ethers.parseEther("5000");

        await tokenV3.transfer(user1.address, userBalance);
        await tokenV3.updateFees(375, feeCollector.address);
        await tokenV3.toggleFees(true);
        await tokenV3.updateLimits(maxTx, maxWallet);
        await tokenV3.toggleAntiWhale(true);
        await tokenV3.setWhitelist(user1.address, true);
        await tokenV3.setBlacklist(user2.address, true);
        await tokenV3.toggleBlacklist(true);
        await tokenV3.setAccountingContract(user2.address);

        const supplyBefore = await tokenV3.totalSupply();
        const ownerBalanceBefore = await tokenV3.balanceOf(owner.address);

        const candidate = await upgradeCandidate();

        expect(await candidate.implementationVersion()).to.equal("CTGOneV3Remediation-1");
        expect(await candidate.totalSupply()).to.equal(supplyBefore);
        expect(await candidate.balanceOf(owner.address)).to.equal(ownerBalanceBefore);
        expect(await candidate.balanceOf(user1.address)).to.equal(userBalance);
        expect(await candidate.transferFeePercentage()).to.equal(375);
        expect(await candidate.feeRecipient()).to.equal(feeCollector.address);
        expect(await candidate.feesEnabled()).to.be.true;
        expect(await candidate.maxTransactionAmount()).to.equal(maxTx);
        expect(await candidate.maxWalletAmount()).to.equal(maxWallet);
        expect(await candidate.antiWhaleEnabled()).to.be.true;
        expect(await candidate.whitelisted(user1.address)).to.be.true;
        expect(await candidate.blacklisted(user2.address)).to.be.true;
        expect(await candidate.blacklistEnabled()).to.be.true;
        expect(await candidate.accountingContract()).to.equal(user2.address);
        expect(await candidate.hasRole(UPGRADER_ROLE, owner.address)).to.be.true;
    });

    it("rejects address(0) in batchBlacklist atomically", async function () {
        const candidate = await upgradeCandidate();

        await expect(
            candidate.batchBlacklist([user1.address, ethers.ZeroAddress, user2.address], true)
        ).to.be.revertedWithCustomError(candidate, "InvalidAddress");

        expect(await candidate.blacklisted(user1.address)).to.be.false;
        expect(await candidate.blacklisted(user2.address)).to.be.false;
    });

    it("restores burn availability even if legacy V3 blacklisted address(0)", async function () {
        const burnAmount = ethers.parseEther("10");

        await tokenV3.batchBlacklist([ethers.ZeroAddress], true);
        await tokenV3.toggleBlacklist(true);

        await expect(tokenV3.burn(burnAmount)).to.be.revertedWithCustomError(
            tokenV3,
            "AccountIsBlacklisted"
        );

        const supplyBefore = await tokenV3.totalSupply();
        const candidate = await upgradeCandidate();

        expect(await candidate.blacklisted(ethers.ZeroAddress)).to.be.true;
        await expect(candidate.burn(burnAmount)).to.not.be.reverted;
        expect(await candidate.totalSupply()).to.equal(supplyBefore - burnAmount);
    });

    it("makes new vesting funding and release fee-neutral and anti-whale neutral", async function () {
        const candidate = await upgradeCandidate();
        const vestingAmount = ethers.parseEther("100000");
        const duration = 30 * 24 * 60 * 60;

        await candidate.updateFees(960, feeCollector.address);
        await candidate.toggleFees(true);
        await candidate.updateLimits(ethers.parseEther("100"), ethers.parseEther("1000"));
        await candidate.toggleAntiWhale(true);

        const escrow = await candidate.getAddress();
        const escrowBefore = await candidate.balanceOf(escrow);
        const feeBefore = await candidate.balanceOf(feeCollector.address);

        await candidate.createVestingSchedule(beneficiary.address, vestingAmount, duration, 0);

        expect(await candidate.balanceOf(escrow)).to.equal(escrowBefore + vestingAmount);
        expect(await candidate.balanceOf(feeCollector.address)).to.equal(feeBefore);

        await time.increase(duration + 1);
        const beneficiaryBefore = await candidate.balanceOf(beneficiary.address);

        await candidate.connect(beneficiary).releaseVestedTokens();

        expect(await candidate.balanceOf(beneficiary.address)).to.equal(
            beneficiaryBefore + vestingAmount
        );
        expect(await candidate.balanceOf(feeCollector.address)).to.equal(feeBefore);

        const schedule = await candidate.vestingSchedules(beneficiary.address);
        expect(schedule.releasedAmount).to.equal(vestingAmount);
    });

    it("provides a deterministic recovery path for legacy fee-underfunded vesting", async function () {
        const vestingAmount = ethers.parseEther("50000");
        const feeBps = 500n;
        const duration = 7 * 24 * 60 * 60;
        const expectedLegacyFee = (vestingAmount * feeBps) / 10000n;

        await tokenV3.updateFees(feeBps, feeCollector.address);
        await tokenV3.toggleFees(true);
        await tokenV3.createVestingSchedule(beneficiary.address, vestingAmount, duration, 0);

        const proxyAddress = await tokenV3.getAddress();
        expect(await tokenV3.balanceOf(proxyAddress)).to.equal(vestingAmount - expectedLegacyFee);

        const candidate = await upgradeCandidate();
        await time.increase(duration + 1);

        await expect(
            candidate.connect(beneficiary).releaseVestedTokens()
        ).to.be.revertedWithCustomError(candidate, "InsufficientBalance");

        const feeCollectorBeforeTopUp = await candidate.balanceOf(feeCollector.address);
        await candidate.transfer(proxyAddress, expectedLegacyFee);

        expect(await candidate.balanceOf(proxyAddress)).to.equal(vestingAmount);
        expect(await candidate.balanceOf(feeCollector.address)).to.equal(feeCollectorBeforeTopUp);

        await candidate.connect(beneficiary).releaseVestedTokens();

        expect(await candidate.balanceOf(beneficiary.address)).to.equal(vestingAmount);
        expect(await candidate.balanceOf(proxyAddress)).to.equal(0);
        expect(await candidate.balanceOf(feeCollector.address)).to.equal(feeCollectorBeforeTopUp);
    });
});
