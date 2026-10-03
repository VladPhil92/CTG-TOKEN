#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { evaluatePriceReadiness } = require("./lib/price-readiness");

const root = path.resolve(__dirname, "../..");
const market = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market.json"), "utf8"));
const providers = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-price-providers.json"), "utf8"));

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const observationPath = argValue("--observation") || process.env.CTG_MARKET_OBSERVATION;
let observation = null;

if (observationPath) {
  observation = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), observationPath), "utf8"));
}

const readiness = evaluatePriceReadiness({
  market,
  providers,
  snapshot: observation,
});

if (!readiness.policyValid) {
  throw new Error(`Price policy invalid: ${readiness.policyErrors.join(", ")}`);
}

const output = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  network: market.network,
  chainId: market.chainId,
  token: market.token,
  pricingPolicy: market.pricingPolicy,
  canonicalPair: market.canonicalPair,
  marketDataAuthority: market.marketDataAuthority,
  indexedProvider: providers.providers.coingecko,
  dexIndexer: providers.providers.geckoterminal,
  readiness,
  metamask: {
    prerequisitesReady: readiness.metamaskPrerequisitesReady,
    fiatDisplayConfirmed: readiness.metamaskFiatDisplayConfirmed,
    status: readiness.metamaskFiatDisplayConfirmed
      ? "verified-visible"
      : readiness.metamaskPrerequisitesReady
        ? "provider-ready-wallet-unconfirmed"
        : "not-ready",
    note: readiness.metamaskFiatDisplayConfirmed
      ? "Fiat visibility has been explicitly verified against the canonical CTG contract."
      : readiness.metamaskPrerequisitesReady
        ? "Indexed market data is ready, but MetaMask visibility has not yet been explicitly verified."
        : "CTG balance can be shown, but indexed price prerequisites are incomplete."
  },
  transactionSubmitted: false,
  signerLoaded: false
};

process.stdout.write(JSON.stringify(output, null, 2) + "\n");

if (process.argv.includes("--require-metamask-ready") && !readiness.metamaskFiatDisplayConfirmed) {
  process.exitCode = 2;
}
