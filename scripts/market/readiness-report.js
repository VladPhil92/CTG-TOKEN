#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
const market = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market.json"), "utf8"));
const supply = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-supply-policy.json"), "utf8"));

function approved(gate) {
  return gate
    && gate.status === "approved"
    && typeof gate.evidence === "string"
    && gate.evidence.trim().length >= 12
    && typeof gate.reviewedAt === "string"
    && !Number.isNaN(Date.parse(gate.reviewedAt));
}

function accountingMainnetRemediated() {
  const status = deployment.ecosystem?.CTGAccounting?.implementationStatus || "";
  return !/exploitable today|pre-fix version|have NOT been deployed/i.test(status);
}

const gates = [
  {
    id: "canonical-deployment",
    passed:
      deployment.canonical === true
      && deployment.verification?.status === "verified"
      && deployment.proxy?.implementationSourceMatchesRepo === true,
    reason: "Canonical Polygon token proxy and implementation must remain verified."
  },
  {
    id: "supply-reconciliation",
    passed:
      supply.status === "reconciled"
      && supply.inventoryReview?.status === "approved"
      && supply.addresses.every((entry) => entry.treatment !== "unknown")
      && Boolean(supply.reconciliationApproval),
    reason: "Circulating-supply classification must be complete and explicitly approved."
  },
  {
    id: "governance-readiness",
    passed: approved(market.governanceReadiness),
    reason: "Production governance posture must be reviewed and evidenced before broader market exposure."
  },
  {
    id: "critical-accounting-remediation",
    passed: accountingMainnetRemediated(),
    reason: "The live CTGAccounting critical pre-fix implementation must not remain an unresolved production risk."
  },
  {
    id: "security-review",
    passed: approved(market.securityReview),
    reason: "Security review evidence must be approved for the intended market phase."
  },
  {
    id: "canonical-market",
    passed:
      /^0x[0-9a-fA-F]{40}$/.test(market.canonicalPair || "")
      && typeof market.quoteAsset === "string"
      && market.quoteAsset.length > 0,
    reason: "A live-verified canonical CTG market must be registered."
  },
  {
    id: "market-data-authority",
    passed:
      typeof market.marketDataAuthority === "string"
      && market.marketDataAuthority.trim().length > 0
      && market.pricingPolicy === "market-derived-only"
      && market.fixedPrice === null
      && market.guaranteedPrice === null,
    reason: "Fiat valuation must come from a documented market-data authority, never a fixed project price."
  },
  {
    id: "compliance-review",
    passed: approved(market.complianceReview),
    reason: "Current legal/compliance review must cover the intended distribution and promotion model."
  }
];

const failed = gates.filter((gate) => !gate.passed);
const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  network: market.network,
  chainId: market.chainId,
  token: market.token,
  marketStatus: market.marketStatus,
  publicMarketPromotion: failed.length === 0 ? "eligible-for-human-approval" : "blocked",
  gates,
  passed: failed.length === 0,
  failedGateIds: failed.map((gate) => gate.id),
  note:
    failed.length === 0
      ? "Automated evidence gates are satisfied. This does not itself authorize liquidity movement, trading, listing, or public promotion."
      : "One or more evidence gates remain incomplete. Do not treat CTG as public-market ready."
};

process.stdout.write(JSON.stringify(report, null, 2) + "\n");
if (failed.length > 0) process.exitCode = 2;
