// Expected on-chain runtime code of a UUPS implementation deployed at `address`.
//
// The compiled artifact leaves zeroes where UUPSUpgradeable's immutable `__self`
// goes; deployment writes the implementation address there. Filling those slots
// keeps the comparison byte-exact.
const { ethers, artifacts } = require("hardhat");

async function expectedRuntimeBytecode(contractName, address) {
  const artifact = await artifacts.readArtifact(contractName);
  const buildInfo = await artifacts.getBuildInfo(`${artifact.sourceName}:${artifact.contractName}`);
  const output = buildInfo.output.contracts[artifact.sourceName][artifact.contractName];
  const immutables = Object.values(output.evm.deployedBytecode.immutableReferences || {});
  if (immutables.length !== 1) {
    throw new Error(`${contractName} must have only the UUPS __self immutable; found ${immutables.length}.`);
  }

  const code = ethers.getBytes(artifact.deployedBytecode);
  const word = ethers.getBytes(ethers.zeroPadValue(address, 32));
  for (const { start, length } of immutables[0]) {
    if (length !== 32) throw new Error(`Unexpected immutable length ${length} in ${contractName}.`);
    code.set(word, start);
  }
  return ethers.hexlify(code);
}

module.exports = { expectedRuntimeBytecode };
