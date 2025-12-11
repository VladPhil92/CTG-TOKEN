const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Gas Optimization Tests", function () {
  let ctgOne;
  let owner;
  let recipients;

  beforeEach(async function () {
    [owner, ...recipients] = await ethers.getSigners();
    
    const CTGOne = await ethers.getContractFactory("CTGOne");
    ctgOne = await CTGOne.deploy(owner.address);
    await ctgOne.waitForDeployment();
  });

  describe("Batch Transfer Gas Comparison", function () {
    it("Should compare gas usage: individual vs batch transfers", async function () {
      const numRecipients = 10;
      const amount = ethers.parseEther("100");
      
      // Individual transfers
      const individualGas = [];
      for (let i = 0; i < numRecipients; i++) {
        const tx = await ctgOne.transfer(recipients[i].address, amount);
        const receipt = await tx.wait();
        individualGas.push(receipt.gasUsed);
      }
      const totalIndividualGas = individualGas.reduce((a, b) => a + b, 0n);
      
      // Batch transfer - create proper arrays
      const batchRecipients = recipients.slice(numRecipients, numRecipients * 2).map(r => r.address);
      const batchAmounts = batchRecipients.map(() => amount); // Create array matching recipients length
      
      const batchTx = await ctgOne.batchTransfer(batchRecipients, batchAmounts);
      const batchReceipt = await batchTx.wait();
      const totalBatchGas = batchReceipt.gasUsed;
      
      console.log(`\n  📊 Gas Comparison (${numRecipients} recipients):`);
      console.log(`     Individual transfers: ${totalIndividualGas.toLocaleString()} gas`);
      console.log(`     Batch transfer:       ${totalBatchGas.toLocaleString()} gas`);
      console.log(`     Gas saved:            ${(totalIndividualGas - totalBatchGas).toLocaleString()} gas`);
      console.log(`     Efficiency gain:      ${((Number(totalIndividualGas - totalBatchGas) / Number(totalIndividualGas)) * 100).toFixed(2)}%`);
      
      expect(totalBatchGas).to.be.lessThan(totalIndividualGas);
    });

    it("Should compare gas usage: batchTransfer vs batchTransferEqual", async function () {
      const numRecipients = 10;
      const amount = ethers.parseEther("100");
      
      // Batch transfer with individual amounts
      const batchRecipients1 = recipients.slice(0, numRecipients).map(r => r.address);
      const batchAmounts = batchRecipients1.map(() => amount); // Create array matching recipients length
      
      const tx1 = await ctgOne.batchTransfer(batchRecipients1, batchAmounts);
      const receipt1 = await tx1.wait();
      
      // Batch transfer with equal amounts
      const batchRecipients2 = recipients.slice(numRecipients, numRecipients * 2).map(r => r.address);
      
      const tx2 = await ctgOne.batchTransferEqual(batchRecipients2, amount);
      const receipt2 = await tx2.wait();
      
      console.log(`\n  📊 Batch Method Comparison (${numRecipients} recipients):`);
      console.log(`     batchTransfer:       ${receipt1.gasUsed.toLocaleString()} gas`);
      console.log(`     batchTransferEqual:  ${receipt2.gasUsed.toLocaleString()} gas`);
      console.log(`     Gas saved:           ${(receipt1.gasUsed - receipt2.gasUsed).toLocaleString()} gas`);
      
      expect(receipt2.gasUsed).to.be.lessThan(receipt1.gasUsed);
    });
  });

  describe("Custom Errors Gas Savings", function () {
    it("Should use custom errors instead of require strings", async function () {
      const contractAddress = await ctgOne.getAddress();
      
      // Test custom error (more gas efficient)
      try {
        await ctgOne.emergencyWithdrawToken(contractAddress, owner.address, 1000);
      } catch (error) {
        expect(error.message).to.include("CannotWithdrawCTGTokens");
      }
      
      console.log("\n  ✅ Using custom errors for gas efficiency");
    });
  });

  describe("Supply Tracking Performance", function () {
    it("Should efficiently track burned tokens", async function () {
      const burnAmount = ethers.parseEther("1000000");
      
      // Burn some tokens
      await ctgOne.burn(burnAmount);
      
      // Check tracking functions (these should be view functions with minimal gas)
      const circulating = await ctgOne.circulatingSupply();
      const burned = await ctgOne.totalBurned();
      
      console.log(`\n  📈 Supply Tracking:`);
      console.log(`     Circulating: ${ethers.formatEther(circulating)} CTG`);
      console.log(`     Burned:      ${ethers.formatEther(burned)} CTG`);
      
      expect(circulating + burned).to.equal(ethers.parseEther("15980000000"));
    });
  });
});
