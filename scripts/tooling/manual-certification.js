#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "../..");
const offline = process.argv.includes("--offline");
const noFoundry = process.argv.includes("--no-foundry");

function exec(command, args, options = {}) {
  const startedAt = new Date().toISOString();
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      CTG_MAINNET_SIGNING_ENABLED: "false",
      PRIVATE_KEY: "",
    },
    maxBuffer: 20 * 1024 * 1024,
    ...options,
  });

  return {
    command: [command, ...args].join(" "),
    startedAt,
    durationMs: Date.now() - started,
    status: result.status,
    signal: result.signal || null,
    stdout: result.stdout || "",
    stderr: result.stderr || "",
    passed: result.status === 0 && !result.error,
    error: result.error ? String(result.error.message || result.error) : null,
  };
}

function compact(result) {
  return {
    command: result.command,
    startedAt: result.startedAt,
    durationMs: result.durationMs,
    status: result.status,
    signal: result.signal,
    passed: result.passed,
    error: result.error,
    stdoutTail: result.stdout.split("\n").slice(-40).join("\n"),
    stderrTail: result.stderr.split("\n").slice(-40).join("\n"),
  };
}

function sha256File(relativePath) {
  const absolute = path.join(root, relativePath);
  const data = fs.readFileSync(absolute);
  return crypto.createHash("sha256").update(data).digest("hex");
}

function git(args) {
  return exec("git", args);
}

function hasCommand(command, args = ["--version"]) {
  const r = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return r.status === 0;
}

function ensureOutputDir() {
  const dir = path.join(root, "evidence", "manual-certification");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function main() {
  if (process.env.CTG_MAINNET_SIGNING_ENABLED === "true") {
    throw new Error("Refusing certification while CTG_MAINNET_SIGNING_ENABLED=true.");
  }

  const commit = git(["rev-parse", "HEAD"]);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  const status = git(["status", "--porcelain=v1"]);

  if (!commit.passed || !branch.passed || !status.passed) {
    throw new Error("Git metadata could not be resolved; manual certification requires a Git checkout.");
  }

  const dirty = status.stdout.trim().length > 0;
  const steps = [
    ["Market registry policy", "npm", ["run", "market:validate"], true],
    ["Supply classification policy", "npm", ["run", "market:supply:validate"], true],
    ["JavaScript/Solidity lint", "npm", ["run", "lint"], true],
    ["Hardhat 3 safety preflight", "npm", ["run", "hardhat3:preflight"], true],
    ["Contract compilation", "npm", ["run", "compile"], true],
    ["Hardhat test suite", "npm", ["test"], true],
    ["Governance convergence tests", "npm", ["run", "governance:test"], true],
    ["Token upgrade safety", "npm", ["run", "validate:token-remediation"], true],
  ];

  if (!offline) {
    steps.splice(2, 0, ["Production dependency audit", "npm", ["audit", "--omit=dev", "--audit-level=high"], true]);
  }

  const foundryAvailable = hasCommand("forge");
  if (!noFoundry && foundryAvailable) {
    steps.push(["Foundry property suite", "npm", ["run", "foundry:test"], true]);
  }

  const results = [];
  let criticalFailure = false;

  for (const [label, command, args, required] of steps) {
    process.stdout.write(`\n==> ${label}\n`);
    const result = exec(command, args);
    results.push({ label, required, ...compact(result) });
    if (required && !result.passed) {
      criticalFailure = true;
      process.stderr.write(`FAILED: ${label}\n`);
      break;
    }
  }

  const sourceFiles = [
    "deployments/polygon-mainnet.json",
    "deployments/polygon-market.json",
    "deployments/polygon-supply-policy.json",
    "contracts/CTGOneV3.sol",
    "contracts/CTGAccounting.sol",
    "package-lock.json",
  ];

  const fingerprints = {};
  for (const file of sourceFiles) {
    if (fs.existsSync(path.join(root, file))) {
      fingerprints[file] = sha256File(file);
    }
  }

  const releaseEligible =
    !criticalFailure
    && !dirty
    && !offline
    && (!noFoundry ? foundryAvailable : false);

  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    certificationMode: offline ? "offline-partial" : "full-local",
    repository: {
      commit: commit.stdout.trim(),
      branch: branch.stdout.trim(),
      dirty,
    },
    safety: {
      mainnetSigningForcedDisabled: true,
      privateKeyRemovedFromChildEnvironment: true,
      transactionSubmission: false,
      note: "Certification commands are validation-only. No Polygon transaction is authorized by this report.",
    },
    environment: {
      node: process.version,
      platform: process.platform,
      foundryAvailable,
      offline,
      noFoundry,
    },
    fingerprints,
    results,
    passed: !criticalFailure,
    releaseEligible,
    releaseEligibilityNotes: [
      dirty ? "Working tree is dirty." : null,
      offline ? "Dependency audit was skipped in offline mode." : null,
      !foundryAvailable ? "Foundry property suite was unavailable." : null,
      noFoundry ? "Foundry was explicitly disabled." : null,
      criticalFailure ? "A required validation step failed." : null,
    ].filter(Boolean),
  };

  const dir = ensureOutputDir();
  const stamp = report.generatedAt.replace(/[:.]/g, "-");
  const out = path.join(dir, `manual-certification-${stamp}.json`);
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");

  process.stdout.write(`\nCertification evidence: ${out}\n`);
  process.stdout.write(`Passed: ${report.passed}\n`);
  process.stdout.write(`Release eligible: ${report.releaseEligible}\n`);

  if (!report.passed) process.exitCode = 1;
  else if (!report.releaseEligible) process.exitCode = 2;
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
