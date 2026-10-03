#!/usr/bin/env node

const { spawnSync } = require("child_process");

const steps = [
  ["Market registry policy", "npm", ["run", "market:validate"]],
  ["Supply classification policy", "npm", ["run", "market:supply:validate"]],
  ["Price provider policy", "npm", ["run", "market:price:validate"]],
  ["Wallet price readiness policy", "npm", ["run", "market:price:readiness"]],
  ["Production dependency audit", "npm", ["audit", "--omit=dev", "--audit-level=high"]],
  ["JavaScript and Solidity lint", "npm", ["run", "lint"]],
  ["Hardhat 3 migration preflight", "npm", ["run", "hardhat3:preflight"]],
  ["Contract compilation", "npm", ["run", "compile"]],
  ["Hardhat test suite", "npm", ["test"]],
  ["Token upgrade safety", "npm", ["run", "validate:token-remediation"]],
];

function run(label, command, args) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status}`);
  }
}

function hasForge() {
  const probe = spawnSync("forge", ["--version"], {
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  return probe.status === 0;
}

function main() {
  for (const [label, command, args] of steps) {
    run(label, command, args);
  }

  if (hasForge()) {
    run("Foundry property suite", "npm", ["run", "foundry:test"]);
  } else {
    console.log("\n==> Foundry property suite skipped: forge is not installed on this machine.");
  }

  console.log("\nLocal assurance passed. No GitHub Actions run was required.");
}

try {
  main();
} catch (error) {
  console.error(`\nLocal assurance failed: ${error.message || error}`);
  process.exit(1);
}
