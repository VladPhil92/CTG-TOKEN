import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const laneRoot = path.resolve(here, "..");
const configPath = path.join(laneRoot, "hardhat.operational.config.js");
const config = fs.readFileSync(configPath, "utf8");
const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

assert(config.includes('polygonReadOnly:'), "polygonReadOnly network is required");
assert(config.includes('chainId: 137'), "Polygon chainId 137 is required");
assert(config.includes('chainId: 80002'), "Amoy chainId 80002 is required");
assert(config.includes('type: "http"'), "operational networks must use explicit HTTP connections");
assert(config.includes("CTG_AMOY_SIGNING_ENABLED"), "Amoy signing must require explicit opt-in");
assert(!config.includes("CTG_MAINNET_SIGNING_ENABLED"), "operational Hardhat 3 config must never enable mainnet signing");

const polygonBlock = config.match(/polygonReadOnly:\s*\{([\s\S]*?)\n\s*\},\n\s*amoy:/)?.[1] || "";
assert(Boolean(polygonBlock), "could not parse polygonReadOnly configuration");
assert(!polygonBlock.includes("accounts:"), "Polygon read-only configuration must not define accounts");
assert(!polygonBlock.includes("PRIVATE_KEY"), "Polygon read-only configuration must not reference PRIVATE_KEY");

const deployPath = path.join(laneRoot, "scripts", "deploy-amoy-v3.mjs");
if (fs.existsSync(deployPath)) {
  const deployScript = fs.readFileSync(deployPath, "utf8");
  assert(deployScript.includes("CTG_ALLOW_TESTNET_DEPLOY"), "Amoy deployment must require explicit deploy opt-in");
  assert(deployScript.includes("80002"), "Amoy deployment must pin chainId 80002");
  assert(!deployScript.includes("137"), "Amoy deployment script must not contain Polygon mainnet chainId 137");
  assert(!deployScript.includes("polygonReadOnly"), "Amoy deployment script must not connect to Polygon mainnet");
}

if (failures.length > 0) {
  console.error("Hardhat 3 operational safety gate failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Hardhat 3 operational safety gate passed.");
console.log("Polygon is read-only; Amoy signing remains explicit opt-in only.");
