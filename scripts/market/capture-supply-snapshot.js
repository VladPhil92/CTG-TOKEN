#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ethers } = require("hardhat");

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function formatUnitsExact(units, decimals) {
  return ethers.formatUnits(units, decimals);
}

function pctString(part, total) {
  if (total === 0n) return "0";
  const scale = 1_000_000n;
  const scaled = (part * scale * 100n) / total;
  const whole = scaled / scale;
  const fraction = (scaled % scale).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

async function main() {
  const root = path.resolve(__dirname, "../..");
  const deploymentPath = path.join(root, "deployments/polygon-mainnet.json");
  const policyPath = path.join(root, "deployments/polygon-supply-policy.json");
  const deploymentRaw = fs.readFileSync(deploymentPath, "utf8");
  const policyRaw = fs.readFileSync(policyPath, "utf8");
  const deployment = JSON.parse(deploymentRaw);
  const policy = JSON.parse(policyRaw);
  const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

  const network = await ethers.provider.getNetwork();
  const chainId = Number(network.chainId);
  if (chainId !== deployment.chainId || chainId !== policy.chainId) {
    throw new Error(`Refusing supply capture on chainId ${chainId}; expected Polygon ${deployment.chainId}.`);
  }

  const token = new ethers.Contract(
    deployment.token.address,
    [
      "function totalSupply() view returns (uint256)",
      "function decimals() view returns (uint8)",
      "function balanceOf(address) view returns (uint256)"
    ],
    ethers.provider
  );

  const blockNumber = await ethers.provider.getBlockNumber();
  const block = await ethers.provider.getBlock(blockNumber);
  if (!block) throw new Error(`Unable to load block ${blockNumber}`);

  const call = { blockTag: blockNumber };
  const [totalSupply, decimals] = await Promise.all([
    token.totalSupply(call),
    token.decimals(call)
  ]);

  if (Number(decimals) !== deployment.token.decimals) {
    throw new Error(`Live token decimals ${decimals} differ from canonical registry ${deployment.token.decimals}`);
  }
  if (totalSupply.toString() !== deployment.token.totalSupply) {
    throw new Error("Live totalSupply differs from deployments/polygon-mainnet.json");
  }

  const balances = [];
  let nonCirculatingUnits = 0n;
  let explicitlyCirculatingUnits = 0n;
  let unknownUnits = 0n;

  for (const entry of policy.addresses) {
    const balance = await token.balanceOf(entry.address, call);
    if (entry.treatment === "non-circulating") nonCirculatingUnits += balance;
    else if (entry.treatment === "circulating") explicitlyCirculatingUnits += balance;
    else unknownUnits += balance;

    balances.push({
      ...entry,
      balanceUnits: balance.toString(),
      balanceCtg: formatUnitsExact(balance, Number(decimals)),
      shareOfTotalSupplyPercent: pctString(balance, totalSupply)
    });
  }

  const unknownEntriesWithBalance = balances.filter(
    (entry) => entry.treatment === "unknown" && BigInt(entry.balanceUnits) > 0n
  );

  const approval = policy.reconciliationApproval;
  const classificationComplete = policy.status === "reconciled"
    && policy.inventoryReview?.status === "approved"
    && balances.every((entry) => entry.treatment !== "unknown")
    && approval
    && typeof approval.approvedBy === "string"
    && approval.approvedBy.trim().length > 0
    && typeof approval.approvedAt === "string"
    && !Number.isNaN(Date.parse(approval.approvedAt))
    && typeof approval.evidence === "string"
    && approval.evidence.trim().length >= 12;

  const circulatingSupply = classificationComplete
    ? totalSupply - nonCirculatingUnits
    : null;

  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    mode: "read-only",
    sourceFingerprints: {
      deploymentRegistrySha256: sha256(deploymentRaw),
      supplyPolicySha256: sha256(policyRaw)
    },
    network: deployment.network,
    chainId,
    blockNumber,
    blockTimestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
    token: {
      symbol: deployment.token.symbol,
      address: deployment.token.address,
      decimals: Number(decimals),
      totalSupplyUnits: totalSupply.toString(),
      totalSupplyCtg: formatUnitsExact(totalSupply, Number(decimals))
    },
    classification: {
      policyStatus: policy.status,
      inventoryReviewStatus: policy.inventoryReview?.status || "missing",
      reconciliationApproved: Boolean(policy.reconciliationApproval),
      complete: classificationComplete,
      circulatingSupplyUnits: circulatingSupply === null ? null : circulatingSupply.toString(),
      circulatingSupplyCtg: circulatingSupply === null ? null : formatUnitsExact(circulatingSupply, Number(decimals)),
      nonCirculatingTrackedUnits: nonCirculatingUnits.toString(),
      explicitlyCirculatingTrackedUnits: explicitlyCirculatingUnits.toString(),
      unknownTrackedUnits: unknownUnits.toString(),
      unknownAddressesWithBalance: unknownEntriesWithBalance.map((entry) => ({
        address: entry.address,
        label: entry.label,
        balanceUnits: entry.balanceUnits,
        balanceCtg: entry.balanceCtg
      })),
      note: classificationComplete
        ? "Circulating supply is totalSupply minus balances explicitly approved as non-circulating."
        : "Circulating supply is intentionally null until every tracked address is classified under the approved policy."
    },
    balances,
    transactionSubmitted: false,
    signerLoaded: false
  };

  const output = JSON.stringify(report, null, 2) + "\n";
  const out = argValue("--out") || process.env.CTG_SUPPLY_SNAPSHOT_OUT;
  if (out) {
    const destination = path.resolve(process.cwd(), out);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, output);
    console.log(`Supply snapshot written to ${destination}`);
  } else {
    process.stdout.write(output);
  }

  console.log("CTG supply capture completed read-only. No signer was loaded and no transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
