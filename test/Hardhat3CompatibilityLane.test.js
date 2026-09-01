const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

describe("Hardhat 3 compatibility lane", function () {
  it("pins a modern Hardhat/OpenZeppelin stack without replacing production", function () {
    const rootPackage = JSON.parse(read("package.json"));
    const lanePackage = JSON.parse(read("toolchains/hardhat3/package.json"));

    expect(rootPackage.devDependencies.hardhat).to.match(/^\^2\./);
    expect(rootPackage.devDependencies["@openzeppelin/hardhat-upgrades"]).to.match(/^\^3\./);

    expect(lanePackage.type).to.equal("module");
    expect(lanePackage.engines.node).to.equal(">=22.10.0 <25");
    expect(lanePackage.devDependencies.hardhat).to.equal("3.15.0");
    expect(lanePackage.devDependencies["@openzeppelin/hardhat-upgrades"]).to.equal("4.1.0");
    expect(lanePackage.devDependencies["@nomicfoundation/hardhat-toolbox-mocha-ethers"]).to.equal("3.0.7");
    expect(lanePackage.devDependencies["@openzeppelin/contracts"]).to.equal("5.4.0");
    expect(lanePackage.devDependencies["@openzeppelin/contracts-upgradeable"]).to.equal("5.4.0");
  });

  it("keeps the Hardhat 3 lane simulation-only", function () {
    const config = read("toolchains/hardhat3/hardhat.config.js");

    expect(config).to.include("defineConfig");
    expect(config).to.include('type: "edr-simulated"');
    expect(config).to.not.include('type: "http"');
    expect(config).to.not.include("PRIVATE_KEY");
    expect(config).to.not.include("POLYGON_RPC_URL");
    expect(config).to.not.include("chainId: 137");
  });

  it("uses the explicit Hardhat 3 OpenZeppelin connection model", function () {
    const smoke = read("toolchains/hardhat3/test/CTGOneV3.hh3.smoke.js");
    const remediation = read("toolchains/hardhat3/test/CTGOneV3Remediation.hh3.upgrade.js");

    expect(smoke).to.include('hre.network.create("ctgSimulated")');
    expect(smoke).to.include("upgrades(hre, connection)");
    expect(smoke).to.include('kind: "uups"');
    expect(smoke).to.not.include("hre.upgrades");
    expect(remediation).to.include("validateUpgrade");
    expect(remediation).to.include("upgradeProxy");
    expect(remediation).to.include("getImplementationAddress");
  });

  it("ports the canonical token behavior into the Hardhat 3 lane", function () {
    const parity = read("toolchains/hardhat3/test/CTGOneV3.hh3.parity.js");

    expect(parity).to.include("15980000000");
    expect(parity).to.include("batchTransfer");
    expect(parity).to.include("toggleFees");
    expect(parity).to.include("toggleAntiWhale");
    expect(parity).to.include("toggleBlacklist");
    expect(parity).to.include("createVestingSchedule");
  });

  it("emits and compares storage layouts across both toolchains", function () {
    const rootConfig = read("hardhat.config.js");
    const hh3Config = read("toolchains/hardhat3/hardhat.config.js");
    const comparator = read("scripts/tooling/compare-storage-layouts.js");
    const rootPackage = JSON.parse(read("package.json"));

    expect(rootConfig).to.include('"storageLayout"');
    expect(hh3Config).to.include('"storageLayout"');
    expect(comparator).to.include("CTGOneV3Remediation");
    expect(comparator).to.include('createHash("sha256")');
    expect(comparator).to.include("Cross-toolchain storage parity passed");
    expect(rootPackage.scripts["hardhat3:storage-parity"]).to.equal(
      "node scripts/tooling/compare-storage-layouts.js"
    );
  });

  it("generates a byte-identical Solidity mirror instead of maintaining duplicate source", function () {
    const syncScript = read("toolchains/hardhat3/scripts/sync-contracts.mjs");
    const ignore = read("toolchains/hardhat3/.gitignore");

    expect(syncScript).to.include('createHash("sha256")');
    expect(syncScript).to.include('path.join(repositoryRoot, "contracts")');
    expect(syncScript).to.include("sourceHash !== mirroredHash");
    expect(ignore).to.match(/^contracts\/$/m);
    expect(ignore).to.match(/^\.source-manifest\.json$/m);
  });

  it("requires root plus Hardhat 3 before parity can be certified", function () {
    const runner = read("scripts/runner/verify-phase.js");
    const workflow = read(".github/workflows/self-hosted-verification.yml");

    expect(runner).to.include('parity requires both root and hardhat3 phases');
    expect(workflow).to.include("Verify cross-toolchain storage parity");
    expect(workflow).to.include("artifacts/toolchain-storage-parity.json");
    expect(workflow).to.include("runs-on: [self-hosted, linux, x64, ctg-token]");
  });
});
