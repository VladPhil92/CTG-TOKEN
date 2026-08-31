const { ethers, upgrades } = require("hardhat");

async function main() {
    const current = await ethers.getContractFactory("CTGOneV3");
    const candidate = await ethers.getContractFactory("CTGOneV3Remediation");

    await upgrades.validateUpgrade(current, candidate, { kind: "uups" });

    console.log("CTGOneV3 -> CTGOneV3Remediation storage/layout validation: PASS");
    console.log("No contract was deployed and no transaction was signed or broadcast.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
