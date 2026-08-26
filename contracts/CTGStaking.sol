// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./CTGOneV3.sol";
import "./CTGRewards.sol";

/**
 * @title CTGStaking - Tourism Staking System with Travel Benefits
 * @notice Stake CTG tokens for travel discounts, APY rewards, and exclusive access
 * @dev Integrates with rewards and booking systems for travel benefits
 */
contract CTGStaking is
    Initializable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardUpgradeable
{
    using SafeERC20 for IERC20;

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
    error TreasuryNotSet();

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

    // Appended after initial layout (upgrade-safe: added at the end,
    // nothing existing reordered or resized). Destination for early/
    // emergency withdrawal penalties -- see setTreasury().
    address public treasury;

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
    event TreasuryUpdated(
        address indexed oldTreasury,
        address indexed newTreasury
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
        emergencyWithdrawPenalty = 2500; // 25%
        earlyWithdrawPenalty = 1000;     // 10%
        nextPoolId = 1;
        nextStakeId = 1;
        treasury = _admin; // bootstrap default; admin should point this at a real treasury/multisig via setTreasury()

        _initializeTierBenefits();
        _initializeSeasonalBonuses();
    }

    /**
     * @notice Update the treasury address that receives early/emergency
     * withdrawal penalties.
     * @dev A contract already deployed and initialized before this fix was
     * added will have treasury == address(0) until DEFAULT_ADMIN_ROLE calls
     * this once after upgrading -- emergencyUnstake() reverts with
     * TreasuryNotSet() until then rather than silently misdirecting funds.
     */
    function setTreasury(address _treasury) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_treasury == address(0)) revert InvalidAddress();
        emit TreasuryUpdated(treasury, _treasury);
        treasury = _treasury;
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

    function _initializeSeasonalBonuses() private {
        // Season bonuses (basis points)
        seasonalAPYBonus[Season.REGULAR] = 0;
        seasonalAPYBonus[Season.SPRING] = 100;     // +1%
        seasonalAPYBonus[Season.SUMMER] = 200;     // +2%
        seasonalAPYBonus[Season.AUTUMN] = 100;     // +1%
        seasonalAPYBonus[Season.WINTER] = 150;     // +1.5%
        seasonalAPYBonus[Season.HOLIDAY] = 300;    // +3%
        
        // Destination bonuses (basis points)
        destinationAPYBonus[Destination.GLOBAL] = 0;
        destinationAPYBonus[Destination.EUROPE] = 50;
        destinationAPYBonus[Destination.ASIA] = 75;
        destinationAPYBonus[Destination.AMERICAS] = 50;
        destinationAPYBonus[Destination.AFRICA] = 100;
        destinationAPYBonus[Destination.OCEANIA] = 75;
        destinationAPYBonus[Destination.CARIBBEAN] = 125;
        destinationAPYBonus[Destination.MEDITERRANEAN] = 100;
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
        if (baseAPY > 10000) revert InvalidAPY(); // Max 100% APY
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
        
        // Calculate bonus APY
        if (poolType == PoolType.SEASONAL) {
            stakingPools[poolId].bonusAPY = seasonalAPYBonus[season];
        } else if (poolType == PoolType.DESTINATION) {
            stakingPools[poolId].bonusAPY = destinationAPYBonus[destination];
        }
        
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
        if (newAPY > 10000) revert InvalidAPY();
        stakingPools[poolId].baseAPY = newAPY;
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
        IERC20(address(ctgToken)).safeTransferFrom(msg.sender, address(this), amount);
        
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
     * @notice Unstake tokens
     * @param stakeId Stake ID
     */
    function unstake(uint256 stakeId) external nonReentrant {
        StakeInfo storage stakeInfo = userStakes[msg.sender][stakeId];
        
        if (!stakeInfo.isActive) revert NotStaked();
        if (block.timestamp < stakeInfo.lockEndTime) revert LockPeriodActive();
        
        uint256 amount = stakeInfo.amount;
        uint256 rewards = calculateRewards(msg.sender, stakeId);
        
        // Update stake status
        stakeInfo.isActive = false;
        
        // Update user info
        UserStakingInfo storage user = userInfo[msg.sender];
        user.totalStaked -= amount;
        user.totalRewardsEarned += rewards;
        user.lastActionDate = block.timestamp;
        
        // Remove from active stakes
        for (uint256 i = 0; i < user.activeStakeIds.length; i++) {
            if (user.activeStakeIds[i] == stakeId) {
                user.activeStakeIds[i] = user.activeStakeIds[user.activeStakeIds.length - 1];
                user.activeStakeIds.pop();
                break;
            }
        }
        
        // Update tier
        BenefitTier oldTier = user.currentTier;
        user.currentTier = _calculateTier(user.totalStaked);
        if (user.currentTier < oldTier) {
            emit TierUpgraded(msg.sender, oldTier, user.currentTier);
        }
        
        // Update pool and global stats
        stakingPools[stakeInfo.poolId].totalStaked -= amount;
        totalValueLocked -= amount;
        totalRewardsDistributed += rewards;
        
        // Transfer tokens and rewards
        IERC20(address(ctgToken)).safeTransfer(msg.sender, amount + rewards);
        
        emit Unstaked(msg.sender, stakeId, amount, rewards);
    }

    /**
     * @notice Emergency withdraw with penalty
     * @param stakeId Stake ID
     */
    function emergencyUnstake(uint256 stakeId) external nonReentrant {
        StakeInfo storage stakeInfo = userStakes[msg.sender][stakeId];

        if (!stakeInfo.isActive) revert NotStaked();
        if (treasury == address(0)) revert TreasuryNotSet();

        uint256 amount = stakeInfo.amount;
        uint256 penalty = 0;
        
        if (block.timestamp < stakeInfo.lockEndTime) {
            penalty = (amount * emergencyWithdrawPenalty) / 10000;
        } else {
            penalty = (amount * earlyWithdrawPenalty) / 10000;
        }
        
        uint256 withdrawAmount = amount - penalty;
        
        // Update stake status
        stakeInfo.isActive = false;
        
        // Update user info
        UserStakingInfo storage user = userInfo[msg.sender];
        user.totalStaked -= amount;
        user.lastActionDate = block.timestamp;
        
        // Remove from active stakes
        for (uint256 i = 0; i < user.activeStakeIds.length; i++) {
            if (user.activeStakeIds[i] == stakeId) {
                user.activeStakeIds[i] = user.activeStakeIds[user.activeStakeIds.length - 1];
                user.activeStakeIds.pop();
                break;
            }
        }
        
        // Update tier
        user.currentTier = _calculateTier(user.totalStaked);
        
        // Update pool and global stats
        stakingPools[stakeInfo.poolId].totalStaked -= amount;
        totalValueLocked -= amount;
        
        // Transfer tokens: user gets principal minus penalty, penalty goes
        // to treasury (previously this sent the penalty back to
        // _msgSender(), i.e. the same user, which made the penalty a no-op).
        IERC20(address(ctgToken)).safeTransfer(msg.sender, withdrawAmount);
        if (penalty > 0) {
            IERC20(address(ctgToken)).safeTransfer(treasury, penalty);
        }
        
        emit EmergencyWithdraw(msg.sender, withdrawAmount, penalty);
    }

    /**
     * @notice Claim accumulated rewards
     * @param stakeId Stake ID
     */
    function claimRewards(uint256 stakeId) external nonReentrant {
        StakeInfo storage stakeInfo = userStakes[msg.sender][stakeId];
        
        if (!stakeInfo.isActive) revert NotStaked();
        
        uint256 rewards = calculateRewards(msg.sender, stakeId);
        if (rewards == 0) revert RewardsNotReady();
        
        stakeInfo.lastRewardTime = block.timestamp;
        stakeInfo.accumulatedRewards = 0;
        
        UserStakingInfo storage user = userInfo[msg.sender];
        user.totalRewardsEarned += rewards;
        user.totalRewardsClaimed += rewards;
        
        totalRewardsDistributed += rewards;
        
        IERC20(address(ctgToken)).safeTransfer(msg.sender, rewards);
        
        emit RewardsClaimed(msg.sender, rewards);
    }

    /**
     * @notice Compound rewards into stake
     * @param stakeId Stake ID
     */
    function compound(uint256 stakeId) external nonReentrant {
        StakeInfo storage stakeInfo = userStakes[msg.sender][stakeId];
        
        if (!stakeInfo.isActive) revert NotStaked();
        
        uint256 rewards = calculateRewards(msg.sender, stakeId);
        if (rewards == 0) revert RewardsNotReady();
        
        // Add rewards to stake
        stakeInfo.amount += rewards;
        stakeInfo.lastRewardTime = block.timestamp;
        stakeInfo.accumulatedRewards = 0;
        
        // Update user info
        UserStakingInfo storage user = userInfo[msg.sender];
        user.totalStaked += rewards;
        user.totalRewardsEarned += rewards;
        
        // Update tier if needed
        BenefitTier oldTier = user.currentTier;
        user.currentTier = _calculateTier(user.totalStaked);
        if (user.currentTier > oldTier) {
            emit TierUpgraded(msg.sender, oldTier, user.currentTier);
        }
        
        // Update pool stats
        stakingPools[stakeInfo.poolId].totalStaked += rewards;
        totalValueLocked += rewards;
        
        emit CompoundExecuted(msg.sender, stakeId, rewards);
    }

    // ============ Calculation Functions ============

    /**
     * @notice Calculate pending rewards for a stake
     * @param user User address
     * @param stakeId Stake ID
     */
    function calculateRewards(address user, uint256 stakeId) 
        public 
        view 
        returns (uint256) 
    {
        StakeInfo memory stakeInfo = userStakes[user][stakeId];
        
        if (!stakeInfo.isActive) return 0;
        
        StakingPool memory pool = stakingPools[stakeInfo.poolId];
        
        uint256 timeElapsed = block.timestamp - stakeInfo.lastRewardTime;
        if (timeElapsed == 0) return stakeInfo.accumulatedRewards;
        
        // Calculate total APY (base + bonus)
        uint256 totalAPY = pool.baseAPY + pool.bonusAPY;
        
        // Add tier bonus
        BenefitTier tier = userInfo[user].currentTier;
        if (tier == BenefitTier.BRONZE) totalAPY += 50;      // +0.5%
        else if (tier == BenefitTier.SILVER) totalAPY += 100; // +1%
        else if (tier == BenefitTier.GOLD) totalAPY += 200;   // +2%
        else if (tier == BenefitTier.PLATINUM) totalAPY += 300; // +3%
        else if (tier == BenefitTier.DIAMOND) totalAPY += 500;  // +5%
        
        // Calculate rewards
        uint256 annualReward = (stakeInfo.amount * totalAPY) / 10000;
        uint256 reward = (annualReward * timeElapsed) / 365 days;
        
        return stakeInfo.accumulatedRewards + reward;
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

    function getTotalRewards(address user) 
        external 
        view 
        returns (uint256) 
    {
        uint256 totalRewards = 0;
        uint256[] memory stakeIds = userInfo[user].activeStakeIds;
        
        for (uint256 i = 0; i < stakeIds.length; i++) {
            totalRewards += calculateRewards(user, stakeIds[i]);
        }
        
        return totalRewards;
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
        if (bonusAPY > 1000) revert InvalidAPY(); // Max 10% bonus
        seasonalAPYBonus[season] = bonusAPY;
    }

    function updateDestinationBonus(Destination destination, uint256 bonusAPY) 
        external 
        onlyRole(POOL_MANAGER_ROLE) 
    {
        if (bonusAPY > 500) revert InvalidAPY(); // Max 5% bonus
        destinationAPYBonus[destination] = bonusAPY;
    }

    function updatePenalties(uint256 emergency, uint256 early) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (emergency > 5000 || early > 2500) revert InvalidAmount(); // Max 50% and 25%
        emergencyWithdrawPenalty = emergency;
        earlyWithdrawPenalty = early;
    }

    function emergencyWithdrawToken(address token, uint256 amount) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (token == address(0)) {
            // Reviewed: onlyRole(DEFAULT_ADMIN_ROLE)-gated, msg.sender is
            // always an admin recovering accidentally-sent native
            // currency -- see the identical pattern's note in
            // CTGBooking.emergencyWithdraw.
            // slither-disable-next-line arbitrary-send-eth
            payable(msg.sender).transfer(amount);
        } else {
            IERC20(token).safeTransfer(msg.sender, amount);
        }
    }

    function _authorizeUpgrade(address newImplementation) 
        internal 
        override 
        onlyRole(UPGRADER_ROLE) 
    {}
}