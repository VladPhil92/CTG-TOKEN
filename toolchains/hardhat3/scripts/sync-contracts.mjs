import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const toolchainRoot = path.resolve(scriptDir, "..");
const repositoryRoot = path.resolve(toolchainRoot, "../..");
const sourceRoot = path.join(repositoryRoot, "contracts");
const targetRoot = path.join(toolchainRoot, "contracts");
const manifestPath = path.join(toolchainRoot, ".source-manifest.json");

async function collectSolidityFiles(root, relative = "") {
  const current = path.join(root, relative);
  const entries = await readdir(current, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const nextRelative = path.join(relative, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSolidityFiles(root, nextRelative)));
    } else if (entry.isFile() && entry.name.endsWith(".sol")) {
      files.push(nextRelative.split(path.sep).join("/"));
    }
  }

  return files.sort();
}

async function sha256(filePath) {
  const content = await readFile(filePath);
  return createHash("sha256").update(content).digest("hex");
}

await rm(targetRoot, { recursive: true, force: true });
await mkdir(targetRoot, { recursive: true });
await cp(sourceRoot, targetRoot, { recursive: true, force: true });

const files = await collectSolidityFiles(sourceRoot);
const fingerprints = {};
for (const relative of files) {
  const sourceHash = await sha256(path.join(sourceRoot, relative));
  const mirroredHash = await sha256(path.join(targetRoot, relative));
  if (sourceHash !== mirroredHash) {
    throw new Error(`Hardhat 3 source mirror mismatch: ${relative}`);
  }
  fingerprints[relative] = sourceHash;
}

const manifest = {
  mode: "generated-read-only-mirror",
  source: "../../contracts",
  generatedAt: new Date().toISOString(),
  fileCount: files.length,
  sha256: fingerprints,
};

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Hardhat 3 source mirror synchronized: ${files.length} Solidity files.`);
