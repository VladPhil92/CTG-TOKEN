// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/governance/TimelockController.sol";

/**
 * @title CTGOneGovernance
 * @notice Timelock controller for CTG One V3 upgrades and critical operations
 * @dev 48-hour delay for all admin actions to provide transparency and security
 */
contract CTGOneGovernance is TimelockController {
    /**
     * @notice Initialize the timelock controller
     * @param minDelay Minimum delay in seconds (48 hours = 172800 seconds)
     * @param proposers List of addresses that can propose operations
     * @param executors List of addresses that can execute operations
     * @param admin Optional admin address (can be address(0) for no admin)
     */
    constructor(
        uint256 minDelay,
        address[] memory proposers,
        address[] memory executors,
        address admin
    ) TimelockController(minDelay, proposers, executors, admin) {
        // TimelockController handles all initialization
    }
}
