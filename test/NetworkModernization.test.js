const fs = require("fs");
const path = require("path");
const { expect } = require("chai");

function read(relativePath) {
  return fs.readFileSync(path.resolve(__dirname, "..", relativePath), "utf8");
}

describe("Polygon network modernization", function () {
  it("uses current Polygon PoS and Amoy RPC defaults", function () {
    const config = read("hardhat.config.js");
    expect(config).to.include('const POLYGON_MAINNET_RPC = "https://polygon.drpc.org"');
    expect(config).to.include('const POLYGON_AMOY_RPC = "https://polygon-amoy-bor-rpc.publicnode.com"');
    expect(config).to.include("chainId: 137");
    expect(config).to.include("chainId: 80002");
    expect(config).not.to.match(/\bmumbai\s*:/i);
  });

  it("retires the Mumbai deployment command", function () {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["deploy:mumbai"]).to.equal(undefined);
    expect(pkg.scripts["network:doctor"]).to.equal("node scripts/network/doctor.js");
    expect(pkg.scripts["network:polygon"]).to.include("--network polygon");
    expect(pkg.scripts["network:amoy"]).to.include("--network amoy");
  });

  it("keeps the network doctor read-only", function () {
    const doctor = read("scripts/network/doctor.js");
    expect(doctor).to.include('signing: "disabled"');
    expect(doctor).not.to.include("PRIVATE_KEY");
    expect(doctor).not.to.include("getSigner");
    expect(doctor).not.to.include("sendTransaction");
    expect(doctor).not.to.include("eth_sendTransaction");
    expect(doctor).not.to.include("eth_sendRawTransaction");
  });

  it("requires explicit mainnet signing opt-in", function () {
    const config = read("hardhat.config.js");
    expect(config).to.include('process.env.CTG_MAINNET_SIGNING_ENABLED === "true"');
    expect(config).to.include("accounts: polygonAccounts");
  });

  it("uses EIP-1193 chain switching before wallet signing", function () {
    const helper = read("frontend/walletNetwork.js");
    const widget = read("frontend/CTGTokenWidget.jsx");
    expect(helper).to.include("wallet_switchEthereumChain");
    expect(helper).to.include("wallet_addEthereumChain");
    expect(helper).to.include("eth_chainId");
    expect(widget).to.include("await ensureWalletNetwork(window.ethereum, network)");
    expect(widget).to.include("accountsChanged");
    expect(widget).to.include("chainChanged");
  });

  it("keeps the full GitHub Actions suite manual-only", function () {
    const workflow = read(".github/workflows/ci-cd.yml");
    expect(workflow).to.match(/^\s*workflow_dispatch:/m);
    expect(workflow).not.to.match(/^\s*push:/m);
    expect(workflow).not.to.match(/^\s*pull_request:/m);
  });

  it("disables Dependabot version-update PRs", function () {
    const dependabot = read(".github/dependabot.yml");
    const disabledLimits = dependabot.match(/open-pull-requests-limit:\s*0/g) || [];
    expect(disabledLimits).to.have.length(2);
  });
});
