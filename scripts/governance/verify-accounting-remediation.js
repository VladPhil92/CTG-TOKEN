const fs = require("fs");
const path = require("path");
const { ethers, network, upgrades } = require("hardhat");
const { expectedRuntimeBytecode } = require("./runtime-bytecode");
const { ROLE_NAMES, roleHash, normalizeAddress, validateRegistry } = require("./convergence-plan");

const EXPECTED_CHAIN_ID = 137;

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function addFinding(findings, ok, message, details = undefined) {
  findings.push({ ok: Boolean(ok), message, ...(details ? { details } : {}) });
}

async function main() {
  const mode = argValue("--mode") || process.env.ACCOUNTING_VERIFY_MODE || "current";
  if (!["current", "candidate", "target"].includes(mode)) {
    throw new Error("--mode must be current, candidate, or target.");
  }

  if (network.name !== "polygon") {
    throw new Error("Accounting remediation verification must run read-only on --network polygon.");
  }

  const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const { deployer, timelock } = validateRegistry(registry);
  const accountingTarget = registry.ecosystem.CTGAccounting;
  const proxy = normalizeAddress(accountingTarget.proxy, "CTGAccounting proxy");
  const registeredImplementation = normalizeAddress(
    accountingTarget.implementation,
    "Registered CTGAccounting implementation"
  );
  const implementationInput = argValue("--implementation") || process.env.ACCOUNTING_IMPLEMENTATION;
  const recorderInput = argValue("--recorder") || process.env.RECORDER_ADDRESS;

  if (mode !== "current" && !implementationInput) {
    throw new Error("--implementation 0x... is required in candidate/target mode.");
  }
  if (mode === "target" && !recorderInput) {
    throw new Error("--recorder 0x... is required in target mode.");
  }

  const candidate = implementationInput
    ? normalizeAddress(implementationInput, "Candidate CTGAccounting implementation")
    : null;
  const recorder = recorderInput ? normalizeAddress(recorderInput, "Recorder address") : null;

  const chain = await ethers.provider.getNetwork();
  if (Number(chain.chainId) !== EXPECTED_CHAIN_ID) {
    throw new Error(`Expected Polygon chainId ${EXPECTED_CHAIN_ID}, got ${chain.chainId}.`);
  }

  const findings = [];
  const activeImplementation = normalizeAddress(
    await upgrades.erc1967.getImplementationAddress(proxy),
    "Active CTGAccounting implementation"
  );

  if (mode === "current") {
    addFinding(
      findings,
      activeImplementation.toLowerCase() === registeredImplementation.toLowerCase(),
      "Active implementation matches canonical registry",
      { activeImplementation, registeredImplementation }
    );
  }

  let candidateCodeHash = null;
  let localRuntimeHash = null;
  if (candidate) {
    const candidateCode = await ethers.provider.getCode(candidate);
    addFinding(findings, candidateCode !== "0x", "Candidate implementation has deployed bytecode", {
      candidate,
      codeSizeBytes: candidateCode === "0x" ? 0 : (candidateCode.length - 2) / 2,
    });
    addFinding(
      findings,
      candidate.toLowerCase() !== proxy.toLowerCase(),
      "Candidate implementation is not the proxy address"
    );
    addFinding(
      findings,
      candidate.toLowerCase() !== registeredImplementation.toLowerCase(),
      "Candidate differs from the registered pre-remediation implementation"
    );

    if (candidateCode !== "0x") {
      candidateCodeHash = ethers.keccak256(candidateCode);
      localRuntimeHash = ethers.keccak256(await expectedRuntimeBytecode("CTGAccounting", candidate));
      addFinding(
        findings,
        candidateCodeHash === localRuntimeHash,
        "Candidate runtime bytecode exactly matches this repository's compiled CTGAccounting artifact",
        { candidateCodeHash, localRuntimeHash }
      );
    }
  }

  const accounting = await ethers.getContractAt("CTGAccounting", proxy);
  const defaultAdminRole = ethers.ZeroHash;
  const upgraderRole = roleHash(ROLE_NAMES.UPGRADER_ROLE);
  const recorderRole = roleHash("RECORDER_ROLE");

  addFinding(
    findings,
    await accounting.hasRole(defaultAdminRole, timelock),
    "Timelock holds CTGAccounting DEFAULT_ADMIN_ROLE"
  );
  addFinding(
    findings,
    !(await accounting.hasRole(defaultAdminRole, deployer)),
    "Deployer does not hold CTGAccounting DEFAULT_ADMIN_ROLE"
  );

  if (mode === "target") {
    addFinding(
      findings,
      activeImplementation.toLowerCase() === candidate.toLowerCase(),
      "Proxy points to the certified candidate implementation",
      { activeImplementation, candidate }
    );
    addFinding(
      findings,
      await accounting.hasRole(upgraderRole, timelock),
      "Timelock holds CTGAccounting UPGRADER_ROLE"
    );
    addFinding(
      findings,
      !(await accounting.hasRole(upgraderRole, deployer)),
      "Deployer CTGAccounting UPGRADER_ROLE is revoked"
    );
    addFinding(
      findings,
      await accounting.hasRole(recorderRole, recorder),
      "Configured recorder holds RECORDER_ROLE"
    );
    const maxOracleAge = await accounting.maxOracleAge();
    addFinding(
      findings,
      maxOracleAge === 3600n,
      "maxOracleAge is initialized to 3600 seconds",
      { maxOracleAge: maxOracleAge.toString() }
    );
  }

  const failed = findings.filter((finding) => !finding.ok);
  const report = {
    generatedAt: new Date().toISOString(),
    mode,
    network: "polygon",
    chainId: Number(chain.chainId),
    safety: { signing: false, transactionSubmission: false },
    proxy,
    registeredImplementation,
    activeImplementation,
    candidate,
    recorder,
    candidateCodeHash,
    localRuntimeHash,
    findings,
    passed: failed.length === 0,
  };

  const outputPath = path.resolve(
    process.cwd(),
    argValue("--out") || process.env.ACCOUNTING_VERIFY_REPORT_PATH || "ctg-accounting-remediation-verification.json"
  );
  fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);

  for (const finding of findings) {
    console.log(`${finding.ok ? "PASS" : "FAIL"}: ${finding.message}`);
  }
  console.log(`Evidence: ${outputPath}`);
  console.log("Read-only verification complete. No transaction was signed or broadcast.");

  if (failed.length > 0) {
    throw new Error(`${failed.length} accounting remediation verification check(s) failed.`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
