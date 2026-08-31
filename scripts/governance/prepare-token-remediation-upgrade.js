const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");
const { buildBatch, normalizeAddress, validateRegistry } = require("./convergence-plan");

function argValue(flag) {
    const index = process.argv.indexOf(flag);
    return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
    const implementationInput =
        argValue("--implementation") || process.env.CTG_TOKEN_REMEDIATION_IMPLEMENTATION;

    if (!implementationInput) {
        throw new Error(
            "--implementation 0x... is required. This command only prepares immutable calldata; " +
            "it never deploys a contract, signs, or broadcasts a transaction."
        );
    }

    const registryPath = path.resolve(__dirname, "../../deployments/polygon-mainnet.json");
    const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
    const { timelock } = validateRegistry(registry);

    const tokenProxy = normalizeAddress(registry.ecosystem.CTGOneV3.proxy, "CTGOneV3 proxy");
    const currentImplementation = normalizeAddress(
        registry.ecosystem.CTGOneV3.implementation,
        "Current CTGOneV3 implementation"
    );
    const proposedImplementation = normalizeAddress(
        implementationInput,
        "Proposed CTGOneV3Remediation implementation"
    );

    const unreviewedV4 =
        registry.otherMainnetContracts && registry.otherMainnetContracts.CTGOneV4
            ? normalizeAddress(
                  registry.otherMainnetContracts.CTGOneV4.address,
                  "Unreviewed historical CTGOneV4"
              )
            : null;

    if (proposedImplementation === ethers.ZeroAddress) {
        throw new Error("Proposed implementation cannot be the zero address.");
    }
    if (proposedImplementation.toLowerCase() === tokenProxy.toLowerCase()) {
        throw new Error("Proposed implementation cannot be the token proxy itself.");
    }
    if (proposedImplementation.toLowerCase() === currentImplementation.toLowerCase()) {
        throw new Error("Proposed implementation is identical to the current V3 implementation.");
    }
    if (
        unreviewedV4 &&
        proposedImplementation.toLowerCase() === unreviewedV4.toLowerCase()
    ) {
        throw new Error(
            "Refusing to prepare an upgrade to the historical CTGOneV4 address recorded as " +
            "unreviewed. Deploy and verify CTGOneV3Remediation explicitly instead."
        );
    }

    const tokenInterface = new ethers.Interface([
        "function upgradeToAndCall(address newImplementation,bytes data)",
    ]);
    const upgradeData = tokenInterface.encodeFunctionData("upgradeToAndCall", [
        proposedImplementation,
        "0x",
    ]);

    const action = {
        label: "CTGOne: upgrade canonical proxy to CTGOneV3Remediation",
        target: tokenProxy,
        method: "upgradeToAndCall",
        implementation: proposedImplementation,
        migrationData: "0x",
        data: upgradeData,
    };

    const batch = buildBatch(
        timelock,
        [action],
        `CTG_TOKEN_REMEDIATION_V1:137:${tokenProxy.toLowerCase()}:${proposedImplementation.toLowerCase()}`
    );

    const evidence = {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        network: "polygon",
        chainId: 137,
        safety: {
            transactionSubmission: false,
            signing: false,
            prerequisites: [
                "Governance Production Convergence phase 1 is complete (Safe controls Timelock roles)",
                "Governance Production Convergence phase 2 is complete (Timelock holds token UPGRADER_ROLE)",
                "OpenZeppelin storage-layout validation passed for CTGOneV3 -> CTGOneV3Remediation",
                "Hardhat regression suite passed",
                "Foundry fuzz/property suite passed",
                "Slither high-severity gate passed",
                "Candidate bytecode/source is verified at the proposed implementation address",
                "Polygon fork simulation preserves canonical balances, roles, flags, and vesting state",
                "Any pre-existing V3 vesting escrow deficit has been inventoried before execution",
            ],
        },
        token: {
            proxy: tokenProxy,
            currentImplementation,
            proposedImplementation,
            historicalUnreviewedV4: unreviewedV4,
        },
        remediation: {
            vestingFundingFeeNeutral: true,
            vestingReleaseFeeNeutral: true,
            vestingEscrowAntiWhaleExempt: true,
            batchBlacklistRejectsZeroAddress: true,
            legacyZeroBlacklistCannotBlockBurn: true,
            storageVariablesAdded: false,
            reinitializerRequired: false,
        },
        timelockBatch: batch,
        expectedPostconditions: {
            proxy: tokenProxy,
            implementation: proposedImplementation,
            totalSupplyPreserved: true,
            balancesPreserved: true,
            rolesPreserved: true,
            feeConfigurationPreserved: true,
            blacklistAndWhitelistStatePreserved: true,
            vestingSchedulesPreserved: true,
        },
    };

    const outputPath = path.resolve(
        process.cwd(),
        argValue("--out") ||
            process.env.CTG_TOKEN_REMEDIATION_PLAN_PATH ||
            "ctg-token-remediation-upgrade-plan.json"
    );
    fs.writeFileSync(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);

    console.log(`CTG token remediation upgrade evidence generated: ${outputPath}`);
    console.log(`Timelock operation: ${batch.operationId}`);
    console.log("No implementation was deployed and no transaction was signed or broadcast.");
}

try {
    main();
} catch (error) {
    console.error(error.message || error);
    process.exit(1);
}
