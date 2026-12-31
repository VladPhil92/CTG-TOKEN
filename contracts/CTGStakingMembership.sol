// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "./CTGOneV3.sol";
import "./CTGRewards.sol";

/**
 * @title CTGStakingMembership - Lock CTG, get travel benefits
 * @notice Upgrade for the live CTGStaking proxy. Locking CTG grants a benefit tier;
 *         the member always gets back exactly what was locked. There is no APY, no
 *         reward, no compounding and no withdrawal penalty.
 * @dev Storage layout is identical to the deployed CTGStaking. Unused reward
 *      variables are kept in place on purpose.
 */
contract CTGStakingMembership is 
    Initializable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardUpgradeable
{
    // ============ Custom Errors ============
    error InvalidAddress();
    error InvalidAmount();
    error InsufficientBalance();
    error InsufficientStake();
    error LockPeriodActive();
    error PoolNotActive();
    error PoolExpired();
    error AlreadyStaked();
    error NotStaked();
    error InvalidDuration();
    error InvalidAPY();
    error CapacityReached();
    error SeasonNotActive();
    error InvalidTier();
    error RewardsNotReady();
    error YieldDisabled();
    error InsufficientSurplus();

    // ============ Roles ============
    bytes32 public constant STAKING_MANAGER_ROLE = keccak256("STAKING_MANAGER_ROLE");
    bytes32 public constant POOL_MANAGER_ROLE = keccak256("POOL_MANAGER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    // ============ Enums ============
    enum PoolType {
        FLEXIBLE,      // No lock, lower APY
        LOCKED_30,     // 30 days lock
        LOCKED_90,     // 90 days lock
        LOCKED_180,    // 180 days lock
        LOCKED_365,    // 365 days lock
        DESTINATION,   // Destination-specific pools
        SEASONAL       // Seasonal pools with bonus APY
    }

    enum Destination {
        GLOBAL,
        EUROPE,
        ASIA,
        AMERICAS,
        AFRICA,
        OCEANIA,
        CARIBBEAN,
        MEDITERRANEAN
    }

    enum Season {
        REGULAR,
        SPRING,
        SUMMER,
        AUTUMN,
        WINTER,
        HOLIDAY
    }

    enum BenefitTier {
        NONE,
        BRONZE,    // 1,000 CTG staked
        SILVER,    // 10,000 CTG staked
        GOLD,      // 50,000 CTG staked
        PLATINUM,  // 100,000 CTG staked
        DIAMOND    // 500,000 CTG staked
    }

    // ============ Structs ============
    struct StakingPool {
        string name;
        PoolType poolType;
        uint256 totalStaked;
        uint256 capacity;
        uint256 baseAPY;        // Basis points (1000 = 10%)
        uint256 bonusAPY;       // Additional APY for special conditions
        uint256 minStake;
        uint256 maxStake;
        uint256 lockDuration;
        bool isActive;
        Destination destination;
        Season season;
        uint256 startTime;
        uint256 endTime;
    }

    struct StakeInfo {
        uint256 amount;
        uint256 startTime;
        uint256 lastRewardTime;
        uint256 lockEndTime;
        uint256 poolId;
        uint256 accumulatedRewards;
        BenefitTier tier;
        bool isActive;
    }

    struct TravelBenefit {
        uint256 discountPercentage;    // Basis points
        uint256 cashbackMultiplier;    // Basis points (100 = 1x)
        uint256 earlyAccessHours;      // Hours before general sale
        bool prioritySupport;
        bool loungeAccess;
        bool freeUpgrades;
        uint256 companionDiscount;     // Discount for travel companion
    }

    struct UserStakingInfo {
        uint256 totalStaked;
        uint256 totalRewardsEarned;
        uint256 totalRewardsClaimed;
        BenefitTier currentTier;
        uint256 stakingStartDate;
        uint256 lastActionDate;
        uint256[] activeStakeIds;
    }

    // ============ State Variables ============
    CTGOneV3 public ctgToken;
    CTGRewards public rewardsContract;
    
    // Staking pools
    uint256 public nextPoolId;
    uint256 public nextStakeId;
    mapping(uint256 => StakingPool) public stakingPools;
    uint256[] public activePoolIds;
    
    // User stakes
    mapping(address => mapping(uint256 => StakeInfo)) public userStakes;
    mapping(address => UserStakingInfo) public userInfo;
    mapping(address => uint256[]) public userStakeIds;
    
    // Benefits configuration
    mapping(BenefitTier => TravelBenefit) public tierBenefits;
    mapping(BenefitTier => uint256) public tierThresholds;
    
    // Seasonal APY modifiers
    mapping(Season => uint256) public seasonalAPYBonus;
    mapping(Destination => uint256) public destinationAPYBonus;
    
    // Statistics
    uint256 public totalValueLocked;
    uint256 public totalRewardsDistributed;
    uint256 public totalUniqueStakers;
    
    // Configuration
    uint256 public rewardInterval;
    uint256 public compoundingInterval;
    uint256 public emergencyWithdrawPenalty; // Basis points
    uint256 public earlyWithdrawPenalty;    // Basis points
    address public treasuryWallet;          // Receives penalty funds

    // ============ Events ============
    event PoolCreated(
        uint256 indexed poolId,
        string name,
        PoolType poolType,
        uint256 baseAPY
    );
    event Staked(
        address indexed user,
        uint256 indexed poolId,
        uint256 amount,
        uint256 lockEndTime
    );
    event Unstaked(
        address indexed user,
        uint256 indexed stakeId,
        uint256 amount,
        uint256 reward
    );
    event RewardsClaimed(
        address indexed user,
        uint256 amount
    );
    event TierUpgraded(
        address indexed user,
        BenefitTier oldTier,
        BenefitTier newTier
    );
    event CompoundExecuted(
        address indexed user,
        uint256 stakeId,
        uint256 amount
    );
    event EmergencyWithdraw(
        address indexed user,
        uint256 amount,
        uint256 penalty
    );

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the staking contract
     * @param _ctgToken Address of CTG token
     * @param _rewardsContract Address of rewards contract
     * @param _admin Admin address
     */
    function initialize(
        address _ctgToken,
        address _rewardsContract,
        address _admin
    ) public initializer {
        if (_ctgToken == address(0) || _rewardsContract == address(0) || _admin == address(0)) {
            revert InvalidAddress();
        }
        
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        
        ctgToken = CTGOneV3(_ctgToken);
        rewardsContract = CTGRewards(_rewardsContract);
        
        _grantRole(DEFAULT_ADMIN_ROLE, _admin);
        _grantRole(STAKING_MANAGER_ROLE, _admin);
        _grantRole(POOL_MANAGER_ROLE, _admin);
        _grantRole(UPGRADER_ROLE, _admin);
        
        // Initialize configuration
        rewardInterval = 1 days;
        compoundingInterval = 7 days;
        treasuryWallet = _admin;         // Default treasury is admin
        nextPoolId = 1;
        nextStakeId = 1;
        
        _initializeTierBenefits();
    }

    /**
     * @notice Zero the stored APYs and penalties. Call it in the upgrade transaction.
     */
    function initializeMembership() external reinitializer(2) onlyRole(UPGRADER_ROLE) {
        for (uint256 poolId = 1; poolId < nextPoolId; poolId++) {
            stakingPools[poolId].baseAPY = 0;
            stakingPools[poolId].bonusAPY = 0;
        }
        emergencyWithdrawPenalty = 0;
        earlyWithdrawPenalty = 0;
    }

    function _initializeTierBenefits() private {
        // Set tier thresholds
        tierThresholds[BenefitTier.BRONZE] = 1000 * 10**18;      // 1,000 CTG
        tierThresholds[BenefitTier.SILVER] = 10000 * 10**18;     // 10,000 CTG
        tierThresholds[BenefitTier.GOLD] = 50000 * 10**18;       // 50,000 CTG
        tierThresholds[BenefitTier.PLATINUM] = 100000 * 10**18;  // 100,000 CTG
        tierThresholds[BenefitTier.DIAMOND] = 500000 * 10**18;   // 500,000 CTG
        
        // Bronze benefits
        tierBenefits[BenefitTier.BRONZE] = TravelBenefit({
            discountPercentage: 200,     // 2%
            cashbackMultiplier: 100,     // 1x (1% base)
            earlyAccessHours: 2,
            prioritySupport: false,
            loungeAccess: false,
            freeUpgrades: false,
            companionDiscount: 100        // 1%
        });
        
        // Silver benefits
        tierBenefits[BenefitTier.SILVER] = TravelBenefit({
            discountPercentage: 500,     // 5%
            cashbackMultiplier: 115,     // 1.15x (1.15% effective)
            earlyAccessHours: 6,
            prioritySupport: false,
            loungeAccess: false,
            freeUpgrades: false,
            companionDiscount: 250        // 2.5%
        });
        
        // Gold benefits
        tierBenefits[BenefitTier.GOLD] = TravelBenefit({
            discountPercentage: 1000,    // 10%
            cashbackMultiplier: 130,     // 1.3x (1.3% effective)
            earlyAccessHours: 12,
            prioritySupport: true,
            loungeAccess: false,
            freeUpgrades: false,
            companionDiscount: 500        // 5%
        });
        
        // Platinum benefits
        tierBenefits[BenefitTier.PLATINUM] = TravelBenefit({
            discountPercentage: 1500,    // 15%
            cashbackMultiplier: 150,     // 1.5x (1.5% effective)
            earlyAccessHours: 24,
            prioritySupport: true,
            loungeAccess: true,
            freeUpgrades: false,
            companionDiscount: 750        // 7.5%
        });
        
        // Diamond benefits
        tierBenefits[BenefitTier.DIAMOND] = TravelBenefit({
            discountPercentage: 2000,    // 20%
            cashbackMultiplier: 200,     // 2x (2% effective)
            earlyAccessHours: 48,
            prioritySupport: true,
            loungeAccess: true,
            freeUpgrades: true,
            companionDiscount: 1000       // 10%
        });
    }


    // ============ Pool Management ============

    /**
     * @notice Create a new staking pool
     * @param name Pool name
     * @param poolType Type of pool
     * @param capacity Maximum capacity
     * @param baseAPY Base APY in basis points
     * @param minStake Minimum stake amount
     * @param maxStake Maximum stake amount
     * @param lockDuration Lock duration in seconds
     * @param destination Destination for destination-specific pools
     * @param season Season for seasonal pools
     * @param duration Pool duration in seconds
     */
    function createPool(
        string memory name,
        PoolType poolType,
        uint256 capacity,
        uint256 baseAPY,
        uint256 minStake,
        uint256 maxStake,
        uint256 lockDuration,
        Destination destination,
        Season season,
        uint256 duration
    ) external onlyRole(POOL_MANAGER_ROLE) returns (uint256) {
        if (baseAPY != 0) revert YieldDisabled();
        if (minStake == 0) revert InvalidAmount();
        if (maxStake < minStake) revert InvalidAmount();
        
        uint256 poolId = nextPoolId++;
        
        stakingPools[poolId] = StakingPool({
            name: name,
            poolType: poolType,
            totalStaked: 0,
            capacity: capacity,
            baseAPY: baseAPY,
            bonusAPY: 0,
            minStake: minStake,
            maxStake: maxStake,
            lockDuration: lockDuration,
            isActive: true,
            destination: destination,
            season: season,
            startTime: block.timestamp,
            endTime: duration > 0 ? block.timestamp + duration : 0
        });
        
        activePoolIds.push(poolId);
        
        emit PoolCreated(poolId, name, poolType, baseAPY);
        
        return poolId;
    }

    /**
     * @notice Update pool status
     * @param poolId Pool ID
     * @param isActive Active status
     */
    function updatePoolStatus(uint256 poolId, bool isActive) 
        external 
        onlyRole(POOL_MANAGER_ROLE) 
    {
        stakingPools[poolId].isActive = isActive;
    }

    /**
     * @notice Update pool APY
     * @param poolId Pool ID
     * @param newAPY New base APY
     */
    function updatePoolAPY(uint256 poolId, uint256 newAPY) 
        external 
        onlyRole(POOL_MANAGER_ROLE) 
    {
        if (newAPY != 0) revert YieldDisabled();
        stakingPools[poolId].baseAPY = 0;
    }

    // ============ Staking Functions ============

    /**
     * @notice Stake tokens in a pool
     * @param poolId Pool ID
     * @param amount Amount to stake
     */
    function stake(uint256 poolId, uint256 amount) 
        external 
        nonReentrant 
        returns (uint256) 
    {
        StakingPool storage pool = stakingPools[poolId];
        
        // Validations
        if (!pool.isActive) revert PoolNotActive();
        if (pool.endTime > 0 && block.timestamp > pool.endTime) revert PoolExpired();
        if (amount < pool.minStake || amount > pool.maxStake) revert InvalidAmount();
        if (pool.totalStaked + amount > pool.capacity) revert CapacityReached();
        
        // Transfer tokens
        require(ctgToken.transferFrom(msg.sender, address(this), amount), "transfer failed");
        
        // Create stake
        uint256 stakeId = nextStakeId++;
        uint256 lockEndTime = 0;
        
        if (pool.lockDuration > 0) {
            lockEndTime = block.timestamp + pool.lockDuration;
        }
        
        userStakes[msg.sender][stakeId] = StakeInfo({
            amount: amount,
            startTime: block.timestamp,
            lastRewardTime: block.timestamp,
            lockEndTime: lockEndTime,
            poolId: poolId,
            accumulatedRewards: 0,
            tier: _calculateTier(userInfo[msg.sender].totalStaked + amount),
            isActive: true
        });
        
        // Update user info
        UserStakingInfo storage user = userInfo[msg.sender];
        if (user.stakingStartDate == 0) {
            user.stakingStartDate = block.timestamp;
            totalUniqueStakers++;
        }
        user.totalStaked += amount;
        user.lastActionDate = block.timestamp;
        user.activeStakeIds.push(stakeId);
        userStakeIds[msg.sender].push(stakeId);
        
        // Update tier
        BenefitTier oldTier = user.currentTier;
        user.currentTier = _calculateTier(user.totalStaked);
        if (user.currentTier > oldTier) {
            emit TierUpgraded(msg.sender, oldTier, user.currentTier);
        }
        
        // Update pool and global stats
        pool.totalStaked += amount;
        totalValueLocked += amount;
        
        emit Staked(msg.sender, poolId, amount, lockEndTime);
        
        return stakeId;
    }

    /**
     * @notice Withdraw the locked CTG once the lock has ended. Benefits drop accordingly.
     */
    function unstake(uint256 stakeId) external nonReentrant {
        uint256 amount = _release(stakeId);
        emit Unstaked(msg.sender, stakeId, amount, 0);
    }

    /**
     * @notice Kept for ABI compatibility: same result as unstake, no penalty.
     */
    function emergencyUnstake(uint256 stakeId) external nonReentrant {
        uint256 amount = _release(stakeId);
        emit EmergencyWithdraw(msg.sender, amount, 0);
    }

    function _release(uint256 stakeId) private returns (uint256 amount) {
        StakeInfo storage stakeInfo = userStakes[msg.sender][stakeId];

        if (!stakeInfo.isActive) revert NotStaked();
        if (block.timestamp < stakeInfo.lockEndTime) revert LockPeriodActive();

        amount = stakeInfo.amount;
        stakeInfo.isActive = false;

        UserStakingInfo storage user = userInfo[msg.sender];
        user.totalStaked -= amount;
        user.lastActionDate = block.timestamp;

        for (uint256 i = 0; i < user.activeStakeIds.length; i++) {
            if (user.activeStakeIds[i] == stakeId) {
                user.activeStakeIds[i] = user.activeStakeIds[user.activeStakeIds.length - 1];
                user.activeStakeIds.pop();
                break;
            }
        }

        BenefitTier oldTier = user.currentTier;
        user.currentTier = _calculateTier(user.totalStaked);
        if (user.currentTier < oldTier) {
            emit TierUpgraded(msg.sender, oldTier, user.currentTier);
        }

        stakingPools[stakeInfo.poolId].totalStaked -= amount;
        totalValueLocked -= amount;

        require(ctgToken.transfer(msg.sender, amount), "transfer failed");
    }

    /// @notice Disabled: locking CTG earns no yield.
    function claimRewards(uint256) external pure {
        revert YieldDisabled();
    }

    /// @notice Disabled: locking CTG earns no yield.
    function compound(uint256) external pure {
        revert YieldDisabled();
    }

    // ============ Calculation Functions ============

    /// @notice Always zero; kept so existing interfaces keep working.
    function calculateRewards(address, uint256) public pure returns (uint256) {
        return 0;
    }

    /**
     * @notice Calculate user's tier based on staked amount
     * @param stakedAmount Amount staked
     */
    function _calculateTier(uint256 stakedAmount) private view returns (BenefitTier) {
        if (stakedAmount >= tierThresholds[BenefitTier.DIAMOND]) return BenefitTier.DIAMOND;
        if (stakedAmount >= tierThresholds[BenefitTier.PLATINUM]) return BenefitTier.PLATINUM;
        if (stakedAmount >= tierThresholds[BenefitTier.GOLD]) return BenefitTier.GOLD;
        if (stakedAmount >= tierThresholds[BenefitTier.SILVER]) return BenefitTier.SILVER;
        if (stakedAmount >= tierThresholds[BenefitTier.BRONZE]) return BenefitTier.BRONZE;
        return BenefitTier.NONE;
    }

    // ============ View Functions ============

    function getUserStakes(address user) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return userStakeIds[user];
    }

    function getActiveStakes(address user) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return userInfo[user].activeStakeIds;
    }

    function getStakeInfo(address user, uint256 stakeId) 
        external 
        view 
        returns (StakeInfo memory) 
    {
        return userStakes[user][stakeId];
    }

    function getUserInfo(address user) 
        external 
        view 
        returns (UserStakingInfo memory) 
    {
        return userInfo[user];
    }

    function getUserTier(address user) 
        external 
        view 
        returns (BenefitTier) 
    {
        return userInfo[user].currentTier;
    }

    function getTravelBenefits(address user) 
        external 
        view 
        returns (TravelBenefit memory) 
    {
        return tierBenefits[userInfo[user].currentTier];
    }

    function getPool(uint256 poolId) 
        external 
        view 
        returns (StakingPool memory) 
    {
        return stakingPools[poolId];
    }

    function getActivePools() 
        external 
        view 
        returns (uint256[] memory) 
    {
        return activePoolIds;
    }

    function getTotalRewards(address) external pure returns (uint256) {
        return 0;
    }

    function getDiscountPercentage(address user) 
        external 
        view 
        returns (uint256) 
    {
        return tierBenefits[userInfo[user].currentTier].discountPercentage;
    }

    // ============ Admin Functions ============

    function updateTierBenefits(
        BenefitTier tier,
        uint256 discountPercentage,
        uint256 cashbackMultiplier,
        uint256 earlyAccessHours
    ) external onlyRole(STAKING_MANAGER_ROLE) {
        TravelBenefit storage benefit = tierBenefits[tier];
        benefit.discountPercentage = discountPercentage;
        benefit.cashbackMultiplier = cashbackMultiplier;
        benefit.earlyAccessHours = earlyAccessHours;
    }

    function updateTierThreshold(BenefitTier tier, uint256 threshold) 
        external 
        onlyRole(STAKING_MANAGER_ROLE) 
    {
        tierThresholds[tier] = threshold;
    }

    function updateSeasonalBonus(Season season, uint256 bonusAPY) 
        external 
        onlyRole(POOL_MANAGER_ROLE) 
    {
        if (bonusAPY != 0) revert YieldDisabled();
        seasonalAPYBonus[season] = bonusAPY;
    }

    function updateDestinationBonus(Destination destination, uint256 bonusAPY) 
        external 
        onlyRole(POOL_MANAGER_ROLE) 
    {
        if (bonusAPY != 0) revert YieldDisabled();
        destinationAPYBonus[destination] = bonusAPY;
    }

    /// @notice Penalties are disabled; only zero is accepted.
    function updatePenalties(uint256 emergency, uint256 early) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (emergency != 0 || early != 0) revert InvalidAmount();
        emergencyWithdrawPenalty = 0;
        earlyWithdrawPenalty = 0;
    }

    /**
     * @notice Update treasury wallet address for penalty collection
     * @param _treasuryWallet New treasury wallet address
     */
    function updateTreasuryWallet(address _treasuryWallet) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (_treasuryWallet == address(0)) revert InvalidAddress();
        treasuryWallet = _treasuryWallet;
    }

    function emergencyWithdrawToken(address token, uint256 amount) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (token == address(0)) {
            payable(msg.sender).transfer(amount);
        } else {
            if (token == address(ctgToken)) {
                uint256 held = ctgToken.balanceOf(address(this));
                if (held < totalValueLocked || amount > held - totalValueLocked) revert InsufficientSurplus();
            }
            require(CTGOneV3(token).transfer(msg.sender, amount), "transfer failed");
        }
    }

    function _authorizeUpgrade(address newImplementation) 
        internal 
        override 
        onlyRole(UPGRADER_ROLE) 
    {}
}
