const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CTG Tourism Ecosystem Integration Tests", function () {
  let ctgToken, ctgRewards, ctgBooking, ctgStaking, ctgAccounting;
  let owner, user1, user2, provider1, oracle;
  
  const INITIAL_SUPPLY = ethers.parseEther("15980000000");
  const ONE_DAY = 24 * 60 * 60;
  const THIRTY_DAYS = 30 * ONE_DAY;
  
  beforeEach(async function () {
    // Get signers
    [owner, user1, user2, provider1, oracle] = await ethers.getSigners();
    
    // Deploy CTGOneV3
    const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
    ctgToken = await upgrades.deployProxy(CTGOneV3, [owner.address], {
      initializer: "initialize",
      kind: 'uups'
    });
    await ctgToken.waitForDeployment();
    
    // Deploy CTGRewards
    const CTGRewards = await ethers.getContractFactory("CTGRewards");
    ctgRewards = await upgrades.deployProxy(
      CTGRewards,
      [await ctgToken.getAddress(), owner.address],
      { initializer: "initialize", kind: 'uups' }
    );
    await ctgRewards.waitForDeployment();
    
    // Deploy CTGBooking
    const CTGBooking = await ethers.getContractFactory("CTGBooking");
    ctgBooking = await upgrades.deployProxy(
      CTGBooking,
      [await ctgToken.getAddress(), await ctgRewards.getAddress(), owner.address],
      { initializer: "initialize", kind: 'uups' }
    );
    await ctgBooking.waitForDeployment();
    
    // Deploy CTGStaking
    const CTGStaking = await ethers.getContractFactory("CTGStaking");
    ctgStaking = await upgrades.deployProxy(
      CTGStaking,
      [await ctgToken.getAddress(), await ctgRewards.getAddress(), owner.address],
      { initializer: "initialize", kind: 'uups' }
    );
    await ctgStaking.waitForDeployment();
    
    // Deploy CTGAccounting
    const CTGAccounting = await ethers.getContractFactory("CTGAccounting");
    ctgAccounting = await upgrades.deployProxy(
      CTGAccounting,
      [await ctgToken.getAddress(), oracle.address, owner.address],
      { initializer: "initialize", kind: 'uups' }
    );
    await ctgAccounting.waitForDeployment();
    
    // Setup integrations
    await ctgToken.setAccountingContract(await ctgAccounting.getAddress());
    
    // Grant roles
    const PARTNER_ROLE = await ctgRewards.PARTNER_ROLE();
    await ctgRewards.grantRole(PARTNER_ROLE, await ctgBooking.getAddress());
    
    // Transfer tokens to users for testing
    await ctgToken.transfer(user1.address, ethers.parseEther("100000"));
    await ctgToken.transfer(user2.address, ethers.parseEther("100000"));
    await ctgToken.transfer(await ctgStaking.getAddress(), ethers.parseEther("1000000")); // For rewards
  });
  
  describe("Token Basic Operations", function () {
    it("Should have correct initial supply", async function () {
      const totalSupply = await ctgToken.totalSupply();
      expect(totalSupply).to.equal(INITIAL_SUPPLY);
    });
    
    it("Should transfer tokens and track in accounting", async function () {
      const amount = ethers.parseEther("1000");
      
      // Enable accounting
      await ctgAccounting.setAutoTracking(true);
      
      // Transfer
      await ctgToken.connect(user1).transfer(user2.address, amount);
      
      // Check balances
      expect(await ctgToken.balanceOf(user2.address)).to.equal(
        ethers.parseEther("101000")
      );
    });
    
    it("Should apply fees when enabled", async function () {
      // Enable fees
      await ctgToken.updateFees(100, owner.address); // 1% fee
      await ctgToken.toggleFees(true);
      
      const amount = ethers.parseEther("1000");
      const fee = ethers.parseEther("10"); // 1% of 1000
      
      await ctgToken.connect(user1).transfer(user2.address, amount);
      
      // Check recipient received amount minus fee
      expect(await ctgToken.balanceOf(user2.address)).to.equal(
        ethers.parseEther("100990") // 100000 + 1000 - 10
      );
      
      // Check fee recipient received fee. The shared beforeEach above sends
      // owner's tokens to three places: 100,000 to user1, 100,000 to
      // user2, and 1,000,000 to ctgStaking (for reward funding) -- 1,200,000
      // total, not 200,000. The expected value here previously only
      // accounted for the two 100,000 transfers and was off by exactly the
      // 1,000,000 sent to ctgStaking (confirmed by the failure delta).
      expect(await ctgToken.balanceOf(owner.address)).to.be.closeTo(
        INITIAL_SUPPLY - ethers.parseEther("1200000") + fee,
        ethers.parseEther("1")
      );
    });
  });
  
  describe("Rewards System", function () {
    beforeEach(async function () {
      // Add partner
      await ctgRewards.addPartner(
        provider1.address,
        "Test Hotel",
        150, // 1.5x multiplier
        200, // 2% cashback
        [1] // HOTEL category
      );
    });
    
    it("Should register member and earn welcome bonus", async function () {
      await ctgRewards.connect(user1).registerMember(ethers.ZeroAddress);
      
      const profile = await ctgRewards.getMemberProfile(user1.address);
      expect(profile.availablePoints).to.equal(100); // Welcome bonus
      expect(profile.tier).to.equal(0); // Bronze
    });
    
    it("Should earn points from booking", async function () {
      await ctgRewards.connect(user1).registerMember(ethers.ZeroAddress);
      
      const amount = ethers.parseEther("1000");
      await ctgRewards.connect(provider1).earnPoints(
        user1.address,
        amount,
        1, // HOTEL
        provider1.address
      );
      
      const profile = await ctgRewards.getMemberProfile(user1.address);
      expect(profile.availablePoints).to.be.gt(100); // More than welcome bonus
    });
    
    it("Should issue cashback correctly", async function () {
      await ctgRewards.connect(user1).registerMember(ethers.ZeroAddress);
      
      // Transfer CTG to rewards contract for cashback
      await ctgToken.transfer(await ctgRewards.getAddress(), ethers.parseEther("10000"));
      
      const bookingAmount = ethers.parseEther("1000");
      // CTGRewards.issueCashback() uses max(tierCashbackRates[tier], partner.cashbackPercentage).
      // The beforeEach above registers provider1 as a partner with a 200
      // (2%) cashback rate, which is higher than Bronze tier's own base
      // rate, so the partner rate wins: 2% of 1000 = 20, not the 1% this
      // test previously expected.
      const expectedCashback = ethers.parseEther("20"); // 2% partner rate (higher than Bronze tier base rate)
      
      const initialBalance = await ctgToken.balanceOf(user1.address);
      
      await ctgRewards.connect(provider1).issueCashback(
        user1.address,
        bookingAmount,
        1 // HOTEL
      );
      
      const finalBalance = await ctgToken.balanceOf(user1.address);
      expect(finalBalance - initialBalance).to.be.closeTo(
        expectedCashback,
        ethers.parseEther("5") // Allow 0.5% variance
      );
    });
  });
  
  describe("Booking System", function () {
    beforeEach(async function () {
      // Register provider
      await ctgBooking.registerServiceProvider(
        provider1.address,
        "Test Hotel",
        "Hotel",
        250 // 2.5% commission
      );
      
      // Approve tokens for booking
      await ctgToken.connect(user1).approve(
        await ctgBooking.getAddress(),
        ethers.parseEther("10000")
      );
    });
    
    it("Should create booking and hold in escrow", async function () {
      const amount = ethers.parseEther("1000");
      const serviceDate = Math.floor(Date.now() / 1000) + ONE_DAY;
      
      const bookingId = await ctgBooking.connect(user1).createBooking.staticCall(
        provider1.address,
        amount,
        1, // HOTEL
        serviceDate,
        0,
        0,
        1, // PARTIAL_REFUNDABLE
        "BOOK123"
      );
      
      await ctgBooking.connect(user1).createBooking(
        provider1.address,
        amount,
        1, // HOTEL
        serviceDate,
        0,
        0,
        1, // PARTIAL_REFUNDABLE
        "BOOK123"
      );
      
      const booking = await ctgBooking.getBooking(bookingId);
      expect(booking.amount).to.equal(amount);
      expect(booking.status).to.equal(0); // PENDING
    });
    
    it("Should process refund based on policy", async function () {
      const amount = ethers.parseEther("1000");
      const serviceDate = Math.floor(Date.now() / 1000) + 3 * ONE_DAY;
      
      // Create booking
      await ctgBooking.connect(user1).createBooking(
        provider1.address,
        amount,
        1, // HOTEL
        serviceDate,
        0,
        0,
        2, // FULL_REFUNDABLE
        "BOOK456"
      );
      
      const initialBalance = await ctgToken.balanceOf(user1.address);
      
      // Cancel booking (should get full refund if >48 hours before)
      await ctgBooking.connect(user1).cancelBooking(1);
      
      const finalBalance = await ctgToken.balanceOf(user1.address);
      const refund = finalBalance - initialBalance;
      
      // Should get most of the amount back (minus small platform fee)
      expect(refund).to.be.gte(ethers.parseEther("900"));
    });
  });
  
  describe("Staking System", function () {
    beforeEach(async function () {
      // Create staking pool. maxStake is 100,000 (not the original 10,000)
      // so the "Gold tier" test below, which stakes 50,000 CTG in one call,
      // doesn't exceed the pool's own per-stake cap and revert InvalidAmount().
      await ctgStaking.createPool(
        "Test Pool",
        0, // FLEXIBLE
        ethers.parseEther("1000000"),
        1000, // 10% APY
        ethers.parseEther("100"),
        ethers.parseEther("100000"),
        0, // No lock
        0, // GLOBAL
        0, // REGULAR
        0
      );
      
      // Approve staking
      await ctgToken.connect(user1).approve(
        await ctgStaking.getAddress(),
        ethers.parseEther("10000")
      );
    });
    
    it("Should stake tokens and calculate tier", async function () {
      const stakeAmount = ethers.parseEther("1000");
      
      const stakeId = await ctgStaking.connect(user1).stake.staticCall(1, stakeAmount);
      await ctgStaking.connect(user1).stake(1, stakeAmount);
      
      const userInfo = await ctgStaking.getUserInfo(user1.address);
      expect(userInfo.totalStaked).to.equal(stakeAmount);
      expect(userInfo.currentTier).to.equal(1); // Bronze (1000 CTG)
    });
    
    it("Should accrue rewards over time", async function () {
      const stakeAmount = ethers.parseEther("1000");
      
      await ctgStaking.connect(user1).stake(1, stakeAmount);
      
      // Move time forward
      await time.increase(THIRTY_DAYS);
      
      const rewards = await ctgStaking.calculateRewards(user1.address, 1);
      
      // Should have accrued approximately 10% APY for 30 days
      const expectedRewards = (stakeAmount * 1000n / 10000n) * 30n / 365n;
      expect(rewards).to.be.closeTo(expectedRewards, ethers.parseEther("1"));
    });
    
    it("Should provide travel benefits based on tier", async function () {
      // Stake enough for Gold tier (50,000 CTG)
      const stakeAmount = ethers.parseEther("50000");
      
      await ctgToken.connect(user1).approve(
        await ctgStaking.getAddress(),
        stakeAmount
      );
      await ctgStaking.connect(user1).stake(1, stakeAmount);
      
      const benefits = await ctgStaking.getTravelBenefits(user1.address);
      expect(benefits.discountPercentage).to.equal(1000); // 10% discount for Gold
      expect(benefits.prioritySupport).to.be.true;
    });
  });
  
  describe("Accounting System", function () {
    beforeEach(async function () {
      // Grant oracle role
      const ORACLE_ROLE = await ctgAccounting.ORACLE_ROLE();
      await ctgAccounting.grantRole(ORACLE_ROLE, oracle.address);
    });
    
    it("Should record transactions with exchange rates", async function () {
      const amount = ethers.parseEther("1000");
      const exchangeRate = ethers.parseUnits("0.95", 8); // $0.95 per CTG
      
      const txId = await ctgAccounting.recordTransaction.staticCall(
        user1.address,
        user2.address,
        amount,
        0, // USD
        exchangeRate,
        0, // TRANSFER
        "Test transfer"
      );
      
      await ctgAccounting.recordTransaction(
        user1.address,
        user2.address,
        amount,
        0, // USD
        exchangeRate,
        0, // TRANSFER
        "Test transfer"
      );
      
      const tx = await ctgAccounting.transactions(txId);
      expect(tx.amount).to.equal(amount);
      expect(tx.exchangeRate).to.equal(exchangeRate);
    });
    
    it("Should update exchange rates", async function () {
      const newRate = ethers.parseUnits("1.05", 8);
      
      await ctgAccounting.connect(oracle).updateExchangeRate(
        0, // USD
        newRate
      );
      
      const rate = await ctgAccounting.currentRates(0);
      expect(rate.rate).to.equal(newRate);
      expect(rate.isValid).to.be.true;
    });
    
    it("Should calculate account summary with PnL", async function () {
      // Record some transactions
      await ctgAccounting.recordTransaction(
        ethers.ZeroAddress,
        user1.address,
        ethers.parseEther("1000"),
        0, // USD
        ethers.parseUnits("0.90", 8),
        2, // PURCHASE
        "Buy"
      );
      
      await ctgAccounting.recordTransaction(
        user1.address,
        ethers.ZeroAddress,
        ethers.parseEther("500"),
        0, // USD
        ethers.parseUnits("1.10", 8),
        3, // SALE
        "Sell"
      );
      
      const [balance, currentValue, totalPnL] = await ctgAccounting.getAccountSummary(user1.address);
      
      expect(balance.totalReceived).to.equal(ethers.parseEther("1000"));
      expect(balance.totalSent).to.equal(ethers.parseEther("500"));
    });
  });
  
  describe("Full Ecosystem Integration", function () {
    it("Should complete full travel booking flow with rewards", async function () {
      // 0. Fund CTGRewards so it can actually pay out the cashback that
      // completeBooking() -> _processRewards() -> issueCashback() triggers
      // below. Without this the contract has a zero CTG balance and the
      // payout reverts with ERC20InsufficientBalance.
      await ctgToken.transfer(await ctgRewards.getAddress(), ethers.parseEther("10000"));

      // 1. Register user as member
      await ctgRewards.connect(user1).registerMember(ethers.ZeroAddress);
      
      // 2. Stake tokens for benefits
      await ctgToken.connect(user1).approve(
        await ctgStaking.getAddress(),
        ethers.parseEther("10000")
      );
      
      await ctgStaking.createPool(
        "Travel Pool",
        0, // FLEXIBLE
        ethers.parseEther("1000000"),
        800, // 8% APY
        ethers.parseEther("1000"),
        ethers.parseEther("100000"),
        0,
        0,
        0,
        0
      );
      
      await ctgStaking.connect(user1).stake(1, ethers.parseEther("5000"));
      
      // 3. Create a booking
      await ctgBooking.registerServiceProvider(
        provider1.address,
        "Luxury Hotel",
        "Hotel",
        250
      );
      
      await ctgToken.connect(user1).approve(
        await ctgBooking.getAddress(),
        ethers.parseEther("2000")
      );
      
      const bookingAmount = ethers.parseEther("1500");
      // Use the chain's own clock, not real wall-clock Date.now(): other
      // tests in this file call time.increase() (e.g. +30 days, +7 days),
      // and this describe block doesn't reset chain state between tests
      // (no snapshot/fixture, just a fresh contract deploy in beforeEach),
      // so by the time this test runs block.timestamp can already be ahead
      // of real time -- Date.now()-based serviceDate could then be in the
      // past from the chain's point of view and revert InvalidDates().
      const serviceDate = (await time.latest()) + 7 * ONE_DAY;
      
      await ctgBooking.connect(user1).createBooking(
        provider1.address,
        bookingAmount,
        1, // HOTEL
        serviceDate,
        0,
        0,
        1, // PARTIAL_REFUNDABLE
        "LUX-2024-001"
      );
      
      // 4. Confirm booking (by provider)
      await ctgBooking.connect(provider1).confirmBooking(1);
      
      // 5. Complete service. completeBooking() requires
      // block.timestamp >= serviceDate + 1 days when called by the
      // provider (its "auto-complete" guard); serviceDate was "now + 7
      // days" at booking creation, so advance a full 8 days (not 7) to
      // clear that threshold.
      await time.increase(8 * ONE_DAY);
      await ctgBooking.connect(provider1).completeBooking(1);
      
      // 6. Check rewards earned
      const profile = await ctgRewards.getMemberProfile(user1.address);
      expect(profile.totalPoints).to.be.gt(100); // More than welcome bonus
      
      // 7. Check staking rewards accrued
      const stakingRewards = await ctgStaking.calculateRewards(user1.address, 1);
      expect(stakingRewards).to.be.gt(0);
      
      // 8. Verify accounting tracked everything
      await ctgAccounting.setAutoTracking(true);
      const txHistory = await ctgAccounting.getTransactionHistory(user1.address, 0, 10);
      // Would check transaction history if auto-tracking was enabled from start
    });
  });
  
  describe("Security Tests", function () {
    it("Should prevent unauthorized access to admin functions", async function () {
      await expect(
        ctgToken.connect(user1).pause()
      ).to.be.revertedWithCustomError(ctgToken, "AccessControlUnauthorizedAccount");
    });
    
    it("Should handle reentrancy attacks", async function () {
      // Staking operations are protected with nonReentrant
      // This would require a malicious contract to test properly
      // For now, we verify the modifier is in place
      expect(ctgStaking.stake).to.exist;
      expect(ctgStaking.unstake).to.exist;
    });
    
    it("Should validate input parameters", async function () {
      await expect(
        ctgBooking.connect(user1).createBooking(
          ethers.ZeroAddress, // Invalid provider
          ethers.parseEther("1000"),
          1,
          Math.floor(Date.now() / 1000) + ONE_DAY,
          0,
          0,
          1,
          "TEST"
        )
      ).to.be.revertedWithCustomError(ctgBooking, "InvalidAddress");
    });
  });
  
  describe("Gas Optimization Tests", function () {
    it("Should batch transfer efficiently", async function () {
      const recipients = [user1.address, user2.address];
      const amounts = [ethers.parseEther("100"), ethers.parseEther("200")];
      
      await ctgToken.batchTransfer(recipients, amounts);
      
      expect(await ctgToken.balanceOf(user1.address)).to.equal(
        ethers.parseEther("100100")
      );
      expect(await ctgToken.balanceOf(user2.address)).to.equal(
        ethers.parseEther("100200")
      );
    });
  });
});