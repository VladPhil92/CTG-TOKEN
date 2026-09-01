import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import hardhatUpgrades from "@openzeppelin/hardhat-upgrades";
import { defineConfig } from "hardhat/config";

const STORAGE_LAYOUT_OUTPUT = {
  "*": {
    "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "storageLayout"],
  },
};

// This config is intentionally simulation-only. It must never contain Polygon
// RPC endpoints, private keys, relayers, or a mainnet signer. The purpose of
// this lane is to prove Hardhat 3 + OpenZeppelin Upgrades compatibility against
// an exact generated mirror of the root contracts before the production
// toolchain is migrated.
export default defineConfig({
  plugins: [hardhatToolboxMochaEthers, hardhatUpgrades],
  solidity: {
    profiles: {
      default: {
        version: "0.8.22",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
          outputSelection: STORAGE_LAYOUT_OUTPUT,
        },
      },
      canonical: {
        version: "0.8.22",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
          outputSelection: STORAGE_LAYOUT_OUTPUT,
        },
      },
    },
  },
  networks: {
    ctgSimulated: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31337,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
});
