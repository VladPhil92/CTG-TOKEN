#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const PAIR_ABI = [
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function getReserves() view returns (uint112 reserve0,uint112 reserve1,uint32 blockTimestampLast)",
  "function factory() view returns (address)"
];

const TOKEN_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)"
];

const STABLE_QUOTES = {
  "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": {
    symbol: "USDC",
    type: "native-usdc",
    stable: true
  },
  "0x2791bca1f2de4661ed88a30c99a7a9449aa84174": {
    symbol: "USDC.e",
    type: "bridged-usdc",
    stable: true
  }
};

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function requireAddress(value, label) {
  if (!ethers.isAddress(value || "")) throw new Error(`${label} must be a valid EVM address`);
  return ethers.getAddress(value);
}

async function tokenMeta(provider, address, blockNumber) {
  const token = new ethers.Contract(address, TOKEN_ABI, provider);
  const call = { blockTag: blockNumber };
  const [symbol, decimals] = await Promise.all([token.symbol(call), token.decimals(call)]);
  return { address: ethers.getAddress(address), symbol, decimals: Number(decimals) };
}

async function main() {
  const root = path.resolve(__dirname, "../..");
  const deployment = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-mainnet.json"), "utf8"));
  const candidates = JSON.parse(fs.readFileSync(path.join(root, "deployments/polygon-market-candidates.json"), "utf8"));

  const rpcUrl = process.env.POLYGON_RPC_URL;
  if (!rpcUrl) throw new Error("POLYGON_RPC_URL is required for read-only pair inspection.");

  const requestedPair =
    argValue("--pair")
    || process.env.CTG_MARKET_PAIR
    || candidates.candidates?.[0]?.pair;

  const pairAddress = requireAddress(requestedPair, "Pair");
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== 137) {
    throw new Error(`Refusing market inspection on chainId ${network.chainId}; expected Polygon 137.`);
  }

  const blockNumber = await provider.getBlockNumber();
  const block = await provider.getBlock(blockNumber);
  if (!block) throw new Error(`Unable to load Polygon block ${blockNumber}`);

  const code = await provider.getCode(pairAddress, blockNumber);
  if (code === "0x") throw new Error("Pair address has no deployed bytecode on Polygon.");

  const pair = new ethers.Contract(pairAddress, PAIR_ABI, provider);
  const call = { blockTag: blockNumber };

  const [token0Address, token1Address, reserves, factory] = await Promise.all([
    pair.token0(call),
    pair.token1(call),
    pair.getReserves(call),
    pair.factory(call)
  ]);

  const [token0, token1] = await Promise.all([
    tokenMeta(provider, token0Address, blockNumber),
    tokenMeta(provider, token1Address, blockNumber)
  ]);

  const canonicalCtg = deployment.token.address.toLowerCase();
  const token0IsCtg = token0.address.toLowerCase() === canonicalCtg;
  const token1IsCtg = token1.address.toLowerCase() === canonicalCtg;

  if (token0IsCtg === token1IsCtg) {
    throw new Error("Pair must contain canonical CTG on exactly one side.");
  }

  const ctg = token0IsCtg ? token0 : token1;
  const quote = token0IsCtg ? token1 : token0;
  const ctgReserveRaw = token0IsCtg ? reserves[0] : reserves[1];
  const quoteReserveRaw = token0IsCtg ? reserves[1] : reserves[0];
  const ctgReserve = Number(ethers.formatUnits(ctgReserveRaw, ctg.decimals));
  const quoteReserve = Number(ethers.formatUnits(quoteReserveRaw, quote.decimals));

  if (!(ctgReserve > 0) || !(quoteReserve > 0)) {
    throw new Error("Pair reserves must both be positive.");
  }

  const quoteKey = quote.address.toLowerCase();
  const stable = STABLE_QUOTES[quoteKey] || {
    symbol: quote.symbol,
    type: "unclassified-quote",
    stable: false
  };

  const quotePerCtg = quoteReserve / ctgReserve;
  const ctgPerQuote = ctgReserve / quoteReserve;

  const observation = {
    schemaVersion: 1,
    observedAt: new Date(Number(block.timestamp) * 1000).toISOString(),
    mode: "read-only",
    network: "polygon",
    chainId: 137,
    blockNumber,
    pairAddress,
    factory: ethers.getAddress(factory),
    ctgAddress: ctg.address,
    ctgSymbol: ctg.symbol,
    ctgDecimals: ctg.decimals,
    quoteAddress: quote.address,
    quoteSymbol: quote.symbol,
    quoteDecimals: quote.decimals,
    quoteClassification: stable.type,
    quoteStable: stable.stable,
    reserves: {
      ctg: ctgReserve.toString(),
      quote: quoteReserve.toString(),
      ctgRaw: ctgReserveRaw.toString(),
      quoteRaw: quoteReserveRaw.toString()
    },
    quotePerCtg,
    ctgPerQuote,
    stableQuoteTvlEstimate: stable.stable ? quoteReserve * 2 : null,
    source: {
      type: "polygon-rpc",
      pairReadAtSingleBlock: true
    },
    transactionSubmitted: false,
    signerLoaded: false,
    warnings: [
      "This is an instantaneous AMM reserve observation, not a manipulation-resistant oracle.",
      "Inspection does not designate this pair as canonical.",
      ...(stable.stable ? [] : ["Quote token is not classified as an approved stable quote, so this observation is not a fiat price."])
    ]
  };

  const out = argValue("--out") || process.env.CTG_MARKET_OBSERVATION_OUT;
  if (out) {
    const destination = path.resolve(process.cwd(), out);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, JSON.stringify(observation, null, 2) + "\n");
    console.log(`Market observation written to ${destination}`);
  } else {
    process.stdout.write(JSON.stringify(observation, null, 2) + "\n");
  }

  console.log("Read-only market inspection complete. No signer was loaded and no transaction was submitted.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
