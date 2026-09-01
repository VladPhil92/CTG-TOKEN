import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import hre from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades";

const here = path.dirname(fileURLToPath(import.meta.url));
const laneRoot = path.resolve(here, "..");

function refuse(message) {
  throw new Error(`Refusing Amoy deployment: ${message}`);
}

async function main() {
  if (process.env.CTG_AMOY_SIGNING_ENABLED !== "true") {
    refuse("CTG_AMOY_SIGNING_ENABLED=true is required");
  }
  if (process.env.CTG_ALLOW_TESTNET_DEPLOY !== "true") {
    refuse("CTG_ALLOW_TESTNET_DEPLOY=true is required");
  }
  if (!process.env.PRIVATE_KEY?.trim()) {
    refuse("PRIVATE_KEY is required for Amoy only");
  }

  const connection = await hre.network.create("amoy");
  const { ethers } = connection;
  const network = await ethers.provider.getNetwork();
  if (Number(network.chainId) !== 80002) {
    refuse(`connected chainId ${network.chainId} is not Polygon Amoy 80002`);
  }

  const [deployer] = await ethers.getSigners();
  if (!deployer) refuse("no signer is available on the Amoy connection");

  const upgradesApi = await upgrades(hre, connection);
  const factory = await ethers.getContractFactory("CTGOneV3");
  const startedAt = Date.now();
  const token = await upgradesApi.deployProxy(factory, [deployer.address], {
    initializer: "initialize",
    kind: "uups",
  });
  await token.waitForDeployment();

  const proxy = await token.getAddress();
  const implementation = await upgradesApi.erc1967.getImplementationAddress(proxy);
  const totalSupply = await token.totalSupply();
  const upgraderRole = await token.UPGRADER_ROLE();

  const evidence = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    mode: "amoy-testnet-deployment",
    chainId: Number(network.chainId),
    safety: {
      mainnetSigning: false,
      requiresExplicitTestnetOptIn: true,
    },
    deployer: deployer.address,
    proxy,
    implementation,
    token: {
      name: await token.name(),
      symbol: await token.symbol(),
      totalSupply: totalSupply.toString(),
      decimals: Number(await token.decimals()),
    },
    authorization: {
      deployerHasUpgraderRole: await token.hasRole(upgraderRole, deployer.address),
    },
    elapsedMs: Date.now() - startedAt,
  };

  const out = process.env.CTG_AMOY_DEPLOYMENT_EVIDENCE || path.join(laneRoot, "amoy-deployment-evidence.json");
  fs.writeFileSync(out, `${JSON.stringify(evidence, null, 2)}\n`);

  console.log(`CTGOneV3 deployed to Amoy proxy ${proxy}`);
  console.log(`Implementation ${implementation}`);
  console.log(`Evidence written to ${out}`);
  console.log("No Polygon mainnet connection or signing path was used.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
