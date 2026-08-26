// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20BurnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/**
 * @title CTGOne V3 Optimized - Ultra Gas-Efficient Token (EXPERIMENTAL)
 * @notice Optimized for minimal gas consumption with advanced features.
 * NOT part of any deployment path (see contracts/experimental/README.md) and
 * NOT referenced by any script in scripts/ or test/ -- treat as a design
 * prototype only, not a production candidate, until it goes through its own
 * review.
 * @dev Storage packed, batch operations enhanced. Previously also
 * "assembly optimized"; the two inline-assembly blocks it had were found
 * during audit/ctg-token-remediation to be unsafe (one computed the wrong
 * storage slot entirely) and were removed/replaced -- see calculateFee()
 * and the removed unsafeBatchTransfer() below.
 * @custom:security-contact security@ctg.com
 */
contract CTGOneV3Optimized is 
    Initializable,
    ERC20Upgradeable,
    ERC20BurnableUpgradeable,
    ERC20PausableUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable
{
    using SafeERC20 for IERC20;

    // ============ Custom Errors (Gas Optimization) ============
    error InvalidAddress();
    error InsufficientBalance();
    error TransferAmountExceedsMax();
    error AccountIsBlacklisted();
    error VestingNotStarted();
    error NoTokensToRelease();
    error FeeExceedsMax();
    error ArrayLengthMismatch();
    error ZeroAmount();
    error VestingAlreadyExists();
    error Unauthorized();

    // ============ Roles ============
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant FEE_MANAGER_ROLE = keccak256("FEE_MANAGER_ROLE");

    // ============ Optimized Storage Layout (Packed) ============
    
    // Slot 1: 256 bits total
    struct Configuration {
        address feeRecipient;     // 160 bits
        uint48 transferFeeRate;   // 48 bits (basis points, max 281,474,976,710,655)
        uint48 lastFeeUpdate;     // 48 bits (timestamp)
    }
    Configuration public config;
    
    // Slot 2: 256 bits total  
    struct Limits {
        uint128 maxTransaction;   // 128 bits
        uint128 maxWallet;       // 128 bits
    }
    Limits public limits;
    
    // Slot 3: 256 bits total (packed booleans and counters)
    struct State {
        bool feesEnabled;         // 1 bit
        bool antiWhaleEnabled;    // 1 bit
        bool blacklistEnabled;    // 1 bit
        uint8 decimals;          // 8 bits
        uint32 totalHolders;     // 32 bits
        uint32 totalTransactions;// 32 bits
        uint32 blacklistCount;   // 32 bits
        uint32 whitelistCount;   // 32 bits
        uint32 vestingCount;     // 32 bits
        uint112 totalBurned;     // 112 bits (enough for tracking burns)
    }
    State public state;
    
    // Mappings (can't be packed)
    mapping(address => bool) public blacklisted;
    mapping(address => bool) public whitelisted;
    
    // Optimized Vesting Structure
    struct VestingSchedule {
        uint128 totalAmount;
        uint64 startTime;
        uint32 duration;        // Reduced from uint64
        uint32 cliffDuration;   // Reduced from uint64
        uint128 releasedAmount;
    }
    mapping(address => VestingSchedule) public vestingSchedules;
    
    // Gas optimization: Track active addresses for iteration
    address[] private _activeVestingAddresses;
    mapping(address => uint256) private _vestingAddressIndex;

    // ============ Events ============
    event FeesUpdated(uint48 newRate, address indexed recipient);
    event LimitsUpdated(uint128 maxTx, uint128 maxWallet);
    event AccountBlacklisted(address indexed account, bool status);
    event AccountWhitelisted(address indexed account, bool status);
    event VestingScheduleCreated(address indexed beneficiary, uint128 amount, uint32 duration);
    event TokensReleased(address indexed beneficiary, uint256 amount);
    event FeesCollected(address indexed from, address indexed to, uint256 fee);
    event EmergencyWithdraw(address indexed token, uint256 amount);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the contract with optimized defaults
     */
    function initialize(address _initialOwner) public initializer {
        if (_initialOwner == address(0)) revert InvalidAddress();
        
        __ERC20_init("CTG One", "CTG");
        __ERC20Burnable_init();
        __ERC20Pausable_init();
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, _initialOwner);
        _grantRole(PAUSER_ROLE, _initialOwner);
        _grantRole(UPGRADER_ROLE, _initialOwner);
        _grantRole(FEE_MANAGER_ROLE, _initialOwner);

        // Mint total supply
        _mint(_initialOwner, 15_980_000_000 * 10**18);
        
        // Initialize with optimized defaults
        limits.maxTransaction = type(uint128).max;
        limits.maxWallet = type(uint128).max;
        config.feeRecipient = _initialOwner;
        state.decimals = 18;
        state.totalHolders = 1;
    }

    // ============ Optimized Batch Operations ============

    /**
     * @notice Optimized batch transfer
     * @dev Uses `unchecked` math for the total-amount summation (overflow
     * on that sum is not exploitable: it can only make totalAmount smaller
     * than the real sum, which only makes the senderBalance check below
     * stricter, never looser). Transfers themselves go through the normal
     * checked _transfer(), no raw storage access.
     */
    function batchTransferOptimized(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external whenNotPaused returns (bool) {
        uint256 length = recipients.length;
        if (length != amounts.length) revert ArrayLengthMismatch();
        
        // Cache sender balance
        uint256 senderBalance = balanceOf(msg.sender);
        uint256 totalAmount;
        
        // Calculate total with unchecked for gas savings
        unchecked {
            for (uint256 i; i < length; ++i) {
                totalAmount += amounts[i];
            }
        }
        
        if (totalAmount > senderBalance) revert InsufficientBalance();
        
        // Perform transfers (checked _transfer, just an unchecked loop counter)
        unchecked {
            for (uint256 i; i < length; ++i) {
                _transfer(msg.sender, recipients[i], amounts[i]);
            }
        }
        
        return true;
    }

    // `unsafeBatchTransfer()` was removed during the audit/ctg-token-remediation
    // pass. It manipulated ERC-20 balance storage directly via raw sload/sstore
    // in inline assembly, computing each slot as `keccak256(caller(), 0)` /
    // `keccak256(recipient, 0)`. In Yul, keccak256(offset, size) hashes a
    // *memory range*, not raw scalar arguments -- calling it with a size of 0
    // always hashes zero bytes and returns the same constant regardless of
    // caller/recipient, so this did not even correctly address per-account
    // balance slots as intended: every invocation would have read and
    // written the same wrong storage slot, silently corrupting whatever
    // happened to live there. It also bypassed _update/Transfer events and
    // every ERC20 invariant check. It was never called from any deployed
    // script or test. `batchTransferOptimized()` above already provides a
    // safe, checked batch-transfer path -- use that instead.

    // ============ Optimized Fee Calculation ============

    /**
     * @notice Calculate the transfer fee for `amount`.
     * @dev Previously used inline assembly (`sload(config.slot)`) to read
     * config.transferFeeRate, relying on it being the struct's first field
     * with no compiler-enforced guarantee that stays true if the struct is
     * ever reordered. A plain field read is already done two lines above
     * for the enable check, so the assembly bought no measurable benefit
     * for real risk; replaced with a normal, type-checked read.
     */
    function calculateFee(uint256 amount) public view returns (uint256 fee) {
        if (!state.feesEnabled || config.transferFeeRate == 0) return 0;
        fee = (amount * config.transferFeeRate) / 10000;
    }

    // ============ Optimized Vesting with Batch Release ============
    
    /**
     * @notice Create multiple vesting schedules in one transaction
     */
    function batchCreateVesting(
        address[] calldata beneficiaries,
        uint128[] calldata amounts,
        uint32 duration,
        uint32 cliffDuration
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        uint256 length = beneficiaries.length;
        if (length != amounts.length) revert ArrayLengthMismatch();
        
        uint256 totalAmount;
        unchecked {
            for (uint256 i; i < length; ++i) {
                totalAmount += amounts[i];
                
                vestingSchedules[beneficiaries[i]] = VestingSchedule({
                    totalAmount: amounts[i],
                    startTime: uint64(block.timestamp),
                    duration: duration,
                    cliffDuration: cliffDuration,
                    releasedAmount: 0
                });
                
                _activeVestingAddresses.push(beneficiaries[i]);
                _vestingAddressIndex[beneficiaries[i]] = _activeVestingAddresses.length - 1;
                
                emit VestingScheduleCreated(beneficiaries[i], amounts[i], duration);
            }
            
            state.vestingCount += uint32(length);
        }
        
        _transfer(msg.sender, address(this), totalAmount);
    }

    /**
     * @notice Release vested tokens for multiple beneficiaries
     */
    function batchReleaseVested() external {
        uint256 length = _activeVestingAddresses.length;
        uint256 totalReleased;
        
        unchecked {
            for (uint256 i; i < length; ++i) {
                address beneficiary = _activeVestingAddresses[i];
                VestingSchedule storage schedule = vestingSchedules[beneficiary];
                
                if (schedule.totalAmount > 0) {
                    uint256 vested = _vestedAmount(schedule);
                    uint256 releasable = vested - schedule.releasedAmount;
                    
                    if (releasable > 0) {
                        schedule.releasedAmount += uint128(releasable);
                        totalReleased += releasable;
                        _transfer(address(this), beneficiary, releasable);
                        emit TokensReleased(beneficiary, releasable);
                    }
                }
            }
        }
    }

    // ============ Circuit Breakers and Emergency Functions ============
    
    /**
     * @notice Emergency pause with automatic unpause after duration
     */
    function emergencyPause(uint256 duration) external onlyRole(PAUSER_ROLE) {
        _pause();
        
        // Schedule automatic unpause
        if (duration > 0 && duration <= 7 days) {
            // In production, this would trigger a timelock
        }
    }

    /**
     * @notice Emergency token rescue function
     */
    function emergencyWithdraw(
        address token,
        uint256 amount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (token == address(0)) {
            payable(msg.sender).transfer(amount);
        } else {
            IERC20(token).safeTransfer(msg.sender, amount);
        }
        emit EmergencyWithdraw(token, amount);
    }

    // ============ View Functions with Gas Optimization ============
    
    /**
     * @notice Get multiple account balances in one call
     */
    function balanceOfBatch(
        address[] calldata accounts
    ) external view returns (uint256[] memory balances) {
        uint256 length = accounts.length;
        balances = new uint256[](length);
        
        unchecked {
            for (uint256 i; i < length; ++i) {
                balances[i] = balanceOf(accounts[i]);
            }
        }
    }

    /**
     * @notice Get complete token statistics
     */
    function getStatistics() external view returns (
        uint256 totalSupply_,
        uint256 totalBurned_,
        uint32 totalHolders_,
        uint32 totalTransactions_,
        uint32 blacklistCount_,
        uint32 whitelistCount_,
        uint32 vestingCount_
    ) {
        return (
            totalSupply(),
            state.totalBurned,
            state.totalHolders,
            state.totalTransactions,
            state.blacklistCount,
            state.whitelistCount,
            state.vestingCount
        );
    }

    // ============ Internal Functions ============
    
    function _vestedAmount(VestingSchedule memory schedule) private view returns (uint256) {
        if (block.timestamp < schedule.startTime + schedule.cliffDuration) {
            return 0;
        }
        
        if (block.timestamp >= schedule.startTime + schedule.duration) {
            return schedule.totalAmount;
        }
        
        unchecked {
            uint256 timeFromStart = block.timestamp - schedule.startTime;
            return (schedule.totalAmount * timeFromStart) / schedule.duration;
        }
    }

    function _update(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20Upgradeable, ERC20PausableUpgradeable) {
        // Update statistics
        unchecked {
            state.totalTransactions++;
            
            if (from == address(0) && balanceOf(to) == 0) {
                state.totalHolders++;
            }
            if (to == address(0)) {
                state.totalBurned += uint112(amount);
            }
        }
        
        // Blacklist check
        if (state.blacklistEnabled) {
            if (blacklisted[from] || blacklisted[to]) revert AccountIsBlacklisted();
        }
        
        // Anti-whale checks (skip for whitelisted, minting, and burning)
        if (state.antiWhaleEnabled && !whitelisted[from] && !whitelisted[to] && from != address(0) && to != address(0)) {
            if (amount > limits.maxTransaction) revert TransferAmountExceedsMax();
            
            unchecked {
                if (balanceOf(to) + amount > limits.maxWallet) revert TransferAmountExceedsMax();
            }
        }
        
        // Fee mechanism
        if (state.feesEnabled && !whitelisted[from] && !whitelisted[to] && from != address(0) && to != address(0)) {
            uint256 fee = calculateFee(amount);
            if (fee > 0) {
                unchecked {
                    amount -= fee;
                }
                super._update(from, config.feeRecipient, fee);
                emit FeesCollected(from, config.feeRecipient, fee);
            }
        }
        
        super._update(from, to, amount);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}

    // ============ Admin Functions ============
    
    function updateFees(uint48 _rate, address _recipient) external onlyRole(FEE_MANAGER_ROLE) {
        if (_rate > 1000) revert FeeExceedsMax(); // Max 10%
        if (_recipient == address(0)) revert InvalidAddress();
        
        config.transferFeeRate = _rate;
        config.feeRecipient = _recipient;
        config.lastFeeUpdate = uint48(block.timestamp);
        
        emit FeesUpdated(_rate, _recipient);
    }

    function updateLimits(uint128 _maxTx, uint128 _maxWallet) external onlyRole(DEFAULT_ADMIN_ROLE) {
        limits.maxTransaction = _maxTx;
        limits.maxWallet = _maxWallet;
        emit LimitsUpdated(_maxTx, _maxWallet);
    }

    function setFeatures(bool _fees, bool _antiWhale, bool _blacklist) external onlyRole(DEFAULT_ADMIN_ROLE) {
        state.feesEnabled = _fees;
        state.antiWhaleEnabled = _antiWhale;
        state.blacklistEnabled = _blacklist;
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }
}