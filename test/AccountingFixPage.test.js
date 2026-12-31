const { expect } = require("chai");
const { ethers, artifacts } = require("hardhat");
const registry = require("../deployments/polygon-mainnet.json");
const data = require("../frontend/governance/accounting-bytecode");
const page = require("../frontend/governance/accounting");

describe("Accounting fix signing page", function () {
    it("deploys exactly the compiled CTGAccounting", async function () {
        const artifact = await artifacts.readArtifact("CTGAccounting");
        expect(data.bytecode).to.equal(artifact.bytecode);
        expect(data.deployedBytecode).to.equal(artifact.deployedBytecode);
    });

    it("recognises the runtime code of a real deployment", async function () {
        const factory = await ethers.getContractFactory("CTGAccounting");
        const implementation = await factory.deploy();
        await implementation.waitForDeployment();
        const address = await implementation.getAddress();
        const code = await ethers.provider.getCode(address);
        expect(page.expectedRuntime(address).toLowerCase()).to.equal(code.toLowerCase());
    });

    it("targets the registered proxy, implementation and deployer", function () {
        const entry = registry.ecosystem.CTGAccounting;
        expect(page.ACTORS.proxy.toLowerCase()).to.equal(entry.proxy.toLowerCase());
        expect(page.ACTORS.oldImplementation.toLowerCase()).to.equal(entry.implementation.toLowerCase());
        expect(page.ACTORS.deployer.toLowerCase()).to.equal(registry.deployment.deployer.toLowerCase());
    });
});
