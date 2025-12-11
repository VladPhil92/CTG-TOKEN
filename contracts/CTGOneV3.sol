// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20BurnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/**
 * @title CTGOne V3 - Enhanced Utility Token
 * @notice Advanced ERC-20 token with gas optimization, vesting, and fee mechanisms
 * @dev Upgradeable contract using UUPS pattern
 * @custom:security-contact security@ctg.com
 */

interface ICTGAccounting {
    function autoTrackTransfer(address from, address to, uint256 amount) external;
}
contract CTGOneV3 is 
    Initializable,
    ERC20Upgradeable,
    ERC20BurnableUpgradeable,
    ERC20PausableUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable
{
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

    // ============ Roles ============
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant FEE_MANAGER_ROLE = keccak256("FEE_MANAGER_ROLE");

    // ============ Storage Layout (Optimized) ============
    
    // Accounting integration
    address public accountingContract;
    
    // Slot 1: Fee configuration (packed)
    uint96 public transferFeePercentage; // Max 9.6% (in basis points, max 960)
    address public feeRecipient; // 160 bits
    
    // Slot 2: Limits (packed)
    uint128 public maxTransactionAmount;
    uint128 public maxWalletAmount;
    
    // Slot 3: Flags (packed)
    bool public feesEnabled;
    bool public antiWhaleEnabled;
    bool public blacklistEnabled;
    
    // Mappings
    mapping(address => bool) public blacklisted;
    mapping(address => bool) public whitelisted;
    
    // Vesting data
    struct VestingSchedule {
        uint128 totalAmount;
        uint128 releasedAmount;
        uint64 startTime;
        uint64 duration;
        uint64 cliffDuration;
    }
    
    mapping(address => VestingSchedule) public vestingSchedules;

    // ============ Events (Optimized) ============
    event FeesUpdated(uint96 newFee, address indexed newRecipient);
    event LimitsUpdated(uint128 maxTx, uint128 maxWallet);
    event AccountBlacklisted(address indexed account, bool status);
    event AccountWhitelisted(address indexed account, bool status);
    event VestingScheduleCreated(address indexed beneficiary, uint128 amount, uint64 duration);
    event TokensReleased(address indexed beneficiary, uint256 amount);
    event FeesCollected(address indexed from, address indexed to, uint256 fee);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the contract
     * @param _initialOwner Address of the initial owner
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
        _mint(_initialOwner, 15_980_000_000 * 10**decimals());
        
        // Initialize defaults
        maxTransactionAmount = type(uint128).max;
        maxWalletAmount = type(uint128).max;
        feeRecipient = _initialOwner;
    }

    // ============ Gas Optimized Batch Operations ============
    
    /**
     * @notice Batch transfer to multiple recipients
     * @param recipients Array of recipient addresses
     * @param amounts Array of amounts to transfer
     */
    function batchTransfer(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external whenNotPaused returns (bool) {
        uint256 length = recipients.length;
        if (length != amounts.length) revert ArrayLengthMismatch();
        
        for (uint256 i = 0; i < length;) {
            _transfer(msg.sender, recipients[i], amounts[i]);
            unchecked { ++i; }
        }
        
        return true;
    }

    /**
     * @notice Batch transfer from multiple senders (with approval)
     * @param senders Array of sender addresses
     * @param recipients Array of recipient addresses
     * @param amounts Array of amounts to transfer
     */
    function batchTransferFrom(
        address[] calldata senders,
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external whenNotPaused returns (bool) {
        uint256 length = senders.length;
        if (length != recipients.length || length != amounts.length) {
            revert ArrayLengthMismatch();
        }
        
        for (uint256 i = 0; i < length;) {
            transferFrom(senders[i], recipients[i], amounts[i]);
            unchecked { ++i; }
        }
        
        return true;
    }

    // ============ Fee Mechanism ============
    
    /**
     * @notice Update transfer fee configuration
     * @param _feePercentage Fee percentage in basis points (max 960 = 9.6%)
     * @param _feeRecipient Address to receive fees
     */
    function updateFees(
        uint96 _feePercentage,
        address _feeRecipient
    ) external onlyRole(FEE_MANAGER_ROLE) {
        if (_feePercentage > 960) revert FeeExceedsMax(); // Max 9.6%
        if (_feeRecipient == address(0)) revert InvalidAddress();
        
        transferFeePercentage = _feePercentage;
        feeRecipient = _feeRecipient;
        
        emit FeesUpdated(_feePercentage, _feeRecipient);
    }

    /**
     * @notice Toggle fee collection
     */
    function toggleFees(bool _enabled) external onlyRole(FEE_MANAGER_ROLE) {
        feesEnabled = _enabled;
    }

    /**
     * @notice Calculate transfer fee
     */
    function calculateFee(uint256 amount) public view returns (uint256) {
        if (!feesEnabled || transferFeePercentage == 0) return 0;
        return (amount * transferFeePercentage) / 10000;
    }

    // ============ Anti-Whale Mechanism ============
    
    /**
     * @notice Update transaction and wallet limits
     * @param _maxTx Maximum transaction amount
     * @param _maxWallet Maximum wallet amount
     */
    function updateLimits(
        uint128 _maxTx,
        uint128 _maxWallet
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        maxTransactionAmount = _maxTx;
        maxWalletAmount = _maxWallet;
        
        emit LimitsUpdated(_maxTx, _maxWallet);
    }

    /**
     * @notice Toggle anti-whale protection
     */
    function toggleAntiWhale(bool _enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        antiWhaleEnabled = _enabled;
    }

    // ============ Blacklist/Whitelist ============
    
    /**
     * @notice Add/remove accounts from blacklist
     */
    function setBlacklist(
        address account,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert InvalidAddress();
        blacklisted[account] = status;
        emit AccountBlacklisted(account, status);
    }

    /**
     * @notice Batch blacklist
     */
    function batchBlacklist(
        address[] calldata accounts,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        for (uint256 i = 0; i < accounts.length;) {
            blacklisted[accounts[i]] = status;
            emit AccountBlacklisted(accounts[i], status);
            unchecked { ++i; }
        }
    }

    /**
     * @notice Add/remove accounts from whitelist (exempt from fees and limits)
     */
    function setWhitelist(
        address account,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert InvalidAddress();
        whitelisted[account] = status;
        emit AccountWhitelisted(account, status);
    }

    /**
     * @notice Toggle blacklist feature
     */
    function toggleBlacklist(bool _enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        blacklistEnabled = _enabled;
    }

    // ============ Vesting Schedules ============
    
    /**
     * @notice Create a vesting schedule
     * @param beneficiary Address of the beneficiary
     * @param amount Total amount to vest
     * @param duration Vesting duration in seconds
     * @param cliffDuration Cliff period in seconds
     */
    function createVestingSchedule(
        address beneficiary,
        uint128 amount,
        uint64 duration,
        uint64 cliffDuration
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (beneficiary == address(0)) revert InvalidAddress();
        if (amount == 0) revert ZeroAmount();
        if (vestingSchedules[beneficiary].totalAmount > 0) {
            revert VestingAlreadyExists();
        }
        
        vestingSchedules[beneficiary] = VestingSchedule({
            totalAmount: amount,
            releasedAmount: 0,
            startTime: uint64(block.timestamp),
            duration: duration,
            cliffDuration: cliffDuration
        });
        
        // Transfer tokens to contract for vesting
        _transfer(msg.sender, address(this), amount);
        
        emit VestingScheduleCreated(beneficiary, amount, duration);
    }

    /**
     * @notice Release vested tokens
     */
    function releaseVestedTokens() external {
        VestingSchedule storage schedule = vestingSchedules[msg.sender];
        
        if (schedule.totalAmount == 0) revert VestingNotStarted();
        
        uint256 vested = _vestedAmount(schedule);
        uint256 releasable = vested - schedule.releasedAmount;
        
        if (releasable == 0) revert NoTokensToRelease();
        
        schedule.releasedAmount += uint128(releasable);
        _transfer(address(this), msg.sender, releasable);
        
        emit TokensReleased(msg.sender, releasable);
    }

    /**
     * @notice Calculate vested amount
     */
    function _vestedAmount(VestingSchedule memory schedule) private view returns (uint256) {
        if (block.timestamp < schedule.startTime + schedule.cliffDuration) {
            return 0;
        }
        
        if (block.timestamp >= schedule.startTime + schedule.duration) {
            return schedule.totalAmount;
        }
        
        uint256 timeFromStart = block.timestamp - schedule.startTime;
        return (schedule.totalAmount * timeFromStart) / schedule.duration;
    }

    /**
     * @notice Get releasable amount for beneficiary
     */
    function getReleasableAmount(address beneficiary) external view returns (uint256) {
        VestingSchedule memory schedule = vestingSchedules[beneficiary];
        if (schedule.totalAmount == 0) return 0;
        
        uint256 vested = _vestedAmount(schedule);
        return vested - schedule.releasedAmount;
    }

    // ============ Pause Functionality ============
    
    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    // ============ Overrides with Gas Optimization ============
    
    function _update(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20Upgradeable, ERC20PausableUpgradeable) {
        // Blacklist check
        if (blacklistEnabled) {
            if (blacklisted[from]) revert AccountIsBlacklisted();
            if (blacklisted[to]) revert AccountIsBlacklisted();
        }
        
        // Anti-whale checks (skip for whitelisted, minting, and burning)
        if (antiWhaleEnabled && !whitelisted[from] && !whitelisted[to] && from != address(0) && to != address(0)) {
            if (amount > maxTransactionAmount) revert TransferAmountExceedsMax();
            if (balanceOf(to) + amount > maxWalletAmount) revert TransferAmountExceedsMax();
        }
        
        // Fee calculation and transfer
        if (feesEnabled && !whitelisted[from] && !whitelisted[to] && from != address(0) && to != address(0)) {
            uint256 fee = calculateFee(amount);
            if (fee > 0) {
                super._update(from, feeRecipient, fee);
                emit FeesCollected(from, feeRecipient, fee);
                amount -= fee;
            }
        }
        
        super._update(from, to, amount);
        
        // Track in accounting system if enabled
        if (accountingContract != address(0)) {
            try ICTGAccounting(accountingContract).autoTrackTransfer(from, to, amount) {} catch {}
        }
    }
    
    /**
     * @notice Set accounting contract address
     * @param _accountingContract Address of accounting contract
     */
    function setAccountingContract(address _accountingContract) external onlyRole(DEFAULT_ADMIN_ROLE) {
        accountingContract = _accountingContract;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
