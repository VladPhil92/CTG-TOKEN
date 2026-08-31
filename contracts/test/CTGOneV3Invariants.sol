// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {CTGOneV3} from "../CTGOneV3.sol";

/**
 * @title CTGOneV3Invariants
 * @notice Read-only invariant helper for CTGOneV3 assurance harnesses.
 * @dev Every property in this contract is an actual property of V3. Earlier
 *      versions contained placeholders that always returned true and an
 *      incorrect claim that blacklisting must confiscate an existing balance.
 */
contract CTGOneV3Invariants {
    uint256 public constant INITIAL_SUPPLY = 15_980_000_000 ether;
    uint96 public constant MAX_FEE_BPS = 960;

    CTGOneV3 public immutable token;
    address[] public actors;
    mapping(address => bool) public trackedActor;

    constructor(CTGOneV3 _token) {
        token = _token;
    }

    /**
     * @notice V3 has no externally reachable mint path after initialization.
     * Burns may reduce supply, therefore supply may be lower but never higher
     * than the canonical initial supply.
     */
    function invariant_supplyNeverExceedsInitial() external view returns (bool) {
        return token.totalSupply() <= INITIAL_SUPPLY;
    }

    /**
     * @notice The configured transfer fee can never exceed the protocol cap.
     */
    function invariant_configuredFeeWithinProtocolCap() external view returns (bool) {
        return token.transferFeePercentage() <= MAX_FEE_BPS;
    }

    /**
     * @notice calculateFee follows the V3 basis-point formula exactly.
     */
    function invariant_feeFormula() external view returns (bool) {
        uint256 probeAmount = 1_000_000 ether;
        uint256 expected = token.feesEnabled()
            ? (probeAmount * token.transferFeePercentage()) / 10_000
            : 0;
        return token.calculateFee(probeAmount) == expected;
    }

    /**
     * @notice The sum of a unique subset of tracked balances cannot exceed
     * total supply. This is intentionally <= rather than == because an
     * arbitrary actor list cannot prove it contains every token holder.
     */
    function invariant_trackedBalancesWithinSupply() external view returns (bool) {
        uint256 trackedBalance;
        for (uint256 i = 0; i < actors.length; ++i) {
            trackedBalance += token.balanceOf(actors[i]);
        }
        return trackedBalance <= token.totalSupply();
    }

    /**
     * @notice Released vesting can never exceed the schedule's nominal total.
     */
    function invariant_vestingReleasedNeverExceedsTotal() external view returns (bool) {
        for (uint256 i = 0; i < actors.length; ++i) {
            (uint128 totalAmount, uint128 releasedAmount,,,) = token.vestingSchedules(actors[i]);
            if (releasedAmount > totalAmount) return false;
        }
        return true;
    }

    function addActor(address actor) external {
        if (actor == address(0) || trackedActor[actor]) return;
        trackedActor[actor] = true;
        actors.push(actor);
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }
}
