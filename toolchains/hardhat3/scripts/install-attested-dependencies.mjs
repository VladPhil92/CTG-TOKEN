import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const laneRoot = path.resolve(here, "..");
const lockPath = path.join(laneRoot, "package-lock.json");
const attestationPath = path.join(laneRoot, "dependency-lock.sha256");
const nodeModulesPath = path.join(laneRoot, "node_modules");

function fail(message) {
  console.error(`Hardhat 3 dependency attestation failed: ${message}`);
  process.exit(1);
}

function runNpm(args) {
  const result = spawnSync("npm", args, {
    cwd: laneRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) fail(`npm ${args.join(" ")} exited with ${result.status}`);
}

if (!fs.existsSync(attestationPath)) {
  fail("dependency-lock.sha256 is missing");
}

const expected = fs.readFileSync(attestationPath, "utf8").trim().split(/\s+/)[0]?.toLowerCase();
if (!/^[0-9a-f]{64}$/.test(expected || "")) {
  fail("dependency-lock.sha256 does not contain a valid SHA-256 digest");
}

// The reviewed lockfile is committed. Re-resolving here would let newly published
// transitive versions change the graph without any change to this repository.
if (!fs.existsSync(lockPath)) {
  fail("package-lock.json is missing");
}

const actual = crypto.createHash("sha256").update(fs.readFileSync(lockPath)).digest("hex");
if (actual !== expected) {
  fail(`committed package-lock differs from certified graph: expected ${expected}, got ${actual}`);
}

fs.rmSync(nodeModulesPath, { recursive: true, force: true });
runNpm(["ci", "--ignore-scripts"]);

console.log("Hardhat 3 dependency graph attestation passed.");
console.log(`package-lock.json sha256: ${actual}`);
console.log("Clean npm ci completed using the attested dependency graph.");
