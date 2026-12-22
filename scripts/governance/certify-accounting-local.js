#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "../..");
const withFork = process.argv.includes("--with-fork");

function run(label, command, args, extraEnv = {}) {
  const startedAt = new Date().toISOString();
  const started = Date.now();

  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      ...extraEnv,
      CTG_MAINNET_SIGNING_ENABLED: "false",
      PRIVATE_KEY: "",
    },
    maxBuffer: 20 * 1024 * 1024,
  });

  return {
    label,
    command: [command, ...args].join(" "),
    startedAt,
    durationMs: Date.now() - started,
    status: result.status,
    passed: result.status === 0 && !result.error,
    error: result.error ? String(result.error.message || result.error) : null,
    stdoutTail: (result.stdout || "").split("\n").slice(-50).join("\n"),
    stderrTail: (result.stderr || "").split("\n").slice(-50).join("\n"),
  };
}

function git(args) {
  return run("git", "git", args);
}

function main() {
  if (process.env.CTG_MAINNET_SIGNING_ENABLED === "true") {
    throw new Error("Refusing Accounting certification with mainnet signing enabled.");
  }

  const commit = git(["rev-parse", "HEAD"]);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  const status = git(["status", "--porcelain=v1"]);
  if (!commit.passed || !branch.passed || !status.passed) {
    throw new Error("Unable to resolve Git metadata.");
  }

  const steps = [
    run("Compile", "npm", ["run", "compile"]),
    run("Accounting remediation tests", "npm", ["run", "test:accounting-remediation"]),
    run(
      "Accounting candidate fingerprint",
      "npx",
      ["hardhat", "run", "scripts/governance/accounting-candidate-fingerprint.js", "--network", "hardhat"]
    ),
  ];

  let forkRequested = withFork;
  let forkExecuted = false;
  let forkReason = null;

  if (withFork) {
    if (!process.env.POLYGON_RPC_URL) {
      forkReason = "POLYGON_RPC_URL is missing.";
    } else if (!process.env.RECORDER_ADDRESS) {
      forkReason = "RECORDER_ADDRESS is missing.";
    } else {
      const fork = run(
        "Polygon fork remediation simulation",
        "npm",
        ["run", "governance:simulate-accounting"],
        {
          ACCOUNTING_FORK_REPORT_PATH:
            "evidence/accounting/ctg-accounting-fork-simulation.json",
        }
      );
      steps.push(fork);
      forkExecuted = true;
    }
  }

  const requiredPassed = steps.every((step) => step.passed);
  const cleanTree = status.stdoutTail.trim().length === 0;
  const candidateCertified = requiredPassed;
  const mainnetExecutionReady =
    candidateCertified && cleanTree && forkRequested && forkExecuted && !forkReason;

  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repository: {
      commit: commit.stdoutTail.trim(),
      branch: branch.stdoutTail.trim(),
      cleanTree,
    },
    safety: {
      mainnetSigningForcedDisabled: true,
      privateKeyRemovedFromChildEnvironment: true,
      transactionSubmission: false,
      implementationDeployment: false,
    },
    certification: {
      candidateCertified,
      forkRequested,
      forkExecuted,
      forkReason,
      mainnetExecutionReady,
      note: mainnetExecutionReady
        ? "Candidate and fork gates passed. Governance cutover and human approval are still required before any mainnet implementation deployment or upgrade."
        : "This report does not authorize a Polygon mainnet deployment or upgrade.",
    },
    steps,
  };

  const dir = path.join(root, "evidence", "accounting");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = report.generatedAt.replace(/[:.]/g, "-");
  const out = path.join(dir, `ctg-accounting-local-certification-${stamp}.json`);
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");

  console.log(`Accounting certification evidence: ${out}`);
  console.log(`Candidate certified: ${candidateCertified}`);
  console.log(`Mainnet execution ready: ${mainnetExecutionReady}`);

  if (!candidateCertified) process.exitCode = 1;
  else if (!mainnetExecutionReady) process.exitCode = 2;
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
