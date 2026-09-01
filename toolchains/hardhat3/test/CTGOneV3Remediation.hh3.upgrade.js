import { expect } from "chai";
import hre from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades";

const connection = await hre.network.create("ctgSimulated");
const { ethers } = connection;
const upgradesApi = await upgrades(hre, connection);

async function deployV3() {
  const [owner, beneficiary, feeCollector, user1, user2, outsider] = await ethers.getSigners();
  const factory = await ethers.getContractFactory("CTGOneV3");
  const token = await upgradesApi.deployProxy(factory, [owner.address], {
    initializer: "initialize",
    kind: "uups",
  });
  await token.waitForDeployment();
  return { token, owner, beneficiary, feeCollector, user1, user2, outsider };
}

async function validateAndUpgrade(token) {
  const candidateFactory = await ethers.getContractFactory("CTGOneV3Remediation");
  const proxyAddress = await token.getAddress();
  await upgradesApi.validateUpgrade(proxyAddress, candidateFactory, { kind: "uups" });
  const upgraded = await upgradesApi.upgradeProxy(proxyAddress, candidateFactory, { kind: "uups" });
  await upgraded.waitForDeployment();
  return upgraded;
}

describe("CTGOneV3Remediation Hardhat 3 UUPS parity", function () {
  it("passes validateUpgrade and preserves canonical V3 state", async function () {
    const { token, owner, feeCollector, user1, user2 } = await deployV3();
    const maxTx = ethers.parseEther("12345");
    const maxWallet = ethers.parseEther("98765");
    const userBalance = ethers.parseEther("5000");

    await token.transfer(user1.address, userBalance);
    await token.updateFees(375, feeCollector.address);
    await token.toggleFees(true);
    await token.updateLimits(maxTx, maxWallet);
    await token.toggleAntiWhale(true);
    await token.setWhitelist(user1.address, true);
    await token.setBlacklist(user2.address, true);
    await token.toggleBlacklist(true);
    await token.setAccountingContract(user2.address);

    const supplyBefore = await token.totalSupply();
    const ownerBalanceBefore = await token.balanceOf(owner.address);
    const implementationBefore = await upgradesApi.erc1967.getImplementationAddress(
      await token.getAddress()
    );

    const candidate = await validateAndUpgrade(token);
    const implementationAfter = await upgradesApi.erc1967.getImplementationAddress(
      await candidate.getAddress()
    );

    expect(implementationAfter.toLowerCase()).to.not.equal(implementationBefore.toLowerCase());
    expect(await candidate.implementationVersion()).to.equal("CTGOneV3Remediation-1");
    expect(await candidate.totalSupply()).to.equal(supplyBefore);
    expect(await candidate.balanceOf(owner.address)).to.equal(ownerBalanceBefore);
    expect(await candidate.balanceOf(user1.address)).to.equal(userBalance);
    expect(await candidate.transferFeePercentage()).to.equal(375n);
    expect(await candidate.feeRecipient()).to.equal(feeCollector.address);
    expect(await candidate.feesEnabled()).to.equal(true);
    expect(await candidate.maxTransactionAmount()).to.equal(maxTx);
    expect(await candidate.maxWalletAmount()).to.equal(maxWallet);
    expect(await candidate.antiWhaleEnabled()).to.equal(true);
    expect(await candidate.whitelisted(user1.address)).to.equal(true);
    expect(await candidate.blacklisted(user2.address)).to.equal(true);
    expect(await candidate.blacklistEnabled()).to.equal(true);
    expect(await candidate.accountingContract()).to.equal(user2.address);
    expect(await candidate.hasRole(await candidate.UPGRADER_ROLE(), owner.address)).to.equal(true);
  });

  it("preserves atomic blacklist validation introduced by remediation", async function () {
    const { token, user1, user2 } = await deployV3();
    const candidate = await validateAndUpgrade(token);

    await expect(
      candidate.batchBlacklist([user1.address, ethers.ZeroAddress, user2.address], true)
    ).to.be.revertedWithCustomError(candidate, "InvalidAddress");

    expect(await candidate.blacklisted(user1.address)).to.equal(false);
    expect(await candidate.blacklisted(user2.address)).to.equal(false);
  });

  it("restores burn semantics when legacy V3 blacklisted address zero", async function () {
    const { token } = await deployV3();
    const burnAmount = ethers.parseEther("10");

    await token.batchBlacklist([ethers.ZeroAddress], true);
    await token.toggleBlacklist(true);
    await expect(token.burn(burnAmount)).to.be.revertedWithCustomError(
      token,
      "AccountIsBlacklisted"
    );

    const supplyBefore = await token.totalSupply();
    const candidate = await validateAndUpgrade(token);

    expect(await candidate.blacklisted(ethers.ZeroAddress)).to.equal(true);
    await candidate.burn(burnAmount);
    expect(await candidate.totalSupply()).to.equal(supplyBefore - burnAmount);
  });

  it("keeps the proxy address stable across the UUPS implementation change", async function () {
    const { token } = await deployV3();
    const proxyBefore = await token.getAddress();
    const candidate = await validateAndUpgrade(token);
    expect(await candidate.getAddress()).to.equal(proxyBefore);
  });
});
