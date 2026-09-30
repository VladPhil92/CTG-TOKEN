import { expect } from "chai";
import hre from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades";
import {
  EXPECTED_TIMELOCK_DELAY,
  ROLE_NAMES,
  buildBatch,
  roleAction,
} from "../scripts/governance-model.mjs";

const connection = await hre.network.create("ctgSimulated");
const { ethers } = connection;
const upgradesApi = await upgrades(hre, connection);

async function advanceDelay() {
  await ethers.provider.send("evm_increaseTime", [EXPECTED_TIMELOCK_DELAY + 1]);
  await ethers.provider.send("evm_mine", []);
}

async function executePlannedBatch(signer, batch) {
  const scheduleTx = await signer.sendTransaction({ to: batch.schedule.to, data: batch.schedule.data, value: 0n });
  await scheduleTx.wait();
  await advanceDelay();
  const executeTx = await signer.sendTransaction({ to: batch.execute.to, data: batch.execute.data, value: 0n });
  await executeTx.wait();
}

describe("Hardhat 3 governed UUPS upgrade simulation", function () {
  it("migrates UPGRADER_ROLE to Timelock and upgrades only through scheduled calldata", async function () {
    const [deployer, safe, user] = await ethers.getSigners();

    const tokenFactory = await ethers.getContractFactory("CTGOneV3");
    const token = await upgradesApi.deployProxy(tokenFactory, [deployer.address], {
      initializer: "initialize",
      kind: "uups",
    });
    await token.waitForDeployment();
    const proxy = await token.getAddress();

    const timelockFactory = await ethers.getContractFactory("CTGOneGovernance");
    const timelock = await timelockFactory.deploy(
      EXPECTED_TIMELOCK_DELAY,
      [safe.address],
      [safe.address],
      deployer.address
    );
    await timelock.waitForDeployment();
    const timelockAddress = await timelock.getAddress();

    const adminRole = await token.DEFAULT_ADMIN_ROLE();
    const upgraderRole = await token.UPGRADER_ROLE();
    await (await token.grantRole(adminRole, timelockAddress)).wait();

    const preservedBalance = ethers.parseEther("2500");
    await (await token.transfer(user.address, preservedBalance)).wait();
    const supplyBefore = await token.totalSupply();
    const implementationBefore = await upgradesApi.erc1967.getImplementationAddress(proxy);

    const roleBatch = buildBatch(
      timelockAddress,
      [
        roleAction(proxy, "grantRole", ROLE_NAMES.UPGRADER_ROLE, timelockAddress, "CTGOneV3: grant Timelock UPGRADER_ROLE"),
        roleAction(proxy, "revokeRole", ROLE_NAMES.UPGRADER_ROLE, deployer.address, "CTGOneV3: revoke deployer UPGRADER_ROLE"),
      ],
      `CTG_HH3_GOVERNED_UPGRADE_ROLE_CUTOVER:${proxy.toLowerCase()}`
    );
    await executePlannedBatch(safe, roleBatch);

    expect(await token.hasRole(upgraderRole, timelockAddress)).to.equal(true);
    expect(await token.hasRole(upgraderRole, deployer.address)).to.equal(false);

    const candidateFactory = await ethers.getContractFactory("CTGOneV3Remediation");
    await upgradesApi.validateUpgrade(proxy, candidateFactory, { kind: "uups" });
    const candidateImplementation = await candidateFactory.deploy();
    await candidateImplementation.waitForDeployment();
    const candidateAddress = await candidateImplementation.getAddress();

    await expect(token.connect(deployer).upgradeToAndCall(candidateAddress, "0x")).to.be.revert(ethers);

    const upgradeData = token.interface.encodeFunctionData("upgradeToAndCall", [candidateAddress, "0x"]);
    const upgradeBatch = buildBatch(
      timelockAddress,
      [{
        label: "CTGOne: upgrade canonical proxy to CTGOneV3Remediation",
        target: proxy,
        method: "upgradeToAndCall",
        implementation: candidateAddress,
        migrationData: "0x",
        data: upgradeData,
      }],
      `CTG_TOKEN_REMEDIATION_V1:137:${proxy.toLowerCase()}:${candidateAddress.toLowerCase()}`
    );

    const onchainOperationId = await timelock.hashOperationBatch(
      [proxy],
      [0n],
      [upgradeData],
      upgradeBatch.predecessor,
      upgradeBatch.salt
    );
    expect(onchainOperationId).to.equal(upgradeBatch.operationId);

    await executePlannedBatch(safe, upgradeBatch);

    const implementationAfter = await upgradesApi.erc1967.getImplementationAddress(proxy);
    expect(implementationAfter.toLowerCase()).to.equal(candidateAddress.toLowerCase());
    expect(implementationAfter.toLowerCase()).to.not.equal(implementationBefore.toLowerCase());

    const upgraded = await ethers.getContractAt("CTGOneV3Remediation", proxy);
    expect(await upgraded.implementationVersion()).to.equal("CTGOneV3Remediation-1");
    expect(await upgraded.totalSupply()).to.equal(supplyBefore);
    expect(await upgraded.balanceOf(user.address)).to.equal(preservedBalance);
    expect(await upgraded.hasRole(upgraderRole, timelockAddress)).to.equal(true);
    expect(await upgraded.hasRole(upgraderRole, deployer.address)).to.equal(false);
  });
});
