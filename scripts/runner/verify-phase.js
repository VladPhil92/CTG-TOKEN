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
    ["Install attested Hardhat 3 dependencies", "npm", ["run", "install:attested"], path.join(root, "toolchains/hardhat3")],
    ["Hardhat 3 build and UUPS parity suites", "npm", ["run", "check"], path.join(root, "toolchains/hardhat3")],
  ],
  parity: [
    ["Compare Hardhat 2 and Hardhat 3 storage layouts", "npm", ["run", "hardhat3:storage-parity"], root],
  ],
  operational: [
    ["Hardhat 3 operational safety gate", "npm", ["run", "hardhat3:operational-preflight"], root],
    [
      "Hardhat 3 Polygon provenance (read-only)",
      "npm",
      ["--prefix", "toolchains/hardhat3", "run", "provenance:polygon", "--", "--out", "mainnet-provenance-hh3.json"],
      root,
    ],
  ],
};

function fail(message) {
  console.error(`CTG self-hosted verification refused: ${message}`);
  process.exit(1);
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : null;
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

  if (request.phases.includes("parity")) {
    if (!request.phases.includes("root") || !request.phases.includes("hardhat3")) {
      fail("parity requires both root and hardhat3 phases in the same request");
    }
  }
  if (request.phases.includes("operational")) {
    if (!request.phases.includes("hardhat3") || !request.phases.includes("parity")) {
      fail("operational requires hardhat3 and parity phases in the same request");
    }
  }
  if ((request.foundry === true || request.slither === true) && !request.phases.includes("root")) {
    fail("Foundry/Slither assurance requires the root phase");
  }
  return request;
}

function safeEnvironment() {
  return {
    ...process.env,
    CTG_MAINNET_SIGNING_ENABLED: "false",
    CTG_AMOY_SIGNING_ENABLED: "false",
    CTG_ALLOW_TESTNET_DEPLOY: "false",
    PRIVATE_KEY: "",
    MNEMONIC: "",
    POLYGON_RPC_URL: "",
    AMOY_RPC_URL: "",
    POLYGONSCAN_API_KEY: "",
    ETHERSCAN_API_KEY: "",
    DEFENDER_API_KEY: "",
    DEFENDER_API_SECRET: "",
  };
}

function run(label, command, args, cwd) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: safeEnvironment(),
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed with exit code ${result.status}`);
}

function hasCommand(command, args = ["--version"]) {
  const result = spawnSync(command, args, {
    stdio: "ignore",
    shell: process.platform === "win32",
    env: safeEnvironment(),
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
  const forcedPhase = argValue("--phase");
  const runOptional = process.argv.includes("--optional");

  if (forcedPhase && !request.phases.includes(forcedPhase)) {
    fail(`phase '${forcedPhase}' was not authorized by the request`);
  }

  const phases = forcedPhase ? [forcedPhase] : request.phases;
  console.log(`CTG verification request: ${request.id || "unnamed"}`);
  console.log(`Phases: ${phases.join(", ")}`);
  console.log("Mainnet signing, testnet signing, RPC credentials and explorer secrets are forcibly disabled.");

  for (const phase of phases) {
    for (const [label, command, args, cwd] of phaseCommands[phase]) {
      run(label, command, args, cwd);
    }
  }

  if (runOptional || !forcedPhase) runOptionalAssurance(request);
  console.log("\nCTG self-hosted verification passed.");
}

try {
  main();
} catch (error) {
  console.error(`\nCTG self-hosted verification failed: ${error.message || error}`);
  process.exit(1);
}
