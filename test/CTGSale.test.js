const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const { buildBuyersBatch } = require("../scripts/sale/plan-buyers");

const ctg = (value) => ethers.parseEther(String(value));
const usd = (value) => ethers.parseUnits(String(value), 6);

async function fixture() {
  const [owner, safe, operator, treasury, liquidity, buyer, outsider] = await ethers.getSigners();
  const Token = await ethers.getContractFactory("CTGOneV3");
  const token = await upgrades.deployProxy(Token, [owner.address], { initializer: "initialize", kind: "uups" });
  const usdc = await (await ethers.getContractFactory("MockUSDC")).deploy();

  const now = await time.latest();
  const terms = {
    price: usd("0.03"),
    minPurchase: usd(10),
    walletCap: usd(500),
    saleCap: usd(800),
    startTime: now,
    endTime: now + 30 * 24 * 3600,
  };
  const Sale = await ethers.getContractFactory("CTGSale");
  const sale = await Sale.deploy(
    token.target, usdc.target, safe.address, treasury.address, liquidity.address, 5000, terms
  );
  await sale.connect(safe).grantRole(await sale.OPERATOR_ROLE(), operator.address);
  await token.transfer(sale.target, ctg(100_000));
  await usdc.mint(buyer.address, usd(2000));
  await usdc.connect(buyer).approve(sale.target, usd(2000));

  return { token, usdc, sale, Sale, terms, owner, safe, operator, treasury, liquidity, buyer, outsider };
}

async function openFixture() {
  const context = await fixture();
  await context.sale.connect(context.operator).setBuyers([context.buyer.address], true);
  await context.sale.connect(context.safe).unpause();
  return context;
}

describe("CTGSale", function () {
  it("starts closed", async function () {
    const { sale, buyer } = await loadFixture(fixture);
    await expect(sale.connect(buyer).buy(ctg(1000), usd(30))).to.be.revertedWithCustomError(sale, "EnforcedPause");
  });

  it("delivers CTG and splits the payment without keeping any USDC", async function () {
    const { sale, token, usdc, buyer, treasury, liquidity } = await loadFixture(openFixture);

    await expect(sale.connect(buyer).buy(ctg(1000), usd(30)))
      .to.emit(sale, "Purchased").withArgs(buyer.address, ctg(1000), usd(30), usd(15));

    expect(await token.balanceOf(buyer.address)).to.equal(ctg(1000));
    expect(await usdc.balanceOf(liquidity.address)).to.equal(usd(15));
    expect(await usdc.balanceOf(treasury.address)).to.equal(usd(15));
    expect(await usdc.balanceOf(sale.target)).to.equal(0);
    expect(await sale.totalRaised()).to.equal(usd(30));
  });

  it("rounds the cost up so dust is never free", async function () {
    const { sale } = await loadFixture(openFixture);
    expect(await sale.quote(1n)).to.equal(1n);
  });

  it("only sells to verified buyers", async function () {
    const { sale, outsider } = await loadFixture(openFixture);
    await expect(sale.connect(outsider).buy(ctg(1000), usd(30)))
      .to.be.revertedWithCustomError(sale, "BuyerNotVerified");
  });

  it("enforces minimum, wallet cap, sale cap and the buyer's maximum cost", async function () {
    const { sale, usdc, operator, buyer, outsider } = await loadFixture(openFixture);
    const buy = (who, amount, max) => sale.connect(who).buy(ctg(amount), usd(max));

    await expect(buy(buyer, 100, 3)).to.be.revertedWithCustomError(sale, "BelowMinimum");
    await expect(buy(buyer, 1000, 29)).to.be.revertedWithCustomError(sale, "CostAboveMaximum");
    await buy(buyer, 16_000, 480);
    await expect(buy(buyer, 1000, 30)).to.be.revertedWithCustomError(sale, "WalletCapExceeded");

    await sale.connect(operator).setBuyers([outsider.address], true);
    await usdc.mint(outsider.address, usd(500));
    await usdc.connect(outsider).approve(sale.target, usd(500));
    await expect(buy(outsider, 16_000, 480)).to.be.revertedWithCustomError(sale, "SaleCapExceeded");
  });

  it("closes outside the sale window", async function () {
    const { sale, terms, buyer } = await loadFixture(openFixture);
    await time.increaseTo(terms.endTime);
    await expect(sale.connect(buyer).buy(ctg(1000), usd(30))).to.be.revertedWithCustomError(sale, "SaleClosed");
  });

  it("reverts the whole purchase if a token fee would short the buyer", async function () {
    const { sale, token, usdc, buyer, treasury } = await loadFixture(openFixture);
    await token.updateFees(100, treasury.address);
    await token.toggleFees(true);

    await expect(sale.connect(buyer).buy(ctg(1000), usd(30)))
      .to.be.revertedWithCustomError(sale, "IncompleteDelivery");
    expect(await usdc.balanceOf(buyer.address)).to.equal(usd(2000));
  });

  it("changes terms and recovers inventory only while paused and only by the admin", async function () {
    const { sale, token, terms, safe, operator, outsider } = await loadFixture(openFixture);

    await expect(sale.connect(safe).setTerms(terms)).to.be.revertedWithCustomError(sale, "ExpectedPause");
    await expect(sale.connect(safe).recover(token.target, safe.address, 1))
      .to.be.revertedWithCustomError(sale, "ExpectedPause");
    await expect(sale.connect(outsider).pause())
      .to.be.revertedWithCustomError(sale, "AccessControlUnauthorizedAccount");

    await sale.connect(operator).pause();
    await expect(sale.connect(operator).unpause())
      .to.be.revertedWithCustomError(sale, "AccessControlUnauthorizedAccount");
    await expect(sale.connect(operator).setTerms(terms))
      .to.be.revertedWithCustomError(sale, "AccessControlUnauthorizedAccount");
    await expect(sale.connect(safe).setTerms({ ...terms, price: 0 }))
      .to.be.revertedWithCustomError(sale, "InvalidConfiguration");

    await sale.connect(safe).recover(token.target, safe.address, ctg(100_000));
    expect(await token.balanceOf(safe.address)).to.equal(ctg(100_000));
  });

  it("builds a Safe batch that authorizes exactly the listed buyers", async function () {
    const { sale, operator, buyer, outsider } = await loadFixture(fixture);
    const batch = buildBuyersBatch(sale.target, `${buyer.address}\n# note\n\n${outsider.address}\n`, true, 1337);
    await operator.sendTransaction({ to: batch.transactions[0].to, data: batch.transactions[0].data });
    expect(await sale.allowed(buyer.address)).to.equal(true);
    expect(await sale.allowed(outsider.address)).to.equal(true);
    expect(() => buildBuyersBatch(sale.target, "0x123", true)).to.throw("line 1");
    expect(() => buildBuyersBatch(sale.target, `${buyer.address}\n${buyer.address}`, true)).to.throw("Duplicate");
  });

  it("rejects an invalid split or recipient", async function () {
    const { Sale, token, usdc, safe, terms } = await loadFixture(fixture);
    await expect(Sale.deploy(token.target, usdc.target, safe.address, safe.address, safe.address, 10_001, terms))
      .to.be.revertedWithCustomError(Sale, "InvalidConfiguration");
    await expect(Sale.deploy(token.target, usdc.target, safe.address, ethers.ZeroAddress, safe.address, 0, terms))
      .to.be.revertedWithCustomError(Sale, "InvalidConfiguration");
  });
});
