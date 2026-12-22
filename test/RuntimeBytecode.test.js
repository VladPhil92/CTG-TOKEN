const { expect } = require("chai");
const { ethers } = require("hardhat");
const { expectedRuntimeBytecode } = require("../scripts/governance/runtime-bytecode");

describe("UUPS implementation runtime bytecode comparison", function () {
  it("matches the deployed CTGAccounting implementation exactly", async function () {
    const Accounting = await ethers.getContractFactory("CTGAccounting");
    const implementation = await Accounting.deploy();
    await implementation.waitForDeployment();
    const address = await implementation.getAddress();

    expect(await expectedRuntimeBytecode("CTGAccounting", address)).to.equal(await ethers.provider.getCode(address));
  });

  it("does not match code deployed at a different address", async function () {
    const Accounting = await ethers.getContractFactory("CTGAccounting");
    const implementation = await Accounting.deploy();
    await implementation.waitForDeployment();
    const code = await ethers.provider.getCode(await implementation.getAddress());

    expect(await expectedRuntimeBytecode("CTGAccounting", "0x1111111111111111111111111111111111111111"))
      .to.not.equal(code);
  });
});
