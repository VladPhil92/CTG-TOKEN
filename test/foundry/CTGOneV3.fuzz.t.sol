// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/CTGOneV3.sol";
import "../contracts/test/CTGOneV3Invariants.sol";

/**
 * @title CTGOneV3 Foundry Fuzz Tests
 * @notice Advanced fuzz testing using Foundry
 * @dev Run with: forge test --match-contract FuzzTest
 */
contract CTGOneV3FuzzTest is Test {
    CTGOneV3 public token;
    CTGOneV3Invariants public invariants;
    
    address public owner;
    address public user1;
    address public user2;
    address public feeRecipient;
    
    uint256 constant INITIAL_SUPPLY = 15_980_000_000 ether;
    
    function setUp() public {
        owner = address(this);
        user1 = makeAddr("user1");
        user2 = makeAddr("user2");
        feeRecipient = makeAddr("feeRecipient");
        
        // Deploy token
        token = new CTGOneV3();
        token.initialize(owner);
        
        // Deploy invariant checker
        invariants = new CTGOneV3Invariants(token);
        
        // Setup initial state
        token.transfer(user1, 1_000_000 ether);
        token.transfer(user2, 1_000_000 ether);
    }
    
    // ============ Fuzz Tests: Transfer ============
    
    function testFuzz_transfer(address to, uint256 amount) public {
        // Constraints
        vm.assume(to != address(0));
        vm.assume(to != address(token));
        vm.assume(amount > 0 && amount <= token.balanceOf(owner));
        
        uint256 ownerBalanceBefore = token.balanceOf(owner);
        uint256 recipientBalanceBefore = token.balanceOf(to);
        
        token.transfer(to, amount);
        
        // Assertions
        assertEq(token.balanceOf(owner), ownerBalanceBefore - amount);
        assertEq(token.balanceOf(to), recipientBalanceBefore + amount);
        assertTrue(invariants.invariant_totalSupply());
        assertTrue(invariants.invariant_balanceSum());
    }
    
    function testFuzz_transferWithFees(uint96 feePercentage, uint256 amount) public {
        // Constraints
        vm.assume(feePercentage > 0 && feePercentage <= 1000); // Max 10%
        vm.assume(amount > 100 && amount <= 1_000_000 ether);
        
        // Setup fees
        token.updateFees(feePercentage, feeRecipient, true);
        
        uint256 expectedFee = (amount * feePercentage) / 10000;
        uint256 expectedAmount = amount - expectedFee;
        
        token.transfer(user1, amount);
        
        // Verify fee calculation is consistent
        uint256 calculatedFee = token.calculateFee(amount);
        assertEq(calculatedFee, expectedFee);
        assertTrue(invariants.invariant_feeNeverExceedsPercentage());
    }
    
    // ============ Fuzz Tests: Batch Transfer ============
    
    function testFuzz_batchTransfer(uint8 recipientCount, uint256 baseAmount) public {
        // Constraints
        vm.assume(recipientCount > 0 && recipientCount <= 50);
        vm.assume(baseAmount > 0 && baseAmount <= 10_000 ether);
        
        uint256 totalAmount = uint256(recipientCount) * baseAmount;
        vm.assume(totalAmount <= token.balanceOf(owner));
        
        // Create recipients and amounts
        address[] memory recipients = new address[](recipientCount);
        uint256[] memory amounts = new uint256[](recipientCount);
        
        for (uint256 i = 0; i < recipientCount; i++) {
            recipients[i] = address(uint160(1000 + i));
            amounts[i] = baseAmount;
        }
        
        uint256 ownerBalanceBefore = token.balanceOf(owner);
        
        token.batchTransfer(recipients, amounts);
        
        // Verify each recipient received correct amount
        for (uint256 i = 0; i < recipientCount; i++) {
            assertEq(token.balanceOf(recipients[i]), baseAmount);
        }
        
        assertEq(token.balanceOf(owner), ownerBalanceBefore - totalAmount);
        assertTrue(invariants.invariant_totalSupply());
    }
    
    // ============ Fuzz Tests: Burn ============
    
    function testFuzz_burn(uint256 amount) public {
        vm.assume(amount > 0 && amount <= token.balanceOf(owner));
        
        uint256 totalSupplyBefore = token.totalSupply();
        uint256 balanceBefore = token.balanceOf(owner);
        
        token.burn(amount);
        
        assertEq(token.totalSupply(), totalSupplyBefore - amount);
        assertEq(token.balanceOf(owner), balanceBefore - amount);
        
        invariants.recordBurn(amount);
        assertTrue(invariants.invariant_totalSupply());
    }
    
    // ============ Fuzz Tests: Anti-Whale ============
    
    function testFuzz_antiWhaleEnforcement(uint128 maxWallet, uint256 transferAmount) public {
        vm.assume(maxWallet > 1 ether && maxWallet < INITIAL_SUPPLY);
        vm.assume(transferAmount > maxWallet && transferAmount <= token.balanceOf(owner));
        
        // Enable anti-whale
        token.updateLimits(type(uint128).max, maxWallet);
        token.toggleAntiWhale(true);
        
        address recipient = makeAddr("whale");
        
        // Should revert when exceeding limit
        vm.expectRevert(CTGOneV3.TransferAmountExceedsMax.selector);
        token.transfer(recipient, transferAmount);
        
        // Should succeed when whitelisted
        token.setWhitelist(recipient, true);
        token.transfer(recipient, transferAmount);
        assertEq(token.balanceOf(recipient), transferAmount);
    }
    
    // ============ Fuzz Tests: Vesting ============
    
    function testFuzz_vestingSchedule(
        uint128 vestAmount,
        uint64 duration,
        uint64 cliffDuration,
        uint256 warpTime
    ) public {
        // Constraints
        vm.assume(vestAmount > 1 ether && vestAmount <= 1_000_000 ether);
        vm.assume(duration > 0 && duration <= 365 days);
        vm.assume(cliffDuration <= duration);
        vm.assume(warpTime > 0 && warpTime <= duration * 2);
        
        address beneficiary = makeAddr("beneficiary");
        
        // Transfer tokens for vesting
        token.transfer(beneficiary, vestAmount);
        
        // Create vesting schedule
        vm.prank(owner);
        token.createVestingSchedule(beneficiary, vestAmount, duration, cliffDuration);
        
        // Warp time
        vm.warp(block.timestamp + warpTime);
        
        // Calculate expected releasable amount
        uint256 releasable = token.getReleasableAmount(beneficiary);
        
        if (warpTime < cliffDuration) {
            assertEq(releasable, 0, "No tokens before cliff");
        } else if (warpTime >= duration + cliffDuration) {
            assertEq(releasable, vestAmount, "All tokens after duration");
        } else {
            assertTrue(releasable > 0 && releasable <= vestAmount, "Partial release");
        }
        
        assertTrue(invariants.invariant_vestingReleasedNeverExceedsTotal());
    }
    
    // ============ Fuzz Tests: Snapshot ============
    
    function testFuzz_snapshot(uint8 snapshotCount, uint256 transferAmount) public {
        vm.assume(snapshotCount > 0 && snapshotCount <= 20);
        vm.assume(transferAmount > 0 && transferAmount <= 100_000 ether);
        
        uint256[] memory snapshotIds = new uint256[](snapshotCount);
        uint256[] memory balances = new uint256[](snapshotCount);
        
        for (uint256 i = 0; i < snapshotCount; i++) {
            // Take snapshot
            snapshotIds[i] = token.snapshot();
            balances[i] = token.balanceOf(user1);
            
            // Make transfer
            token.transfer(user1, transferAmount);
        }
        
        // Verify historical balances
        for (uint256 i = 0; i < snapshotCount; i++) {
            uint256 historicalBalance = token.balanceOfAt(user1, snapshotIds[i]);
            assertEq(historicalBalance, balances[i]);
        }
        
        assertTrue(invariants.invariant_snapshotMonotonicity());
    }
    
    // ============ Fuzz Tests: Blacklist ============
    
    function testFuzz_blacklist(address[] memory accounts) public {
        vm.assume(accounts.length > 0 && accounts.length <= 100);
        
        // Filter invalid addresses
        for (uint256 i = 0; i < accounts.length; i++) {
            vm.assume(accounts[i] != address(0));
            vm.assume(accounts[i] != address(token));
        }
        
        // Enable blacklist
        token.toggleBlacklist(true);
        
        // Blacklist accounts
        token.batchBlacklist(accounts, true);
        
        // Verify all are blacklisted
        for (uint256 i = 0; i < accounts.length; i++) {
            assertTrue(token.blacklisted(accounts[i]));
            
            // Should not be able to receive tokens
            vm.expectRevert(CTGOneV3.AccountBlacklisted.selector);
            token.transfer(accounts[i], 1 ether);
        }
    }
    
    // ============ Invariant Tests ============
    
    function invariant_totalSupplyConsistency() public view {
        assertTrue(invariants.invariant_totalSupply());
    }
    
    function invariant_feeLogic() public view {
        assertTrue(invariants.invariant_feeNeverExceedsPercentage());
    }
    
    function invariant_antiWhale() public view {
        assertTrue(invariants.invariant_antiWhaleEnforced());
    }
    
    function invariant_vesting() public view {
        assertTrue(invariants.invariant_vestingReleasedNeverExceedsTotal());
    }
}
