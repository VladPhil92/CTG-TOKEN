const fs = require("fs");
const path = require("path");
const {
  SUPPORTED_TARGETS,
  buildVerifiedSourceEvidence,
} = require("./source-baseline-lib");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function selectedTargets() {
  const raw = argValue("--contracts") || process.env.CTG_SOURCE_BASELINE_CONTRACTS || "CTGRewards,CTGStaking";
  const names = raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  for (const name of names) {
    if (!SUPPORTED_TARGETS.includes(name)) {
      throw new Error(`Unsupported contract in --contracts: ${name}`);
    }
  }
  return Array.from(new Set(names));
}

function evidencePath(contractName) {
  return path.resolve(
    process.cwd(),
    "evidence",
    "mainnet-provenance",
    `${contractName.toLowerCase()}.verified-source.json`
  );
}

async function fetchVerifiedSource(address, apiKey) {
  const url = new URL("https://api.etherscan.io/v2/api");
  url.searchParams.set("chainid", "137");
  url.searchParams.set("module", "contract");
  url.searchParams.set("action", "getsourcecode");
  url.searchParams.set("address", address);
  url.searchParams.set("apikey", apiKey);

  const response = await fetch(url, {
    headers: { "user-agent": "ctg-token-provenance/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Explorer request failed with HTTP ${response.status}.`);
  }

  const payload = await response.json();
  if (payload.status !== "1" || !Array.isArray(payload.result) || payload.result.length !== 1) {
    throw new Error(`Explorer rejected source request: ${payload.message || "unknown error"}`);
  }
  return payload.result[0];
}

async function main() {
  const apiKey = process.env.ETHERSCAN_API_KEY || process.env.POLYGONSCAN_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ETHERSCAN_API_KEY or POLYGONSCAN_API_KEY is required to capture verified Polygon source."
    );
  }

  const registryPath = path.resolve(process.cwd(), "deployments", "polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const targets = selectedTargets();

  for (const contractName of targets) {
    const entry = registry.ecosystem && registry.ecosystem[contractName];
    if (!entry || !entry.proxy || !entry.implementation) {
      throw new Error(`${contractName}: canonical ecosystem registry entry is incomplete.`);
    }

    const explorerResult = await fetchVerifiedSource(entry.implementation, apiKey);
    const evidence = buildVerifiedSourceEvidence({
      contractName,
      proxy: entry.proxy,
      implementation: entry.implementation,
      explorerResult,
    });

    const outputPath = evidencePath(contractName);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);

    console.log(
      `${contractName}: captured ${evidence.sourceCount} verified source file(s), fingerprint ${evidence.sourceFingerprint}`
    );
    console.log(`${contractName}: ${path.relative(process.cwd(), outputPath)}`);
  }

  console.log("Verified-source capture completed. No blockchain transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
