require("@nomicfoundation/hardhat-toolbox");
require("@openzeppelin/hardhat-upgrades");
require("hardhat-gas-reporter");
require("solidity-coverage");
require("hardhat-contract-sizer");
require("hardhat-docgen");
require("dotenv").config();

const POLYGON_MAINNET_RPC = "https://polygon.drpc.org";
const POLYGON_AMOY_RPC = "https://polygon-amoy-bor-rpc.publicnode.com";
const DEPRECATED_POLYGON_RPC_HOSTS = new Set([
  "polygon-rpc.com",
  "rpc-mainnet.polygon.technology",
  "rpc-amoy.polygon.technology",
  "polygon-mumbai-bor-rpc.publicnode.com",
]);

function resolvePolygonRpc(envName, fallback) {
  const configured = process.env[envName]?.trim();
  const rpcUrl = configured || fallback;
  const hostname = new URL(rpcUrl).hostname.toLowerCase();

  if (DEPRECATED_POLYGON_RPC_HOSTS.has(hostname)) {
    throw new Error(
      `${envName} points to deprecated Polygon RPC host ${hostname}. ` +
        "Use a current Polygon PoS provider endpoint."
    );
  }

  return rpcUrl;
}

const STORAGE_LAYOUT_OUTPUT = {
  "*": {
    "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "storageLayout"],
  },
};

// Polygon mainnet is an existing production environment with a canonical CTG
// token/proxy. Read-only RPC access is available by default, but a signing key
// is never loaded for mainnet unless the operator explicitly opts in.
const mainnetSigningEnabled = process.env.CTG_MAINNET_SIGNING_ENABLED === "true";
const polygonAccounts =
  mainnetSigningEnabled && process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [];

const polygonRpcUrl = resolvePolygonRpc("POLYGON_RPC_URL", POLYGON_MAINNET_RPC);
const amoyRpcUrl = resolvePolygonRpc("AMOY_RPC_URL", POLYGON_AMOY_RPC);

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    compilers: [
      {
        version: "0.8.20",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
          outputSelection: STORAGE_LAYOUT_OUTPUT,
        },
      },
      {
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
    ],
  },
  networks: {
    hardhat: {
      chainId: 1337,
    },
    amoy: {
      url: amoyRpcUrl,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 80002,
      timeout: 60000,
    },
    polygon: {
      url: polygonRpcUrl,
      accounts: polygonAccounts,
      chainId: 137,
      timeout: 60000,
    },
  },
  etherscan: {
    apiKey: process.env.POLYGONSCAN_API_KEY || process.env.ETHERSCAN_API_KEY || "",
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  contractFilePaths: ["./contracts/CTGOne.sol"],
  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    currency: "USD",
    gasPrice: 30,
    coinmarketcap: process.env.COINMARKETCAP_API_KEY,
    outputFile: "gas-report.txt",
    noColors: true,
  },
  contractSizer: {
    alphaSort: true,
    disambiguatePaths: false,
    runOnCompile: true,
    strict: true,
  },
  mocha: {
    timeout: 200000,
  },
};
