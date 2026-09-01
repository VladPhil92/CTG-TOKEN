#!/usr/bin/env node

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const requestPath = process.env.CTG_VERIFY_REQUEST || path.join(root, ".ctg/verification-request.json");

const phaseCommands = {
  root: [
    ["Install canonical dependencies", "npm", ["ci"], root],
    ["Production dependency audit", "npm", ["audit", "--omit=dev", "--audit-level=high"], root],
    ["Lint", "npm", ["run", "lint"], root],
    ["Compile canonical Hardhat 2 contracts", "npm", ["run", "compile"], root],
    ["Canonical Hardhat tests", "npm", ["test"], root],
    ["Token upgrade safety", "npm", ["run", "validate:token-remediation"], root],
  ],
  hardhat3: [
    ["Hardhat 3 static preflight", "npm", ["run", "hardhat3:preflight"], root],
    ["Install Hardhat 3 compatibility dependencies", "npm", ["install"], path.join(root, "toolchains/hardhat3")],
    ["Hardhat 3 build and UUPS smoke suite", "npm", ["run", "check"], path.join(root, "toolchains/hardhat3")],
  ],
};

function fail(message) {
  console.error(`CTG self-hosted verification refused: ${message}`);
  process.exit(1);
}

function readRequest() {
  if (!fs.existsSync(requestPath)) fail(`missing request file ${requestPath}`);
  const request = JSON.parse(fs.readFileSync(requestPath, "utf8"));
  if (!request || typeof request !== "object") fail("request must be a JSON object");
  if (!Array.isArray(request.phases) || request.phases.length === 0) {
    fail("request.phases must contain at least one allowlisted phase");
  }
  for (const phase of request.phases) {
    if (!Object.prototype.hasOwnProperty.call(phaseCommands, phase)) {
      fail(`unsupported phase '${phase}'`);
    }
  }
  return request;
}

function run(label, command, args, cwd) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      CTG_MAINNET_SIGNING_ENABLED: "false",
      PRIVATE_KEY: "",
    },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed with exit code ${result.status}`);
}

function hasCommand(command, args = ["--version"]) {
  const result = spawnSync(command, args, {
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  return result.status === 0;
}

function runOptionalAssurance(request) {
  if (request.foundry === true) {
    if (!hasCommand("forge")) fail("Foundry requested but forge is not installed on the runner");
    run("Foundry property suite", "forge", ["test", "--fuzz-runs", "256"], root);
  }

  if (request.slither === true) {
    if (!hasCommand("slither", ["--version"])) fail("Slither requested but slither is not installed on the runner");
    run("Slither static analysis", "slither", [".", "--config-file", "slither.config.json"], root);
  }
}

function main() {
  const request = readRequest();
  console.log(`CTG verification request: ${request.id || "unnamed"}`);
  console.log(`Phases: ${request.phases.join(", ")}`);
  console.log("Mainnet signing is forcibly disabled by the runner.");

  for (const phase of request.phases) {
    for (const [label, command, args, cwd] of phaseCommands[phase]) {
      run(label, command, args, cwd);
    }
  }

  runOptionalAssurance(request);
  console.log("\nCTG self-hosted verification passed.");
}

try {
  main();
} catch (error) {
  console.error(`\nCTG self-hosted verification failed: ${error.message || error}`);
  process.exit(1);
}
