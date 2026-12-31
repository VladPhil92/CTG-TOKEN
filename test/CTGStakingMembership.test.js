const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const ctg = (n) => ethers.parseEther(String(n));
const DAY = 86400;

describe("CTGStakingMembership upgrade", function () {
    let token, staking, deployed, owner, member, other;

    beforeEach(async function () {
        [owner, member, other] = await ethers.getSigners();

        const Token = await ethers.getContractFactory("CTGOneV3");
        token = await upgrades.deployProxy(Token, [owner.address], { kind: "uups" });

        // Start from the code that is live today, with the same two pools.
        const Old = await ethers.getContractFactory("CTGStakingDeployed");
        deployed = await upgrades.deployProxy(
            Old,
            [await token.getAddress(), other.address, owner.address],
            { kind: "uups" }
        );
        await deployed.createPool("Flexible Staking", 0, ctg(1_000_000), 500, ctg(100), ctg(100_000), 0, 0, 0, 0);
        await deployed.createPool("30-Day Locked", 1, ctg(500_000), 800, ctg(500), ctg(50_000), 30 * DAY, 0, 0, 0);

        await token.transfer(member.address, ctg(20_000));
        await token.connect(member).approve(await deployed.getAddress(), ctg(20_000));
        await deployed.connect(member).stake(2, ctg(10_000)); // stake 1, made before the upgrade
    });

    async function upgrade() {
        const Membership = await ethers.getContractFactory("CTGStakingMembership");
        staking = await upgrades.upgradeProxy(await deployed.getAddress(), Membership, {
            call: "initializeMembership",
        });
    }

    it("keeps positions and benefits, and removes yield and penalties", async function () {
        await upgrade();
        const position = await staking.getStakeInfo(member.address, 1);
        expect(position.amount).to.equal(ctg(10_000));
        expect(await staking.totalValueLocked()).to.equal(ctg(10_000));
        expect(await staking.getDiscountPercentage(member.address)).to.equal(500);
        expect((await staking.getPool(1)).baseAPY).to.equal(0);
        expect((await staking.getPool(2)).baseAPY).to.equal(0);
        expect(await staking.emergencyWithdrawPenalty()).to.equal(0);
        expect(await staking.earlyWithdrawPenalty()).to.equal(0);

        await time.increase(365 * DAY);
        expect(await staking.calculateRewards(member.address, 1)).to.equal(0);
        expect(await staking.getTotalRewards(member.address)).to.equal(0);
        await expect(staking.connect(member).claimRewards(1)).to.be.revertedWithCustomError(staking, "YieldDisabled");
        await expect(staking.connect(member).compound(1)).to.be.revertedWithCustomError(staking, "YieldDisabled");
    });

    for (const method of ["unstake", "emergencyUnstake"]) {
        it(`${method} respects the lock and returns exactly what was locked`, async function () {
            await upgrade();
            await expect(staking.connect(member)[method](1)).to.be.revertedWithCustomError(staking, "LockPeriodActive");
            await time.increase(31 * DAY);
            await staking.connect(member)[method](1);
            expect(await token.balanceOf(member.address)).to.equal(ctg(20_000));
            expect(await staking.totalValueLocked()).to.equal(0);
            expect(await staking.getDiscountPercentage(member.address)).to.equal(0);
            await expect(staking.connect(member)[method](1)).to.be.revertedWithCustomError(staking, "NotStaked");
        });
    }

    it("does not allow yield to be configured again", async function () {
        await upgrade();
        const disabled = "YieldDisabled";
        await expect(staking.updatePoolAPY(1, 500)).to.be.revertedWithCustomError(staking, disabled);
        await expect(staking.updateSeasonalBonus(1, 100)).to.be.revertedWithCustomError(staking, disabled);
        await expect(staking.updateDestinationBonus(1, 100)).to.be.revertedWithCustomError(staking, disabled);
        await expect(
            staking.createPool("x", 0, ctg(1000), 1, ctg(1), ctg(10), 0, 0, 0, 0)
        ).to.be.revertedWithCustomError(staking, disabled);
        await expect(staking.updatePenalties(1, 0)).to.be.revertedWithCustomError(staking, "InvalidAmount");
    });

    it("never lets the admin withdraw members' locked CTG", async function () {
        await upgrade();
        const address = await staking.getAddress();
        const tokenAddress = await token.getAddress();
        await expect(staking.emergencyWithdrawToken(tokenAddress, 1)).to.be.revertedWithCustomError(
            staking,
            "InsufficientSurplus"
        );
        await token.transfer(address, ctg(5));
        await staking.emergencyWithdrawToken(tokenAddress, ctg(5));
        expect(await token.balanceOf(address)).to.equal(ctg(10_000));
    });

    it("runs the cleanup only once and only for the upgrader", async function () {
        await upgrade();
        await expect(staking.initializeMembership()).to.be.reverted;
    });
});
