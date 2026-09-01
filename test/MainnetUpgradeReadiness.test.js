const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const {
  parseExplorerSource,
  fingerprintSourceBundle,
  buildVerifiedSourceEvidence,
  validateEvidenceAgainstRegistry,
} = require("../scripts/audit/source-baseline-lib");

const ROOT = path.resolve(__dirname, "..");
const readJson = (relativePath) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, relativePath), "utf8"));

function fakeExplorerResult(contractName) {
  const standardInput = {
    language: "Solidity",
    sources: {
      [`contracts/${contractName}.sol`]: {
        content: `pragma solidity ^0.8.20; contract ${contractName} { uint256 value; }`,
      },
    },
    settings: { optimizer: { enabled: true, runs: 200 } },
  };

  return {
    ContractName: contractName,
    SourceCode: `{${JSON.stringify(standardInput)}}`,
    ABI: JSON.stringify([{ type: "function", name: "value", inputs: [], outputs: [] }]),
    CompilerVersion: "v0.8.20+commit.a1b79de6",
    OptimizationUsed: "1",
    Runs: "200",
    EVMVersion: "default",
    LicenseType: "MIT",
  };
}

describe("Mainnet Rewards/Staking upgrade readiness", function () {
  it("normalizes Etherscan double-brace standard-json source", function () {
    const parsed = parseExplorerSource(fakeExplorerResult("CTGRewards").SourceCode, "CTGRewards");

    expect(parsed.format).to.equal("standard-json");
    expect(parsed.sources).to.have.length(1);
    expect(parsed.sources[0].path).to.equal("contracts/CTGRewards.sol");
    expect(fingerprintSourceBundle(parsed)).to.match(/^0x[0-9a-f]{64}$/);
  });

  it("pins evidence to the canonical proxy and implementation", function () {
    const registry = readJson("deployments/polygon-mainnet.json");
    const target = registry.ecosystem.CTGRewards;
    const evidence = buildVerifiedSourceEvidence({
      contractName: "CTGRewards",
      proxy: target.proxy,
      implementation: target.implementation,
      explorerResult: fakeExplorerResult("CTGRewards"),
    });

    expect(validateEvidenceAgainstRegistry(evidence, "CTGRewards", target)).to.deep.equal([]);

    evidence.implementation = "0x0000000000000000000000000000000000000001";
    expect(validateEvidenceAgainstRegistry(evidence, "CTGRewards", target)).to.include(
      "implementation does not match canonical registry"
    );
  });

  it("keeps H6 and H7 blocked until source evidence exists", function () {
    const readiness = readJson("deployments/mainnet-upgrade-readiness.json");

    expect(readiness.targets.CTGRewards.finding).to.equal("H6");
    expect(readiness.targets.CTGRewards.upgradeCandidateStatus).to.equal(
      "blocked-until-evidence"
    );
    expect(readiness.targets.CTGStaking.finding).to.equal("H7");
    expect(readiness.targets.CTGStaking.upgradeCandidateStatus).to.equal(
      "blocked-until-evidence"
    );
  });

  it("keeps capture and readiness tooling read-only", function () {
    const capture = fs.readFileSync(
      path.join(ROOT, "scripts/audit/capture-mainnet-source-baseline.js"),
      "utf8"
    );
    const readiness = fs.readFileSync(
      path.join(ROOT, "scripts/governance/assert-ecosystem-upgrade-readiness.js"),
      "utf8"
    );

    for (const source of [capture, readiness]) {
      expect(source).to.not.include("getSigner(");
      expect(source).to.not.include("sendTransaction(");
      expect(source).to.not.include("upgradeProxy(");
    }
  });
});
