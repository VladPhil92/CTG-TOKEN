import { expect } from "chai";
import hre from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades";

const connection = await hre.network.create("ctgSimulated");
const { ethers } = connection;
const upgradesApi = await upgrades(hre, connection);

const INITIAL_SUPPLY = ethers.parseEther("15980000000");
const UINT128_MAX = (1n << 128n) - 1n;

async function deployToken() {
  const [owner, pauser, feeManager, user1, user2, user3] = await ethers.getSigners();
  const factory = await ethers.getContractFactory("CTGOneV3");
  const token = await upgradesApi.deployProxy(factory, [owner.address], {
    initializer: "initialize",
    kind: "uups",
  });
  await token.waitForDeployment();
  return { token, owner, pauser, feeManager, user1, user2, user3 };
}

describe("CTGOneV3 Hardhat 3 behavioral parity", function () {
  it("preserves canonical initialization and packed defaults", async function () {
    const { token, owner } = await deployToken();

    expect(await token.name()).to.equal("CTG One");
    expect(await token.symbol()).to.equal("CTG");
    expect(await token.decimals()).to.equal(18n);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
    expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
    expect(await token.maxTransactionAmount()).to.equal(UINT128_MAX);
    expect(await token.maxWalletAmount()).to.equal(UINT128_MAX);
    expect(await token.feeRecipient()).to.equal(owner.address);
    expect(await token.feesEnabled()).to.equal(false);
    expect(await token.antiWhaleEnabled()).to.equal(false);
    expect(await token.blacklistEnabled()).to.equal(false);
  });

  it("preserves the AccessControl authorization surface", async function () {
    const { token, owner, pauser, feeManager, user1 } = await deployToken();
    const defaultAdmin = ethers.ZeroHash;
    const pauserRole = await token.PAUSER_ROLE();
    const upgraderRole = await token.UPGRADER_ROLE();
    const feeManagerRole = await token.FEE_MANAGER_ROLE();

    expect(await token.hasRole(defaultAdmin, owner.address)).to.equal(true);
    expect(await token.hasRole(pauserRole, owner.address)).to.equal(true);
    expect(await token.hasRole(upgraderRole, owner.address)).to.equal(true);
    expect(await token.hasRole(feeManagerRole, owner.address)).to.equal(true);
    expect(await token.hasRole(upgraderRole, user1.address)).to.equal(false);

    await token.grantRole(pauserRole, pauser.address);
    await token.grantRole(feeManagerRole, feeManager.address);
    expect(await token.hasRole(pauserRole, pauser.address)).to.equal(true);
    expect(await token.hasRole(feeManagerRole, feeManager.address)).to.equal(true);
  });

  it("preserves batch transfer and allowance behavior", async function () {
    const { token, owner, user1, user2, user3 } = await deployToken();
    await token.transfer(user1.address, ethers.parseEther("10000"));

    await token
      .connect(user1)
      .batchTransfer(
        [user2.address, user3.address],
        [ethers.parseEther("1000"), ethers.parseEther("2000")]
      );

    expect(await token.balanceOf(user2.address)).to.equal(ethers.parseEther("1000"));
    expect(await token.balanceOf(user3.address)).to.equal(ethers.parseEther("2000"));

    await token.connect(user1).approve(owner.address, ethers.parseEther("1500"));
    await token.batchTransferFrom(
      [user1.address, user1.address],
      [user2.address, user3.address],
      [ethers.parseEther("500"), ethers.parseEther("1000")]
    );

    expect(await token.balanceOf(user2.address)).to.equal(ethers.parseEther("1500"));
    expect(await token.balanceOf(user3.address)).to.equal(ethers.parseEther("3000"));
    expect(await token.allowance(user1.address, owner.address)).to.equal(0n);
  });

  it("preserves fee accounting and whitelist exemptions", async function () {
    const { token, feeManager, user1, user2 } = await deployToken();
    const feeManagerRole = await token.FEE_MANAGER_ROLE();

    await token.grantRole(feeManagerRole, feeManager.address);
    await token.transfer(user1.address, ethers.parseEther("10000"));
    await token.connect(feeManager).updateFees(300, feeManager.address);
    await token.connect(feeManager).toggleFees(true);

    const amount = ethers.parseEther("1000");
    const fee = (amount * 300n) / 10000n;
    await token.connect(user1).transfer(user2.address, amount);

    expect(await token.balanceOf(user2.address)).to.equal(amount - fee);
    expect(await token.balanceOf(feeManager.address)).to.equal(fee);

    await token.setWhitelist(user1.address, true);
    const before = await token.balanceOf(user2.address);
    await token.connect(user1).transfer(user2.address, amount);
    expect(await token.balanceOf(user2.address)).to.equal(before + amount);
  });

  it("preserves anti-whale and blacklist enforcement", async function () {
    const { token, user1, user2 } = await deployToken();
    await token.transfer(user1.address, ethers.parseEther("10000"));
    await token.updateLimits(ethers.parseEther("1000"), ethers.parseEther("5000"));
    await token.toggleAntiWhale(true);

    await expect(
      token.connect(user1).transfer(user2.address, ethers.parseEther("1001"))
    ).to.be.revertedWithCustomError(token, "TransferAmountExceedsMax");

    await token.toggleAntiWhale(false);
    await token.setBlacklist(user2.address, true);
    await token.toggleBlacklist(true);

    await expect(
      token.connect(user1).transfer(user2.address, ethers.parseEther("1"))
    ).to.be.revertedWithCustomError(token, "AccountIsBlacklisted");
  });

  it("preserves pause and unpause enforcement", async function () {
    const { token, pauser, user1, user2 } = await deployToken();
    const pauserRole = await token.PAUSER_ROLE();

    await token.grantRole(pauserRole, pauser.address);
    await token.transfer(user1.address, ethers.parseEther("1000"));
    await token.connect(pauser).pause();

    await expect(
      token.connect(user1).transfer(user2.address, ethers.parseEther("10"))
    ).to.be.revertedWithCustomError(token, "EnforcedPause");

    await expect(
      token.connect(user1).batchTransfer([user2.address], [ethers.parseEther("10")])
    ).to.be.revertedWithCustomError(token, "EnforcedPause");

    await token.connect(pauser).unpause();
    await token.connect(user1).transfer(user2.address, ethers.parseEther("10"));
    expect(await token.balanceOf(user2.address)).to.equal(ethers.parseEther("10"));
  });

  it("preserves burn and burnFrom supply semantics", async function () {
    const { token, owner, user1 } = await deployToken();
    await token.transfer(user1.address, ethers.parseEther("1000"));
    const supplyBefore = await token.totalSupply();

    await token.connect(user1).burn(ethers.parseEther("100"));
    expect(await token.balanceOf(user1.address)).to.equal(ethers.parseEther("900"));
    expect(await token.totalSupply()).to.equal(supplyBefore - ethers.parseEther("100"));

    await token.connect(user1).approve(owner.address, ethers.parseEther("100"));
    await token.burnFrom(user1.address, ethers.parseEther("100"));
    expect(await token.balanceOf(user1.address)).to.equal(ethers.parseEther("800"));
    expect(await token.totalSupply()).to.equal(supplyBefore - ethers.parseEther("200"));
  });

  it("preserves vesting schedule state semantics", async function () {
    const { token, user1 } = await deployToken();
    const amount = ethers.parseEther("5000");
    const duration = 30 * 24 * 60 * 60;
    const cliff = 7 * 24 * 60 * 60;

    await token.createVestingSchedule(user1.address, amount, duration, cliff);
    const schedule = await token.vestingSchedules(user1.address);

    expect(schedule.totalAmount).to.equal(amount);
    expect(schedule.releasedAmount).to.equal(0n);
    expect(schedule.duration).to.equal(BigInt(duration));
    expect(schedule.cliffDuration).to.equal(BigInt(cliff));
    expect(await token.balanceOf(await token.getAddress())).to.equal(amount);
    expect(await token.getReleasableAmount(user1.address)).to.equal(0n);
  });
});
