// Builds a Safe Transaction Builder file that authorizes (or removes) sale buyers.
// It never signs or sends anything.
//
//   npm run sale:plan-buyers -- --sale 0x... --buyers buyers.txt [--remove] [--chain 137]
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const MAX_BUYERS = 200;
const abi = new ethers.Interface(["function setBuyers(address[] buyers, bool isAllowed)"]);

function parseBuyers(text) {
  const buyers = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    if (!ethers.isAddress(line) || line === ethers.ZeroAddress) {
      throw new Error(`Invalid address on line ${index + 1}.`);
    }
    const address = ethers.getAddress(line);
    if (buyers.includes(address)) throw new Error(`Duplicate address on line ${index + 1}.`);
    buyers.push(address);
  });
  if (buyers.length === 0 || buyers.length > MAX_BUYERS) {
    throw new Error(`Provide between 1 and ${MAX_BUYERS} addresses.`);
  }
  return buyers;
}

function buildBuyersBatch(sale, text, isAllowed, chainId = 137) {
  const to = ethers.getAddress(sale);
  const buyers = parseBuyers(text);
  return {
    version: "1.0",
    chainId: String(chainId),
    createdAt: Date.now(),
    meta: { name: `CTG sale: ${isAllowed ? "authorize" : "remove"} ${buyers.length} buyer(s)` },
    transactions: [{ to, value: "0", data: abi.encodeFunctionData("setBuyers", [buyers, isAllowed]) }],
  };
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main() {
  const sale = argValue("--sale");
  const file = argValue("--buyers");
  if (!sale || !file) throw new Error("Usage: --sale 0x... --buyers buyers.txt [--remove] [--chain 137]");
  const batch = buildBuyersBatch(
    sale,
    fs.readFileSync(path.resolve(process.cwd(), file), "utf8"),
    !process.argv.includes("--remove"),
    Number(argValue("--chain") || 137)
  );
  fs.writeFileSync("sale-buyers-transaction.json", `${JSON.stringify(batch, null, 2)}\n`);
  console.log(`${batch.meta.name}. Written to sale-buyers-transaction.json. Nothing was signed or sent.`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message || error);
    process.exit(1);
  }
}

module.exports = { parseBuyers, buildBuyersBatch };
