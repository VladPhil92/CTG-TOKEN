const { expect } = require("chai");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

describe("Production consumer alignment", function () {
  const deployment = JSON.parse(read("deployments/polygon-mainnet.json"));
  const canonicalAddress = deployment.token.address;
  const canonicalBlock = deployment.deployment.blockNumber;

  it("keeps the dashboard production-first on the canonical Polygon proxy", function () {
    const app = read("frontend/App.jsx");

    expect(deployment.chainId).to.equal(137);
    expect(app).to.include(`contractAddress: '${canonicalAddress}'`);
    expect(app).to.include(`chainId: ${deployment.chainId}`);
    expect(app).to.include("const activeConfig = CONFIG.MAINNET;");
    expect(app).to.include("https://polygonscan.com");
    expect(app).to.not.include("contractAddress: '0x...'");
  });

  it("keeps the subgraph anchored to the canonical deployment", function () {
    const manifest = read("subgraph/subgraph.yaml");

    expect(manifest).to.include("network: matic");
    expect(manifest).to.include(`address: \"${canonicalAddress}\"`);
    expect(manifest).to.include(`startBlock: ${canonicalBlock}`);
    expect(manifest).to.not.include("network: polygon-amoy");
    expect(manifest).to.not.include("SnapshotCreated");
  });

  it("ships every ABI surface used by the production mapping", function () {
    const abi = JSON.parse(read("subgraph/abis/CTGOneV3.json"));
    const eventNames = new Set(
      abi.filter((item) => item.type === "event").map((item) => item.name)
    );
    const functionNames = new Set(
      abi.filter((item) => item.type === "function").map((item) => item.name)
    );

    [
      "Transfer",
      "Approval",
      "VestingScheduleCreated",
      "TokensReleased",
      "FeesCollected",
      "AccountBlacklisted",
      "AccountWhitelisted",
      "Paused",
      "Unpaused"
    ].forEach((eventName) => expect(eventNames.has(eventName), eventName).to.equal(true));

    [
      "balanceOf",
      "name",
      "symbol",
      "decimals",
      "totalSupply",
      "feesEnabled",
      "transferFeePercentage",
      "antiWhaleEnabled",
      "maxTransactionAmount",
      "maxWalletAmount",
      "paused"
    ].forEach((functionName) =>
      expect(functionNames.has(functionName), functionName).to.equal(true)
    );

    expect(eventNames.has("SnapshotCreated")).to.equal(false);
  });

  it("removes phantom snapshot code and unsafe integer narrowing from the mapping", function () {
    const mapping = read("subgraph/src/mapping.ts");

    expect(mapping).to.not.include("SnapshotCreated");
    expect(mapping).to.not.include("BigInt.fromI32(event.params.amount)");
    expect(mapping).to.not.include("BigInt.fromI32(event.params.duration)");
    expect(mapping).to.not.include("BigInt.fromI32(contract.transferFeePercentage())");
  });
});
