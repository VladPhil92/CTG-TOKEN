// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {CTGOneV3} from "../../contracts/CTGOneV3.sol";
import {CTGOneV3Remediation} from "../../contracts/CTGOneV3Remediation.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/**
 * @title CTGOneV3RemediationFuzzTest
 * @notice Property/regression tests for the storage-compatible token remediation candidate.
 * @dev Uses no forge-std dependency. The suite upgrades a real V3 proxy in-place so the
 *      candidate is exercised against the same UUPS transition production would use.
 */
contract CTGOneV3RemediationFuzzTest {
    uint96 internal constant MAX_FEE_BPS = 960;
    address internal constant FEE_RECIPIENT = address(0xFEE);
    address internal constant USER = address(0xA11CE);

    CTGOneV3 internal tokenV3;

    function setUp() public {
        CTGOneV3 implementation = new CTGOneV3();
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(CTGOneV3.initialize, (address(this)))
        );
        tokenV3 = CTGOneV3(address(proxy));
    }

    function _upgrade() internal returns (CTGOneV3Remediation candidate) {
        CTGOneV3Remediation implementation = new CTGOneV3Remediation();
        tokenV3.upgradeToAndCall(address(implementation), bytes(""));
        candidate = CTGOneV3Remediation(address(tokenV3));
    }

    function test_UpgradePreservesConfiguredState() public {
        tokenV3.updateFees(375, FEE_RECIPIENT);
        tokenV3.toggleFees(true);
        tokenV3.updateLimits(uint128(123_456 ether), uint128(987_654 ether));
        tokenV3.toggleAntiWhale(true);
        tokenV3.setWhitelist(USER, true);
        tokenV3.setAccountingContract(USER);

        uint256 supplyBefore = tokenV3.totalSupply();
        uint256 ownerBalanceBefore = tokenV3.balanceOf(address(this));

        CTGOneV3Remediation candidate = _upgrade();

        require(candidate.totalSupply() == supplyBefore, "supply changed across upgrade");
        require(
            candidate.balanceOf(address(this)) == ownerBalanceBefore,
            "owner balance changed across upgrade"
        );
        require(candidate.transferFeePercentage() == 375, "fee bps lost");
        require(candidate.feeRecipient() == FEE_RECIPIENT, "fee recipient lost");
        require(candidate.feesEnabled(), "fee flag lost");
        require(candidate.maxTransactionAmount() == 123_456 ether, "max tx lost");
        require(candidate.maxWalletAmount() == 987_654 ether, "max wallet lost");
        require(candidate.antiWhaleEnabled(), "anti-whale flag lost");
        require(candidate.whitelisted(USER), "whitelist lost");
        require(candidate.accountingContract() == USER, "accounting integration lost");
        require(
            candidate.hasRole(candidate.UPGRADER_ROLE(), address(this)),
            "upgrader role lost"
        );
    }

    function test_BatchBlacklistRejectsZeroAtomically() public {
        CTGOneV3Remediation candidate = _upgrade();
        address[] memory accounts = new address[](3);
        accounts[0] = USER;
        accounts[1] = address(0);
        accounts[2] = address(0xB0B);

        (bool ok,) = address(candidate).call(
            abi.encodeWithSelector(candidate.batchBlacklist.selector, accounts, true)
        );

        require(!ok, "zero address accepted by batch blacklist");
        require(!candidate.blacklisted(USER), "batch revert was not atomic");
        require(!candidate.blacklisted(address(0xB0B)), "batch revert was not atomic");
    }

    function test_LegacyZeroBlacklistNoLongerBlocksBurn() public {
        address[] memory accounts = new address[](1);
        accounts[0] = address(0);
        tokenV3.batchBlacklist(accounts, true);
        tokenV3.toggleBlacklist(true);

        (bool v3BurnOk,) = address(tokenV3).call(
            abi.encodeWithSelector(tokenV3.burn.selector, 1 ether)
        );
        require(!v3BurnOk, "fixture did not reproduce V3 zero-blacklist burn bug");

        uint256 supplyBefore = tokenV3.totalSupply();
        CTGOneV3Remediation candidate = _upgrade();
        require(candidate.blacklisted(address(0)), "legacy zero blacklist state unexpectedly changed");

        candidate.burn(1 ether);
        require(candidate.totalSupply() == supplyBefore - 1 ether, "burn still blocked after upgrade");
    }

    function testFuzz_VestingEscrowIsFeeNeutral(uint128 amountSeed, uint96 feeSeed) public {
        CTGOneV3Remediation candidate = _upgrade();
        uint256 balance = candidate.balanceOf(address(this));
        uint128 amount = uint128((uint256(amountSeed) % (balance / 1000)) + 1);
        uint96 feeBps = uint96((uint256(feeSeed) % MAX_FEE_BPS) + 1);

        candidate.updateFees(feeBps, FEE_RECIPIENT);
        candidate.toggleFees(true);
        candidate.updateLimits(1, 1);
        candidate.toggleAntiWhale(true);

        uint256 escrowBefore = candidate.balanceOf(address(candidate));
        uint256 feeBefore = candidate.balanceOf(FEE_RECIPIENT);
        uint256 ownerBefore = candidate.balanceOf(address(this));

        candidate.createVestingSchedule(address(this), amount, 0, 0);

        require(
            candidate.balanceOf(address(candidate)) == escrowBefore + amount,
            "vesting funding charged a fee"
        );
        require(candidate.balanceOf(FEE_RECIPIENT) == feeBefore, "fee collected on escrow funding");

        candidate.releaseVestedTokens();

        require(candidate.balanceOf(address(candidate)) == escrowBefore, "escrow did not release exact amount");
        require(candidate.balanceOf(FEE_RECIPIENT) == feeBefore, "fee collected on vesting release");
        require(candidate.balanceOf(address(this)) == ownerBefore, "beneficiary received wrong amount");
    }

    function test_LegacyUnderfundedVestingCanBeRepairedDeterministically() public {
        uint128 amount = uint128(50_000 ether);
        uint96 feeBps = 500;
        uint256 expectedFee = (uint256(amount) * feeBps) / 10_000;

        tokenV3.updateFees(feeBps, FEE_RECIPIENT);
        tokenV3.toggleFees(true);
        tokenV3.createVestingSchedule(address(this), amount, 0, 0);

        require(
            tokenV3.balanceOf(address(tokenV3)) == uint256(amount) - expectedFee,
            "fixture did not reproduce legacy vesting underfunding"
        );

        CTGOneV3Remediation candidate = _upgrade();
        (bool releaseOk,) = address(candidate).call(
            abi.encodeWithSelector(candidate.releaseVestedTokens.selector)
        );
        require(!releaseOk, "underfunded legacy vesting unexpectedly released");

        uint256 feeRecipientBefore = candidate.balanceOf(FEE_RECIPIENT);
        require(candidate.transfer(address(candidate), expectedFee), "legacy escrow top-up failed");
        require(
            candidate.balanceOf(FEE_RECIPIENT) == feeRecipientBefore,
            "legacy escrow top-up charged a new fee"
        );

        candidate.releaseVestedTokens();
        require(candidate.balanceOf(address(candidate)) == 0, "legacy escrow not fully released");
    }
}
