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
    fiatDisplayReady: readiness.metamaskFiatDisplayReady,
    status: readiness.metamaskFiatDisplayReady ? "provider-mapped" : "not-ready",
    note: readiness.metamaskFiatDisplayReady
      ? "An independently indexed mapping is active in the project registry; wallet display still depends on MetaMask/provider ingestion."
      : "CTG balance can be shown, but the project must not claim MetaMask fiat-price readiness yet."
  },
  transactionSubmitted: false,
  signerLoaded: false
};

process.stdout.write(JSON.stringify(output, null, 2) + "\n");

if (process.argv.includes("--require-metamask-ready") && !readiness.metamaskFiatDisplayReady) {
  process.exitCode = 2;
}
