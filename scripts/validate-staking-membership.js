const { ethers, upgrades } = require("hardhat");

async function main() {
    const current = await ethers.getContractFactory("CTGStakingDeployed");
    const candidate = await ethers.getContractFactory("CTGStakingMembership");

    await upgrades.validateUpgrade(current, candidate, { kind: "uups" });

    console.log("CTGStaking (deployed) -> CTGStakingMembership storage/layout validation: PASS");
    console.log("No contract was deployed and no transaction was signed or broadcast.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
