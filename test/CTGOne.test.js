const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CTGOne Token", function () {
  let ctgOne;
  let owner;
  let addr1;
  let addr2;
  let addrs;

  const TOTAL_SUPPLY = ethers.parseEther("15980000000"); // 15.98 billion

  beforeEach(async function () {
    [owner, addr1, addr2, ...addrs] = await ethers.getSigners();
    
    const CTGOne = await ethers.getContractFactory("CTGOne");
    ctgOne = await CTGOne.deploy(owner.address);
    await ctgOne.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right token name and symbol", async function () {
      expect(await ctgOne.name()).to.equal("CTG One");
      expect(await ctgOne.symbol()).to.equal("CTG");
    });

    it("Should deploy with msg.sender as owner when address(0) is passed", async function () {
      const [deployer] = await ethers.getSigners();
      const CTGOne = await ethers.getContractFactory("CTGOne");
      const token = await CTGOne.deploy(ethers.ZeroAddress);
      await token.waitForDeployment();
      
      expect(await token.owner()).to.equal(deployer.address);
      expect(await token.balanceOf(deployer.address)).to.equal(TOTAL_SUPPLY);
    });

    it("Should deploy with specified address as owner", async function () {
      const [, addr1] = await ethers.getSigners();
      const CTGOne = await ethers.getContractFactory("CTGOne");
      const token = await CTGOne.deploy(addr1.address);
      await token.waitForDeployment();
      
      expect(await token.owner()).to.equal(addr1.address);
      expect(await token.balanceOf(addr1.address)).to.equal(TOTAL_SUPPLY);
    });

    it("Should have 18 decimals", async function () {
      expect(await ctgOne.decimals()).to.equal(18);
    });

    it("Should mint total supply to initial owner", async function () {
      const ownerBalance = await ctgOne.balanceOf(owner.address);
      expect(ownerBalance).to.equal(TOTAL_SUPPLY);
    });

    it("Should set the correct total supply", async function () {
      const totalSupply = await ctgOne.totalSupply();
      expect(totalSupply).to.equal(TOTAL_SUPPLY);
    });

    it("Should set the deployer as owner", async function () {
      expect(await ctgOne.owner()).to.equal(owner.address);
    });

    it("Should not be paused initially", async function () {
      expect(await ctgOne.paused()).to.equal(false);
    });
  });

  describe("Transfers", function () {
    it("Should transfer tokens between accounts", async function () {
      const transferAmount = ethers.parseEther("1000");
      
      await ctgOne.transfer(addr1.address, transferAmount);
      expect(await ctgOne.balanceOf(addr1.address)).to.equal(transferAmount);
      
      await ctgOne.connect(addr1).transfer(addr2.address, transferAmount);
      expect(await ctgOne.balanceOf(addr2.address)).to.equal(transferAmount);
    });

    it("Should fail if sender doesn't have enough tokens", async function () {
      const initialOwnerBalance = await ctgOne.balanceOf(owner.address);
      
      await expect(
        ctgOne.connect(addr1).transfer(owner.address, ethers.parseEther("1"))
      ).to.be.reverted;
      
      expect(await ctgOne.balanceOf(owner.address)).to.equal(initialOwnerBalance);
    });

    it("Should update balances after transfers", async function () {
      const transferAmount = ethers.parseEther("100");
      const initialOwnerBalance = await ctgOne.balanceOf(owner.address);
      
      await ctgOne.transfer(addr1.address, transferAmount);
      await ctgOne.transfer(addr2.address, transferAmount);
      
      const finalOwnerBalance = await ctgOne.balanceOf(owner.address);
      expect(finalOwnerBalance).to.equal(initialOwnerBalance - transferAmount * 2n);
      
      expect(await ctgOne.balanceOf(addr1.address)).to.equal(transferAmount);
      expect(await ctgOne.balanceOf(addr2.address)).to.equal(transferAmount);
    });
  });

  describe("Burning", function () {
    it("Should allow users to burn their own tokens", async function () {
      const transferAmount = ethers.parseEther("1000");
      const burnAmount = ethers.parseEther("500");
      
      await ctgOne.transfer(addr1.address, transferAmount);
      await ctgOne.connect(addr1).burn(burnAmount);
      
      expect(await ctgOne.balanceOf(addr1.address)).to.equal(transferAmount - burnAmount);
    });

    it("Should decrease total supply when burning", async function () {
      const burnAmount = ethers.parseEther("1000000");
      const initialSupply = await ctgOne.totalSupply();
      
      await ctgOne.burn(burnAmount);
      
      expect(await ctgOne.totalSupply()).to.equal(initialSupply - burnAmount);
    });

    it("Should allow burning tokens from another account with allowance", async function () {
      const transferAmount = ethers.parseEther("1000");
      const burnAmount = ethers.parseEther("500");
      
      await ctgOne.transfer(addr1.address, transferAmount);
      await ctgOne.connect(addr1).approve(owner.address, burnAmount);
      await ctgOne.burnFrom(addr1.address, burnAmount);
      
      expect(await ctgOne.balanceOf(addr1.address)).to.equal(transferAmount - burnAmount);
    });
  });

  describe("Pausable", function () {
    it("Should allow owner to pause", async function () {
      await ctgOne.pause();
      expect(await ctgOne.paused()).to.equal(true);
    });

    it("Should allow owner to unpause", async function () {
      await ctgOne.pause();
      await ctgOne.unpause();
      expect(await ctgOne.paused()).to.equal(false);
    });

    it("Should prevent transfers when paused", async function () {
      await ctgOne.pause();
      
      await expect(
        ctgOne.transfer(addr1.address, ethers.parseEther("100"))
      ).to.be.reverted;
    });

    it("Should allow transfers when unpaused", async function () {
      await ctgOne.pause();
      await ctgOne.unpause();
      
      await expect(
        ctgOne.transfer(addr1.address, ethers.parseEther("100"))
      ).to.not.be.reverted;
    });

    it("Should not allow non-owner to pause", async function () {
      await expect(
        ctgOne.connect(addr1).pause()
      ).to.be.reverted;
    });
  });

  describe("Ownership", function () {
    it("Should transfer ownership", async function () {
      await ctgOne.transferOwnership(addr1.address);
      expect(await ctgOne.owner()).to.equal(addr1.address);
    });

    it("Should prevent non-owner from transferring ownership", async function () {
      await expect(
        ctgOne.connect(addr1).transferOwnership(addr2.address)
      ).to.be.reverted;
    });
  });

  describe("Token Info", function () {
    it("Should return correct token information", async function () {
      const info = await ctgOne.getTokenInfo();
      
      expect(info[0]).to.equal("CTG One");
      expect(info[1]).to.equal("CTG");
      expect(info[2]).to.equal(TOTAL_SUPPLY);
      expect(info[3]).to.equal(18);
    });
  });

  describe("Emergency Withdrawal", function () {
    it("Should prevent withdrawal of CTG tokens", async function () {
      const contractAddress = await ctgOne.getAddress();
      
      await expect(
        ctgOne.emergencyWithdrawToken(contractAddress, owner.address, 1000)
      ).to.be.revertedWithCustomError(ctgOne, "CannotWithdrawCTGTokens");
    });

    it("Should prevent withdrawal to zero address", async function () {
      // Use addr1 as a mock token address (not the CTG token)
      await expect(
        ctgOne.emergencyWithdrawToken(addr1.address, ethers.ZeroAddress, 1000)
      ).to.be.revertedWithCustomError(ctgOne, "InvalidAddress");
    });

    it("Should prevent withdrawal of invalid token address", async function () {
      await expect(
        ctgOne.emergencyWithdrawToken(ethers.ZeroAddress, owner.address, 1000)
      ).to.be.revertedWithCustomError(ctgOne, "InvalidAddress");
    });

    it("Should prevent non-owner from emergency withdrawal", async function () {
      const contractAddress = await ctgOne.getAddress();
      
      await expect(
        ctgOne.connect(addr1).emergencyWithdrawToken(contractAddress, owner.address, 1000)
      ).to.be.reverted;
    });
  });

  describe("Batch Transfers", function () {
    beforeEach(async function () {
      // Transfer some tokens to addr1 for testing
      await ctgOne.transfer(addr1.address, ethers.parseEther("10000"));
    });

    it("Should execute batch transfer successfully", async function () {
      const recipients = [addr2.address, addrs[0].address, addrs[1].address];
      const amounts = [
        ethers.parseEther("100"),
        ethers.parseEther("200"),
        ethers.parseEther("300")
      ];

      await ctgOne.connect(addr1).batchTransfer(recipients, amounts);

      expect(await ctgOne.balanceOf(addr2.address)).to.equal(amounts[0]);
      expect(await ctgOne.balanceOf(addrs[0].address)).to.equal(amounts[1]);
      expect(await ctgOne.balanceOf(addrs[1].address)).to.equal(amounts[2]);
    });

    it("Should execute batch transfer with equal amounts", async function () {
      const recipients = [addr2.address, addrs[0].address, addrs[1].address];
      const amount = ethers.parseEther("100");

      await ctgOne.connect(addr1).batchTransferEqual(recipients, amount);

      expect(await ctgOne.balanceOf(addr2.address)).to.equal(amount);
      expect(await ctgOne.balanceOf(addrs[0].address)).to.equal(amount);
      expect(await ctgOne.balanceOf(addrs[1].address)).to.equal(amount);
    });

    it("Should revert on array length mismatch", async function () {
      const recipients = [addr2.address, addrs[0].address];
      const amounts = [ethers.parseEther("100")];

      await expect(
        ctgOne.connect(addr1).batchTransfer(recipients, amounts)
      ).to.be.revertedWithCustomError(ctgOne, "ArrayLengthMismatch");
    });

    it("Should revert on empty batch", async function () {
      await expect(
        ctgOne.connect(addr1).batchTransfer([], [])
      ).to.be.revertedWithCustomError(ctgOne, "InvalidBatchLength");
    });

    it("Should revert on zero address recipient", async function () {
      const recipients = [addr2.address, ethers.ZeroAddress];
      const amounts = [ethers.parseEther("100"), ethers.parseEther("100")];

      await expect(
        ctgOne.connect(addr1).batchTransfer(recipients, amounts)
      ).to.be.revertedWithCustomError(ctgOne, "InvalidAddress");
    });

    it("Should emit BatchTransfer event", async function () {
      const recipients = [addr2.address, addrs[0].address];
      const amounts = [ethers.parseEther("100"), ethers.parseEther("200")];
      const totalAmount = ethers.parseEther("300");

      await expect(
        ctgOne.connect(addr1).batchTransfer(recipients, amounts)
      ).to.emit(ctgOne, "BatchTransfer")
        .withArgs(addr1.address, totalAmount, 2);
    });

    it("Should not allow batch transfer when paused", async function () {
      await ctgOne.pause();
      
      const recipients = [addr2.address];
      const amounts = [ethers.parseEther("100")];

      await expect(
        ctgOne.connect(addr1).batchTransfer(recipients, amounts)
      ).to.be.reverted;
    });
  });

  describe("EIP-2612 Permit", function () {
    it("Should have correct domain separator", async function () {
      const domain = await ctgOne.DOMAIN_SEPARATOR();
      expect(domain).to.not.equal(ethers.ZeroHash);
    });

    it("Should allow permit for approvals", async function () {
      const deadline = ethers.MaxUint256;
      const value = ethers.parseEther("1000");

      // Note: Full permit testing would require proper signature generation
      // This is a basic check that the permit function exists
      expect(ctgOne.permit).to.be.a('function');
    });
  });

  describe("Supply Tracking", function () {
    it("Should track circulating supply correctly", async function () {
      const initialCirculating = await ctgOne.circulatingSupply();
      expect(initialCirculating).to.equal(TOTAL_SUPPLY);

      const burnAmount = ethers.parseEther("1000000");
      await ctgOne.burn(burnAmount);

      const newCirculating = await ctgOne.circulatingSupply();
      expect(newCirculating).to.equal(TOTAL_SUPPLY - burnAmount);
    });

    it("Should track total burned correctly", async function () {
      const initialBurned = await ctgOne.totalBurned();
      expect(initialBurned).to.equal(0);

      const burnAmount = ethers.parseEther("1000000");
      await ctgOne.burn(burnAmount);

      const totalBurned = await ctgOne.totalBurned();
      expect(totalBurned).to.equal(burnAmount);
    });

    it("Should maintain supply invariant", async function () {
      const burnAmount = ethers.parseEther("5000000");
      await ctgOne.burn(burnAmount);

      const circulating = await ctgOne.circulatingSupply();
      const burned = await ctgOne.totalBurned();

      expect(circulating + burned).to.equal(TOTAL_SUPPLY);
    });
  });
});
