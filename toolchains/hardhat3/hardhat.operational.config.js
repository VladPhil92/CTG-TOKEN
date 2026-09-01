import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import hardhatUpgrades from "@openzeppelin/hardhat-upgrades";
import { defineConfig } from "hardhat/config";

const POLYGON_RPC = process.env.POLYGON_RPC_URL?.trim() || "https://polygon.drpc.org";
const AMOY_RPC = process.env.AMOY_RPC_URL?.trim() || "https://polygon-amoy.drpc.org";

const amoySigningEnabled =
  process.env.CTG_AMOY_SIGNING_ENABLED === "true" && Boolean(process.env.PRIVATE_KEY?.trim());

/**
 * Hardhat 3 operational configuration.
 *
 * Safety invariants:
 * - Polygon mainnet is read-only and has no accounts configuration.
 * - Amoy signing is opt-in and isolated from mainnet.
 * - No production deployment or upgrade target is defined here.
 */
export default defineConfig({
  plugins: [hardhatToolboxMochaEthers, hardhatUpgrades],
  solidity: {
    profiles: {
      default: {
        version: "0.8.22",
        settings: {
          optimizer: { enabled: true, runs: 200 },
          viaIR: true,
          outputSelection: {
            "*": {
              "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "storageLayout"],
            },
          },
        },
      },
    },
  },
  networks: {
    polygonReadOnly: {
      type: "http",
      chainType: "l1",
      chainId: 137,
      url: POLYGON_RPC,
    },
    amoy: {
      type: "http",
      chainType: "l1",
      chainId: 80002,
      url: AMOY_RPC,
      accounts: amoySigningEnabled ? [process.env.PRIVATE_KEY.trim()] : [],
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache-operational",
    artifacts: "./artifacts-operational",
  },
});
