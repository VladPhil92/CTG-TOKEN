const crypto = require("crypto");

const SUPPORTED_TARGETS = ["CTGRewards", "CTGStaking"];

function sha256(value) {
  return `0x${crypto.createHash("sha256").update(value).digest("hex")}`;
}

function normalizeAddress(value) {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error(`Invalid address: ${value}`);
  }
  return value.toLowerCase();
}

function unwrapEtherscanSource(sourceCode) {
  const raw = String(sourceCode || "").trim();
  if (!raw) {
    throw new Error("Explorer returned an empty SourceCode field.");
  }

  if (raw.startsWith("{{") && raw.endsWith("}}")) {
    return raw.slice(1, -1);
  }
  return raw;
}

function parseExplorerSource(sourceCode, contractName) {
  const raw = unwrapEtherscanSource(sourceCode);

  if (raw.startsWith("{")) {
    try {
      const standardInput = JSON.parse(raw);
      if (standardInput.sources && typeof standardInput.sources === "object") {
        const sources = Object.entries(standardInput.sources)
          .map(([sourcePath, descriptor]) => ({
            path: sourcePath,
            content: descriptor && typeof descriptor.content === "string" ? descriptor.content : "",
          }))
          .sort((a, b) => a.path.localeCompare(b.path));

        if (sources.length === 0 || sources.some((source) => !source.content)) {
          throw new Error("Verified standard-json source bundle is incomplete.");
        }

        return {
          format: "standard-json",
          language: standardInput.language || "Solidity",
          settings: standardInput.settings || {},
          sources,
        };
      }
    } catch (error) {
      if (error.message === "Verified standard-json source bundle is incomplete.") {
        throw error;
      }
    }
  }

  return {
    format: "single-file",
    language: "Solidity",
    settings: {},
    sources: [{ path: `${contractName}.sol`, content: raw }],
  };
}

function fingerprintSourceBundle(bundle) {
  const canonical = bundle.sources
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((source) => `${source.path}\0${source.content}`)
    .join("\n---CTG-SOURCE---\n");
  return sha256(canonical);
}

function parseAbi(abiText) {
  if (!abiText || abiText === "Contract source code not verified") {
    throw new Error("Explorer did not return a verified ABI.");
  }
  const abi = typeof abiText === "string" ? JSON.parse(abiText) : abiText;
  if (!Array.isArray(abi)) {
    throw new Error("Explorer ABI is not an array.");
  }
  return abi;
}

function buildVerifiedSourceEvidence({ contractName, proxy, implementation, explorerResult }) {
  if (!SUPPORTED_TARGETS.includes(contractName)) {
    throw new Error(`Unsupported source-baseline target: ${contractName}`);
  }
  if (!explorerResult || typeof explorerResult !== "object") {
    throw new Error("Explorer result is missing.");
  }

  const explorerContractName = String(explorerResult.ContractName || "").trim();
  if (explorerContractName !== contractName) {
    throw new Error(
      `${contractName}: explorer ContractName mismatch (${explorerContractName || "empty"}).`
    );
  }

  const bundle = parseExplorerSource(explorerResult.SourceCode, contractName);
  const abi = parseAbi(explorerResult.ABI);

  return {
    schemaVersion: 1,
    contractName,
    chainId: 137,
    proxy: normalizeAddress(proxy),
    implementation: normalizeAddress(implementation),
    explorerContractName,
    compilerVersion: explorerResult.CompilerVersion || null,
    optimizationUsed: explorerResult.OptimizationUsed || null,
    optimizerRuns: explorerResult.Runs || null,
    evmVersion: explorerResult.EVMVersion || null,
    licenseType: explorerResult.LicenseType || null,
    sourceFormat: bundle.format,
    sourceCount: bundle.sources.length,
    sourceFingerprint: fingerprintSourceBundle(bundle),
    abiFingerprint: sha256(JSON.stringify(abi)),
    sources: bundle.sources,
    compilerSettings: bundle.settings,
    capturedAt: new Date().toISOString(),
    provenance: {
      provider: "Etherscan V2 / Polygon chainId 137",
      readOnly: true,
      verifiedSourceRequired: true,
    },
  };
}

function validateEvidenceAgainstRegistry(evidence, contractName, registryEntry) {
  const errors = [];
  if (!evidence || typeof evidence !== "object") {
    return ["evidence object is missing"];
  }
  if (evidence.contractName !== contractName) {
    errors.push(`contractName must be ${contractName}`);
  }
  if (Number(evidence.chainId) !== 137) {
    errors.push("chainId must be 137");
  }

  try {
    if (normalizeAddress(evidence.proxy) !== normalizeAddress(registryEntry.proxy)) {
      errors.push("proxy does not match canonical registry");
    }
  } catch (error) {
    errors.push(error.message);
  }

  try {
    if (
      normalizeAddress(evidence.implementation) !== normalizeAddress(registryEntry.implementation)
    ) {
      errors.push("implementation does not match canonical registry");
    }
  } catch (error) {
    errors.push(error.message);
  }

  if (!/^0x[0-9a-f]{64}$/i.test(String(evidence.sourceFingerprint || ""))) {
    errors.push("sourceFingerprint is missing or invalid");
  }
  if (!/^0x[0-9a-f]{64}$/i.test(String(evidence.abiFingerprint || ""))) {
    errors.push("abiFingerprint is missing or invalid");
  }
  if (!Array.isArray(evidence.sources) || evidence.sources.length === 0) {
    errors.push("verified sources are missing");
  }
  if (!evidence.provenance || evidence.provenance.readOnly !== true) {
    errors.push("evidence must declare readOnly provenance");
  }

  return errors;
}

module.exports = {
  SUPPORTED_TARGETS,
  sha256,
  normalizeAddress,
  parseExplorerSource,
  fingerprintSourceBundle,
  buildVerifiedSourceEvidence,
  validateEvidenceAgainstRegistry,
};
