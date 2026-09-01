const { ethers } = require("hardhat");

const EXPECTED_CHAIN_ID = 137;
const IMPLEMENTATION_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const ECOSYSTEM_CONTRACTS = [
  "CTGOneV3",
  "CTGAccounting",
  "CTGRewards",
  "CTGStaking",
  "CTGBooking",
];

function implementationAddressFromStorage(value) {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error("EIP-1967 implementation storage must be a 32-byte hex value.");
  }

  return ethers.getAddress(`0x${value.slice(-40)}`);
}

function hashRuntimeCode(code) {
  if (typeof code !== "string" || !/^0x[0-9a-fA-F]*$/.test(code)) {
    throw new Error("Runtime bytecode must be a hex string.");
  }
  if (code === "0x") {
    return null;
  }
  return ethers.keccak256(code);
}

function validateRegistryShape(registry) {
  const errors = [];

  if (!registry || typeof registry !== "object") {
    return ["Registry must be an object."];
  }
  if (registry.chainId !== EXPECTED_CHAIN_ID) {
    errors.push(`Registry chainId must be ${EXPECTED_CHAIN_ID}.`);
  }
  if (!registry.canonical) {
    errors.push("Registry must be marked canonical.");
  }
  if (!registry.ecosystem || typeof registry.ecosystem !== "object") {
    errors.push("Registry ecosystem section is missing.");
    return errors;
  }

  for (const name of ECOSYSTEM_CONTRACTS) {
    const entry = registry.ecosystem[name];
    if (!entry) {
      errors.push(`${name}: registry entry is missing.`);
      continue;
    }

    for (const field of ["proxy", "implementation"]) {
      try {
        ethers.getAddress(entry[field]);
      } catch (_error) {
        errors.push(`${name}: ${field} is not a valid address.`);
      }
    }
  }

  if (
    registry.token &&
    registry.ecosystem.CTGOneV3 &&
    registry.token.address.toLowerCase() !== registry.ecosystem.CTGOneV3.proxy.toLowerCase()
  ) {
    errors.push("CTGOneV3 proxy does not match token.address.");
  }

  if (
    registry.proxy &&
    registry.ecosystem.CTGOneV3 &&
    registry.proxy.implementation.toLowerCase() !==
      registry.ecosystem.CTGOneV3.implementation.toLowerCase()
  ) {
    errors.push("CTGOneV3 implementation disagrees across registry sections.");
  }

  return errors;
}

module.exports = {
  EXPECTED_CHAIN_ID,
  IMPLEMENTATION_SLOT,
  ECOSYSTEM_CONTRACTS,
  implementationAddressFromStorage,
  hashRuntimeCode,
  validateRegistryShape,
};
