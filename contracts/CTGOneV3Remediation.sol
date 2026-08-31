// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20BurnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC20/extensions/ERC20PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/**
 * @title CTGOne V3 Remediation Candidate
 * @notice Storage-compatible upgrade candidate for the canonical CTGOneV3 proxy.
 * @dev This contract intentionally mirrors CTGOneV3 storage exactly. It fixes
 *      protocol-level vesting/fee interactions and zero-address blacklist behavior
 *      without adding, removing, or reordering storage variables.
 * @custom:security-contact security@ctg.com
 */

interface ICTGAccountingRemediation {
    function autoTrackTransfer(address from, address to, uint256 amount) external;
}

contract CTGOneV3Remediation is
    Initializable,
    ERC20Upgradeable,
    ERC20BurnableUpgradeable,
    ERC20PausableUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable
{
    // ============ Custom Errors ============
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

    // ============ Storage Layout ============
    // IMPORTANT: Keep this section byte-for-byte compatible in ordering and types
    // with contracts/CTGOneV3.sol. Do not insert candidate-only state here.

    address public accountingContract;

    uint96 public transferFeePercentage;
    address public feeRecipient;

    uint128 public maxTransactionAmount;
    uint128 public maxWalletAmount;

    bool public feesEnabled;
    bool public antiWhaleEnabled;
    bool public blacklistEnabled;

    mapping(address => bool) public blacklisted;
    mapping(address => bool) public whitelisted;

    struct VestingSchedule {
        uint128 totalAmount;
        uint128 releasedAmount;
        uint64 startTime;
        uint64 duration;
        uint64 cliffDuration;
    }

    mapping(address => VestingSchedule) public vestingSchedules;

    // ============ Events ============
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
     * @notice Initialize a fresh proxy deployment.
     * @dev Production is expected to upgrade an already initialized V3 proxy;
     *      this initializer exists for compatibility and test deployments only.
     * @param _initialOwner Address of the initial owner.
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

        _mint(_initialOwner, 15_980_000_000 * 10 ** decimals());

        maxTransactionAmount = type(uint128).max;
        maxWalletAmount = type(uint128).max;
        feeRecipient = _initialOwner;
    }

    /**
     * @notice Candidate implementation identifier.
     * @return Human-readable implementation version.
     */
    function implementationVersion() external pure returns (string memory) {
        return "CTGOneV3Remediation-1";
    }

    // ============ Batch Operations ============

    function batchTransfer(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external whenNotPaused returns (bool) {
        uint256 length = recipients.length;
        if (length != amounts.length) revert ArrayLengthMismatch();

        for (uint256 i = 0; i < length;) {
            _transfer(msg.sender, recipients[i], amounts[i]);
            unchecked {
                ++i;
            }
        }

        return true;
    }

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
            unchecked {
                ++i;
            }
        }

        return true;
    }

    // ============ Fee Mechanism ============

    function updateFees(
        uint96 _feePercentage,
        address _feeRecipient
    ) external onlyRole(FEE_MANAGER_ROLE) {
        if (_feePercentage > 960) revert FeeExceedsMax();
        if (_feeRecipient == address(0)) revert InvalidAddress();

        transferFeePercentage = _feePercentage;
        feeRecipient = _feeRecipient;

        emit FeesUpdated(_feePercentage, _feeRecipient);
    }

    function toggleFees(bool _enabled) external onlyRole(FEE_MANAGER_ROLE) {
        feesEnabled = _enabled;
    }

    function calculateFee(uint256 amount) public view returns (uint256) {
        if (!feesEnabled || transferFeePercentage == 0) return 0;
        return (amount * transferFeePercentage) / 10_000;
    }

    // ============ Anti-Whale Mechanism ============

    function updateLimits(
        uint128 _maxTx,
        uint128 _maxWallet
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        maxTransactionAmount = _maxTx;
        maxWalletAmount = _maxWallet;

        emit LimitsUpdated(_maxTx, _maxWallet);
    }

    function toggleAntiWhale(bool _enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        antiWhaleEnabled = _enabled;
    }

    // ============ Blacklist/Whitelist ============

    function setBlacklist(
        address account,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert InvalidAddress();
        blacklisted[account] = status;
        emit AccountBlacklisted(account, status);
    }

    /**
     * @notice Batch blacklist accounts.
     * @dev V3 omitted the zero-address guard present in setBlacklist(). That
     *      allowed address(0) to become blacklisted and could block burns.
     */
    function batchBlacklist(
        address[] calldata accounts,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        for (uint256 i = 0; i < accounts.length;) {
            address account = accounts[i];
            if (account == address(0)) revert InvalidAddress();

            blacklisted[account] = status;
            emit AccountBlacklisted(account, status);
            unchecked {
                ++i;
            }
        }
    }

    function setWhitelist(
        address account,
        bool status
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert InvalidAddress();
        whitelisted[account] = status;
        emit AccountWhitelisted(account, status);
    }

    function toggleBlacklist(bool _enabled) external onlyRole(DEFAULT_ADMIN_ROLE) {
        blacklistEnabled = _enabled;
    }

    // ============ Vesting Schedules ============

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

        // Transfers involving the protocol's own escrow are fee/limit exempt in
        // _update(), so the escrow receives exactly the nominal vesting amount.
        _transfer(msg.sender, address(this), amount);

        emit VestingScheduleCreated(beneficiary, amount, duration);
    }

    function releaseVestedTokens() external {
        VestingSchedule storage schedule = vestingSchedules[msg.sender];

        if (schedule.totalAmount == 0) revert VestingNotStarted();

        uint256 vested = _vestedAmount(schedule);
        uint256 releasable = vested - schedule.releasedAmount;

        if (releasable == 0) revert NoTokensToRelease();
        if (balanceOf(address(this)) < releasable) revert InsufficientBalance();

        schedule.releasedAmount += uint128(releasable);

        // Escrow releases are also fee/limit exempt, so the beneficiary receives
        // exactly the amount recorded as releasedAmount.
        _transfer(address(this), msg.sender, releasable);

        emit TokensReleased(msg.sender, releasable);
    }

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

    // ============ Transfer Policy ============

    function _update(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20Upgradeable, ERC20PausableUpgradeable) {
        bool protocolEscrowTransfer = from == address(this) || to == address(this);

        // Never treat ERC-20 mint/burn sentinel address(0) as a blacklistable
        // account. Also keep the protocol's own vesting escrow operational even
        // if a legacy batch operation previously marked address(this).
        if (blacklistEnabled) {
            if (from != address(0) && from != address(this) && blacklisted[from]) {
                revert AccountIsBlacklisted();
            }
            if (to != address(0) && to != address(this) && blacklisted[to]) {
                revert AccountIsBlacklisted();
            }
        }

        // Vesting escrow funding/releases must match nominal schedule amounts.
        // Exempt only transfers where the protocol itself is one endpoint.
        if (
            antiWhaleEnabled &&
            !protocolEscrowTransfer &&
            !whitelisted[from] &&
            !whitelisted[to] &&
            from != address(0) &&
            to != address(0)
        ) {
            if (amount > maxTransactionAmount) revert TransferAmountExceedsMax();
            if (balanceOf(to) + amount > maxWalletAmount) revert TransferAmountExceedsMax();
        }

        if (
            feesEnabled &&
            !protocolEscrowTransfer &&
            !whitelisted[from] &&
            !whitelisted[to] &&
            from != address(0) &&
            to != address(0)
        ) {
            uint256 fee = calculateFee(amount);
            if (fee > 0) {
                super._update(from, feeRecipient, fee);
                emit FeesCollected(from, feeRecipient, fee);
                amount -= fee;
            }
        }

        super._update(from, to, amount);

        if (accountingContract != address(0)) {
            try ICTGAccountingRemediation(accountingContract).autoTrackTransfer(from, to, amount) {}
            catch {}
        }
    }

    function setAccountingContract(
        address _accountingContract
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        accountingContract = _accountingContract;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
