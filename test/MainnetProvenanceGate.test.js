const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const {
  EXPECTED_CHAIN_ID,
  IMPLEMENTATION_SLOT,
  ECOSYSTEM_CONTRACTS,
  implementationAddressFromStorage,
  hashRuntimeCode,
  validateRegistryShape,
} = require("../scripts/audit/provenance-lib");

const ROOT = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

describe("Mainnet ecosystem provenance gate", function () {
  const registry = JSON.parse(read("deployments/polygon-mainnet.json"));

  it("keeps a structurally valid canonical Polygon registry", function () {
    expect(EXPECTED_CHAIN_ID).to.equal(137);
    expect(IMPLEMENTATION_SLOT).to.have.lengthOf(66);
    expect(validateRegistryShape(registry)).to.deep.equal([]);
    expect(Object.keys(registry.ecosystem)).to.include.members(ECOSYSTEM_CONTRACTS);
  });

  it("decodes an ERC-1967 implementation slot without truncating the slot constant", function () {
    const implementation = registry.ecosystem.CTGOneV3.implementation;
    const storageValue = `0x${"0".repeat(24)}${implementation.slice(2).toLowerCase()}`;

    expect(implementationAddressFromStorage(storageValue).toLowerCase()).to.equal(
      implementation.toLowerCase()
    );
  });

  it("creates deterministic runtime bytecode fingerprints", function () {
    expect(hashRuntimeCode("0x")).to.equal(null);
    expect(hashRuntimeCode("0x60006000")).to.match(/^0x[0-9a-f]{64}$/);
    expect(hashRuntimeCode("0x60006000")).to.equal(hashRuntimeCode("0x60006000"));
  });

  it("keeps the mainnet verifier read-only by construction", function () {
    const verifier = read("scripts/audit/verify-mainnet-provenance.js");

    expect(verifier).to.include("ethers.provider.getCode");
    expect(verifier).to.include("ethers.provider.getStorage");
    expect(verifier).to.not.include("getSigner(");
    expect(verifier).to.not.include("sendTransaction(");
    expect(verifier).to.not.include("CTG_MAINNET_SIGNING_ENABLED");
    expect(verifier).to.include("No transaction was submitted");
  });

  it("records that ecosystem source provenance is contract-specific", function () {
    expect(registry.proxy.implementationSourceMatchesRepo).to.equal(true);
    expect(registry.ecosystem.CTGOneV3.implementationStatus).to.include("EXACT MATCH");
    expect(registry.ecosystem.CTGRewards.implementationStatus).to.include("NOT diffed");
    expect(registry.ecosystem.CTGStaking.implementationStatus).to.include("DIFFERENT");
    expect(registry.ecosystem.CTGBooking.implementationStatus).to.include("DIFFERENT");
  });
});
