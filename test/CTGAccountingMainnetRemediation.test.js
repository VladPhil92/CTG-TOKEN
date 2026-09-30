const { expect } = require("chai");
const { ethers, upgrades, network } = require("hardhat");

async function deployAccountingFixture() {
  const [admin, tokenCaller, oracle, recorder, outsider] = await ethers.getSigners();
  const Accounting = await ethers.getContractFactory("CTGAccounting");
  const accounting = await upgrades.deployProxy(
    Accounting,
    [tokenCaller.address, oracle.address, admin.address],
    { kind: "uups" }
  );
  await accounting.waitForDeployment();
  return { accounting, admin, tokenCaller, oracle, recorder, outsider };
}

describe("CTGAccounting mainnet remediation", function () {
  it("blocks arbitrary recordTransaction callers while keeping authorized recording operational", async function () {
    const { accounting, admin, outsider } = await deployAccountingFixture();

    await expect(
      accounting.connect(outsider).recordTransaction(
        outsider.address,
        admin.address,
        ethers.parseEther("1"),
        0,
        100000000n,
        0,
        "unauthorized"
      )
    ).to.be.reverted;

    const before = await accounting.nextTransactionId();
    await accounting.connect(admin).recordTransaction(
      admin.address,
      outsider.address,
      ethers.parseEther("1"),
      0,
      100000000n,
      0,
      "authorized"
    );
    expect(await accounting.nextTransactionId()).to.equal(before + 1n);
  });

  it("fails closed when USD oracle data is missing or stale instead of fabricating a $1 rate", async function () {
    const { accounting, tokenCaller, oracle, outsider } = await deployAccountingFixture();

    const initialId = await accounting.nextTransactionId();
    await accounting.connect(tokenCaller).autoTrackTransfer(
      tokenCaller.address,
      outsider.address,
      ethers.parseEther("1")
    );
    expect(await accounting.nextTransactionId()).to.equal(initialId);

    await accounting.connect(oracle).updateExchangeRate(0, 200000000n);
    await accounting.connect(tokenCaller).autoTrackTransfer(
      tokenCaller.address,
      outsider.address,
      ethers.parseEther("1")
    );
    expect(await accounting.nextTransactionId()).to.equal(initialId + 1n);

    await network.provider.send("evm_increaseTime", [3601]);
    await network.provider.send("evm_mine");
    await accounting.connect(tokenCaller).autoTrackTransfer(
      tokenCaller.address,
      outsider.address,
      ethers.parseEther("1")
    );
    expect(await accounting.nextTransactionId()).to.equal(initialId + 1n);
  });

  it("initializes migration-only state once and grants the configured recorder", async function () {
    const { accounting, admin, recorder } = await deployAccountingFixture();
    const recorderRole = ethers.keccak256(ethers.toUtf8Bytes("RECORDER_ROLE"));

    await accounting.connect(admin).migrateRecorderRoleAndOracleAge(recorder.address);

    expect(await accounting.maxOracleAge()).to.equal(3600n);
    expect(await accounting.hasRole(recorderRole, recorder.address)).to.equal(true);

    await expect(
      accounting.connect(admin).migrateRecorderRoleAndOracleAge(recorder.address)
    ).to.be.reverted;
  });

  it("keeps the UUPS implementation upgrade-gated by UPGRADER_ROLE", async function () {
    const { accounting, outsider } = await deployAccountingFixture();
    const Accounting = await ethers.getContractFactory("CTGAccounting");
    const candidate = await Accounting.deploy();
    await candidate.waitForDeployment();

    await expect(
      accounting.connect(outsider).upgradeToAndCall(await candidate.getAddress(), "0x")
    ).to.be.reverted;
  });
});
