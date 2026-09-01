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

  it("keeps the simulation lane isolated from live networks", function () {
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

  it("ports canonical token behavior into Hardhat 3", function () {
    const parity = read("toolchains/hardhat3/test/CTGOneV3.hh3.parity.js");
    for (const marker of [
      "15980000000",
      "batchTransfer",
      "toggleFees",
      "toggleAntiWhale",
      "toggleBlacklist",
      "createVestingSchedule",
      "pause",
      "burn",
    ]) {
      expect(parity).to.include(marker);
    }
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
    expect(rootPackage.scripts["hardhat3:storage-parity"]).to.equal("node scripts/tooling/compare-storage-layouts.js");
  });

  it("generates a byte-identical Solidity mirror instead of duplicate source", function () {
    const syncScript = read("toolchains/hardhat3/scripts/sync-contracts.mjs");
    const ignore = read("toolchains/hardhat3/.gitignore");
    expect(syncScript).to.include('createHash("sha256")');
    expect(syncScript).to.include('path.join(repositoryRoot, "contracts")');
    expect(syncScript).to.include("sourceHash !== mirroredHash");
    expect(ignore).to.match(/^contracts\/$/m);
    expect(ignore).to.match(/^\.source-manifest\.json$/m);
  });

  it("introduces an operational config without creating a mainnet signer", function () {
    const operational = read("toolchains/hardhat3/hardhat.operational.config.js");
    const polygonBlock = operational.match(/polygonReadOnly:\s*\{([\s\S]*?)\n\s*\},\n\s*amoy:/)?.[1] || "";
    expect(operational).to.include('polygonReadOnly:');
    expect(operational).to.include('chainId: 137');
    expect(operational).to.include('chainId: 80002');
    expect(operational).to.include("CTG_AMOY_SIGNING_ENABLED");
    expect(operational).to.not.include("CTG_MAINNET_SIGNING_ENABLED");
    expect(polygonBlock).to.not.include("accounts:");
    expect(polygonBlock).to.not.include("PRIVATE_KEY");
  });

  it("restricts Hardhat 3 deployment to explicitly approved Amoy", function () {
    const deploy = read("toolchains/hardhat3/scripts/deploy-amoy-v3.mjs");
    expect(deploy).to.include("CTG_AMOY_SIGNING_ENABLED");
    expect(deploy).to.include("CTG_ALLOW_TESTNET_DEPLOY");
    expect(deploy).to.include("80002");
    expect(deploy).to.not.include("polygonReadOnly");
    expect(deploy).to.not.include("chainId 137");
  });

  it("keeps Polygon provenance read-only under Hardhat 3", function () {
    const provenance = read("toolchains/hardhat3/scripts/verify-mainnet-provenance.mjs");
    expect(provenance).to.include('hre.network.create("polygonReadOnly")');
    expect(provenance).to.include("CTG_MAINNET_SIGNING_ENABLED");
    expect(provenance).to.not.include("getSigners");
    expect(provenance).to.not.include("sendTransaction");
    expect(provenance).to.include("No transaction was submitted");
  });

  it("requires parity and provenance before preparing remediation calldata", function () {
    const prepare = read("toolchains/hardhat3/scripts/prepare-token-remediation-upgrade.mjs");
    expect(prepare).to.include("CTG_STORAGE_PARITY_REPORT");
    expect(prepare).to.include("CTG_HH3_PROVENANCE_REPORT");
    expect(prepare).to.include('transactionSubmission: false');
    expect(prepare).to.include('signing: false');
    expect(prepare).to.not.include("sendTransaction");
  });

  it("requires root, Hardhat 3 and parity before operational certification", function () {
    const runner = read("scripts/runner/verify-phase.js");
    const workflow = read(".github/workflows/self-hosted-verification.yml");
    expect(runner).to.include("parity requires both root and hardhat3 phases");
    expect(runner).to.include("operational requires hardhat3 and parity phases");
    expect(workflow).to.include("Verify Hardhat 3 operational provenance");
    expect(workflow).to.include("toolchains/hardhat3/mainnet-provenance-hh3.json");
    expect(workflow).to.include("runs-on: [self-hosted, linux, x64, ctg-token]");
  });
});
