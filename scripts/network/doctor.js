#!/usr/bin/env node

const NETWORKS = {
  polygon: {
    name: "Polygon PoS Mainnet",
    chainId: 137,
    gasToken: "POL",
    rpcUrl: process.env.POLYGON_RPC_URL || "https://polygon.drpc.org",
  },
  amoy: {
    name: "Polygon Amoy",
    chainId: 80002,
    gasToken: "POL",
    rpcUrl: process.env.AMOY_RPC_URL || "https://polygon-amoy-bor-rpc.publicnode.com",
  },
};

const DEPRECATED_HOSTS = new Set([
  "polygon-rpc.com",
  "rpc-mainnet.polygon.technology",
  "rpc-amoy.polygon.technology",
  "polygon-mumbai-bor-rpc.publicnode.com",
]);

function selectedNetworks() {
  const index = process.argv.indexOf("--network");
  if (index === -1) return Object.keys(NETWORKS);

  const selected = process.argv[index + 1];
  if (!NETWORKS[selected]) {
    throw new Error(`Unknown network '${selected}'. Use polygon or amoy.`);
  }

  return [selected];
}

async function rpc(url, method, params = []) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new Error(`${method} returned HTTP ${response.status}`);
  }

  const body = await response.json();
  if (body.error) {
    throw new Error(`${method} failed: ${body.error.message || JSON.stringify(body.error)}`);
  }

  return body.result;
}

async function inspectNetwork(key) {
  const config = NETWORKS[key];
  const parsedUrl = new URL(config.rpcUrl);

  if (DEPRECATED_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
    throw new Error(`${config.name}: deprecated RPC host ${parsedUrl.hostname}`);
  }

  const [chainIdHex, blockHex, clientVersion] = await Promise.all([
    rpc(config.rpcUrl, "eth_chainId"),
    rpc(config.rpcUrl, "eth_blockNumber"),
    rpc(config.rpcUrl, "web3_clientVersion"),
  ]);

  const liveChainId = Number.parseInt(chainIdHex, 16);
  const latestBlock = Number.parseInt(blockHex, 16);

  if (liveChainId !== config.chainId) {
    throw new Error(
      `${config.name}: RPC chainId ${liveChainId} does not match expected ${config.chainId}`
    );
  }

  return {
    network: key,
    name: config.name,
    chainId: liveChainId,
    gasToken: config.gasToken,
    rpcHost: parsedUrl.hostname,
    latestBlock,
    clientVersion,
    signing: "disabled",
    status: "healthy",
  };
}

async function main() {
  const results = [];
  for (const key of selectedNetworks()) {
    results.push(await inspectNetwork(key));
  }

  console.log(JSON.stringify({ mode: "read-only", results }, null, 2));
  console.log("Network doctor passed. No signer was loaded and no transaction was submitted.");
}

main().catch((error) => {
  console.error(`Network doctor failed: ${error.message || error}`);
  process.exit(1);
});
