// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {CTGOneV3} from "../../contracts/CTGOneV3.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/**
 * @title CTGOneV3FuzzTest
 * @notice Foundry property tests aligned with the live CTGOneV3 API.
 * @dev Deliberately avoids forge-std so the repository has no hidden git
 *      submodule dependency. Assertions use require() and negative cases use
 *      low-level calls. Every test deploys V3 behind an ERC1967 proxy because
 *      the implementation constructor correctly disables initializers.
 */
contract CTGOneV3FuzzTest {
    uint256 internal constant INITIAL_SUPPLY = 15_980_000_000 ether;
    uint96 internal constant MAX_FEE_BPS = 960;

    address internal constant RECIPIENT = address(0xA11CE);
    address internal constant FEE_RECIPIENT = address(0xFEE);

    CTGOneV3 internal implementation;
    CTGOneV3 internal token;

    function setUp() public {
        implementation = new CTGOneV3();
        ERC1967Proxy proxy = new ERC1967Proxy(
            address(implementation),
            abi.encodeCall(CTGOneV3.initialize, (address(this)))
        );
        token = CTGOneV3(address(proxy));
    }

    function _boundToBalance(uint256 seed) internal view returns (uint256) {
        uint256 balance = token.balanceOf(address(this));
        return seed % (balance + 1);
    }

    function test_InitializationAndRoles() public view {
        require(keccak256(bytes(token.name())) == keccak256(bytes("CTG One")), "wrong name");
        require(keccak256(bytes(token.symbol())) == keccak256(bytes("CTG")), "wrong symbol");
        require(token.decimals() == 18, "wrong decimals");
        require(token.totalSupply() == INITIAL_SUPPLY, "wrong initial supply");
        require(token.balanceOf(address(this)) == INITIAL_SUPPLY, "owner not funded");
        require(token.hasRole(bytes32(0), address(this)), "missing admin role");
        require(token.hasRole(token.PAUSER_ROLE(), address(this)), "missing pauser role");
        require(token.hasRole(token.UPGRADER_ROLE(), address(this)), "missing upgrader role");
        require(token.hasRole(token.FEE_MANAGER_ROLE(), address(this)), "missing fee role");
    }

    function test_ImplementationInitializerIsLocked() public {
        (bool ok,) = address(implementation).call(
            abi.encodeCall(CTGOneV3.initialize, (address(this)))
        );
        require(!ok, "implementation initializer unexpectedly callable");
    }

    function test_FeeCapRejectsAboveProtocolMaximum() public {
        (bool ok,) = address(token).call(
            abi.encodeWithSelector(
                CTGOneV3.updateFees.selector,
                uint96(MAX_FEE_BPS + 1),
                FEE_RECIPIENT
            )
        );
        require(!ok, "fee above 9.6% accepted");
    }

    function testFuzz_TransferPreservesSupply(uint128 seed) public {
        uint256 amount = _boundToBalance(seed);
        uint256 supplyBefore = token.totalSupply();
        uint256 senderBefore = token.balanceOf(address(this));
        uint256 recipientBefore = token.balanceOf(RECIPIENT);

        require(token.transfer(RECIPIENT, amount), "transfer failed");

        require(token.totalSupply() == supplyBefore, "transfer changed supply");
        require(token.balanceOf(address(this)) == senderBefore - amount, "sender delta wrong");
        require(token.balanceOf(RECIPIENT) == recipientBefore + amount, "recipient delta wrong");
    }

    function testFuzz_FeeCalculationIsExactAndCapped(uint128 amountSeed, uint96 feeSeed) public {
        uint96 feeBps = uint96(uint256(feeSeed) % (uint256(MAX_FEE_BPS) + 1));
        uint256 amount = uint256(amountSeed);

        token.updateFees(feeBps, FEE_RECIPIENT);
        token.toggleFees(true);

        uint256 expected = (amount * feeBps) / 10_000;
        uint256 actual = token.calculateFee(amount);

        require(actual == expected, "fee formula drift");
        require(actual <= (amount * MAX_FEE_BPS) / 10_000, "fee exceeded protocol cap");
    }

    function testFuzz_FeeTransferConservesTransferredValue(uint128 amountSeed, uint96 feeSeed) public {
        uint256 amount = _boundToBalance(amountSeed);
        uint96 feeBps = uint96(uint256(feeSeed) % (uint256(MAX_FEE_BPS) + 1));

        token.updateFees(feeBps, FEE_RECIPIENT);
        token.toggleFees(true);

        uint256 senderBefore = token.balanceOf(address(this));
        uint256 recipientBefore = token.balanceOf(RECIPIENT);
        uint256 feeRecipientBefore = token.balanceOf(FEE_RECIPIENT);
        uint256 supplyBefore = token.totalSupply();
        uint256 expectedFee = (amount * feeBps) / 10_000;

        require(token.transfer(RECIPIENT, amount), "fee transfer failed");

        require(token.balanceOf(address(this)) == senderBefore - amount, "sender paid wrong total");
        require(
            token.balanceOf(RECIPIENT) == recipientBefore + amount - expectedFee,
            "recipient net amount wrong"
        );
        require(
            token.balanceOf(FEE_RECIPIENT) == feeRecipientBefore + expectedFee,
            "fee recipient amount wrong"
        );
        require(token.totalSupply() == supplyBefore, "fee transfer changed supply");
    }

    function testFuzz_BurnReducesSupplyExactly(uint128 seed) public {
        uint256 amount = _boundToBalance(seed);
        uint256 senderBefore = token.balanceOf(address(this));
        uint256 supplyBefore = token.totalSupply();

        token.burn(amount);

        require(token.balanceOf(address(this)) == senderBefore - amount, "burn balance delta wrong");
        require(token.totalSupply() == supplyBefore - amount, "burn supply delta wrong");
    }

    function testFuzz_BatchTransferConservesSupply(uint8 countSeed, uint96 amountSeed) public {
        uint256 count = (uint256(countSeed) % 16) + 1;
        uint256 baseAmount = (uint256(amountSeed) % (1_000 ether)) + 1;
        uint256 total = count * baseAmount;

        address[] memory recipients = new address[](count);
        uint256[] memory amounts = new uint256[](count);
        for (uint256 i = 0; i < count; ++i) {
            recipients[i] = address(uint160(0x1000 + i));
            amounts[i] = baseAmount;
        }

        uint256 senderBefore = token.balanceOf(address(this));
        uint256 supplyBefore = token.totalSupply();
        require(senderBefore >= total, "fixture underfunded");

        require(token.batchTransfer(recipients, amounts), "batch transfer failed");

        require(token.balanceOf(address(this)) == senderBefore - total, "batch sender delta wrong");
        require(token.totalSupply() == supplyBefore, "batch transfer changed supply");
        for (uint256 i = 0; i < count; ++i) {
            require(token.balanceOf(recipients[i]) == baseAmount, "batch recipient delta wrong");
        }
    }

    function testFuzz_WhitelistBypassesFees(uint128 amountSeed, uint96 feeSeed) public {
        uint256 amount = _boundToBalance(amountSeed);
        uint96 feeBps = uint96((uint256(feeSeed) % uint256(MAX_FEE_BPS)) + 1);

        token.updateFees(feeBps, FEE_RECIPIENT);
        token.toggleFees(true);
        token.setWhitelist(RECIPIENT, true);

        uint256 feeBefore = token.balanceOf(FEE_RECIPIENT);
        uint256 recipientBefore = token.balanceOf(RECIPIENT);
        require(token.transfer(RECIPIENT, amount), "whitelisted transfer failed");

        require(token.balanceOf(RECIPIENT) == recipientBefore + amount, "whitelist did not bypass fee");
        require(token.balanceOf(FEE_RECIPIENT) == feeBefore, "fee charged to whitelisted transfer");
    }

    function test_UpgradeAuthorizationPreservesCoreState() public {
        CTGOneV3 replacement = new CTGOneV3();
        uint256 supplyBefore = token.totalSupply();
        uint256 ownerBefore = token.balanceOf(address(this));

        token.upgradeToAndCall(address(replacement), bytes(""));

        require(token.totalSupply() == supplyBefore, "upgrade changed supply");
        require(token.balanceOf(address(this)) == ownerBefore, "upgrade changed owner balance");
        require(token.hasRole(token.UPGRADER_ROLE(), address(this)), "upgrade lost upgrader role");
    }
}
