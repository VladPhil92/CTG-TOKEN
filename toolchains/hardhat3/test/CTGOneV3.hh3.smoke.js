import { expect } from "chai";
import hre from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades";

const connection = await hre.network.create("ctgSimulated");
const { ethers } = connection;
const upgradesApi = await upgrades(hre, connection);

describe("CTGOneV3 Hardhat 3 compatibility", function () {
  it("deploys the canonical source through a UUPS proxy", async function () {
    const [owner] = await ethers.getSigners();
    const factory = await ethers.getContractFactory("CTGOneV3");
    const proxy = await upgradesApi.deployProxy(factory, [owner.address], {
      initializer: "initialize",
      kind: "uups",
    });

    await proxy.waitForDeployment();

    expect(await proxy.name()).to.equal("CTG One");
    expect(await proxy.symbol()).to.equal("CTG");
    expect(await proxy.totalSupply()).to.equal(ethers.parseEther("15980000000"));

    const proxyAddress = await proxy.getAddress();
    const implementationAddress = await upgradesApi.erc1967.getImplementationAddress(proxyAddress);

    expect(proxyAddress).to.match(/^0x[0-9a-fA-F]{40}$/);
    expect(implementationAddress).to.match(/^0x[0-9a-fA-F]{40}$/);
    expect(implementationAddress.toLowerCase()).to.not.equal(proxyAddress.toLowerCase());
  });

  it("preserves the UUPS authorization surface", async function () {
    const [owner, outsider] = await ethers.getSigners();
    const factory = await ethers.getContractFactory("CTGOneV3");
    const proxy = await upgradesApi.deployProxy(factory, [owner.address], {
      initializer: "initialize",
      kind: "uups",
    });

    await proxy.waitForDeployment();

    const upgraderRole = await proxy.UPGRADER_ROLE();
    expect(await proxy.hasRole(upgraderRole, owner.address)).to.equal(true);
    expect(await proxy.hasRole(upgraderRole, outsider.address)).to.equal(false);
  });
});
