// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./CTGOneV3.sol";

/**
 * @title CTGRewards - Tourism Loyalty & Rewards System
 * @notice Complete loyalty program for travel and tourism industry
 * @dev Manages points, tiers, cashback, and partner integrations
 */
contract CTGRewards is
    Initializable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardUpgradeable
{
    using SafeERC20 for IERC20;

    // ============ Custom Errors ============
    error InvalidAddress();
    error InsufficientPoints();
    error InvalidTier();
    error RewardAlreadyClaimed();
    error PartnerNotActive();
    error InvalidMultiplier();
    error CooldownPeriodActive();
    error SeasonNotActive();
    error InvalidPercentage();
    error ArrayLengthMismatch();

    // ============ Roles ============
    bytes32 public constant REWARDS_MANAGER_ROLE = keccak256("REWARDS_MANAGER_ROLE");
    bytes32 public constant PARTNER_ROLE = keccak256("PARTNER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    // ============ Enums ============
    enum MembershipTier {
        BRONZE,    // 0-999 points
        SILVER,    // 1000-4999 points
        GOLD,      // 5000-19999 points
        PLATINUM,  // 20000+ points
        DIAMOND    // 50000+ points (VIP)
    }

    enum BookingCategory {
        FLIGHT,
        HOTEL,
        CAR_RENTAL,
        CRUISE,
        TOUR_PACKAGE,
        RESTAURANT,
        ACTIVITY,
        TRANSPORT
    }

    enum Season {
        REGULAR,
        LOW,
        HIGH,
        PEAK
    }

    // ============ Structs ============
    struct MemberProfile {
        uint256 totalPoints;
        uint256 availablePoints;
        uint256 lifetimePoints;
        MembershipTier tier;
        uint256 tierExpiryDate;
        uint256 lastActivityDate;
        uint256 joinDate;
        uint256 totalBookings;
        uint256 totalSpent;
        bool isVIP;
    }

    struct PartnerConfig {
        string name;
        address walletAddress;
        uint256 basePointsMultiplier; // basis points (100 = 1x, 200 = 2x)
        uint256 cashbackPercentage;   // basis points (500 = 5%)
        bool isActive;
        BookingCategory[] supportedCategories;
    }

    struct SeasonalBonus {
        Season season;
        uint256 pointsMultiplier;  // basis points
        uint256 cashbackBonus;     // basis points
        uint256 startDate;
        uint256 endDate;
    }

    struct Reward {
        string name;
        string description;
        uint256 pointsCost;
        uint256 tokenValue;     // CTG tokens rewarded
        uint256 discountPercentage;  // For future bookings
        bool isActive;
        uint256 availableQuantity;
        MembershipTier minimumTier;
    }

    struct Referral {
        address referrer;
        uint256 referralCount;
        uint256 totalEarned;
        uint256 lastReferralDate;
    }

    // ============ State Variables ============
    CTGOneV3 public ctgToken;
    
    // Member data
    mapping(address => MemberProfile) public members;
    mapping(address => mapping(uint256 => bool)) public claimedRewards;
    mapping(address => Referral) public referrals;
    
    // Partner system
    mapping(address => PartnerConfig) public partners;
    address[] public partnerList;
    
    // Rewards catalog
    Reward[] public rewardsCatalog;
    
    // Tier configuration
    mapping(MembershipTier => uint256) public tierThresholds;
    mapping(MembershipTier => uint256) public tierMultipliers;
    mapping(MembershipTier => uint256) public tierCashbackRates;
    
    // Seasonal configuration
    SeasonalBonus public currentSeasonalBonus;
    
    // Points configuration
    uint256 public basePointsPerToken; // Points earned per CTG spent
    uint256 public pointsExpiryDays;
    uint256 public referralBonusPoints;
    uint256 public welcomeBonusPoints;
    
    // Cooldown and limits
    mapping(address => uint256) public lastRedemption;
    uint256 public redemptionCooldown;
    uint256 public dailyRedemptionLimit;
    mapping(address => mapping(uint256 => uint256)) public dailyRedemptions;

    // ============ Events ============
    event PointsEarned(
        address indexed member,
        uint256 points,
        BookingCategory category,
        address partner
    );
    event PointsRedeemed(
        address indexed member,
        uint256 points,
        uint256 rewardId
    );
    event TierUpgraded(
        address indexed member,
        MembershipTier oldTier,
        MembershipTier newTier
    );
    event CashbackIssued(
        address indexed member,
        uint256 amount,
        BookingCategory category
    );
    event PartnerAdded(
        address indexed partner,
        string name
    );
    event SeasonalBonusActivated(
        Season season,
        uint256 multiplier
    );
    event ReferralCompleted(
        address indexed referrer,
        address indexed referred,
        uint256 bonus
    );

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the rewards contract
     * @param _ctgToken Address of the CTG token
     * @param _admin Admin address
     */
    function initialize(
        address _ctgToken,
        address _admin
    ) public initializer {
        if (_ctgToken == address(0) || _admin == address(0)) revert InvalidAddress();
        
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        
        ctgToken = CTGOneV3(_ctgToken);
        
        _grantRole(DEFAULT_ADMIN_ROLE, _admin);
        _grantRole(REWARDS_MANAGER_ROLE, _admin);
        _grantRole(UPGRADER_ROLE, _admin);
        
        // Initialize tier thresholds
        tierThresholds[MembershipTier.BRONZE] = 0;
        tierThresholds[MembershipTier.SILVER] = 1000;
        tierThresholds[MembershipTier.GOLD] = 5000;
        tierThresholds[MembershipTier.PLATINUM] = 20000;
        tierThresholds[MembershipTier.DIAMOND] = 50000;
        
        // Initialize tier multipliers (basis points)
        tierMultipliers[MembershipTier.BRONZE] = 100;    // 1x
        tierMultipliers[MembershipTier.SILVER] = 125;    // 1.25x
        tierMultipliers[MembershipTier.GOLD] = 150;      // 1.5x
        tierMultipliers[MembershipTier.PLATINUM] = 200;  // 2x
        tierMultipliers[MembershipTier.DIAMOND] = 300;   // 3x
        
        // Initialize tier cashback rates (basis points)
        tierCashbackRates[MembershipTier.BRONZE] = 100;    // 1%
        tierCashbackRates[MembershipTier.SILVER] = 150;    // 1.5%
        tierCashbackRates[MembershipTier.GOLD] = 200;      // 2%
        tierCashbackRates[MembershipTier.PLATINUM] = 250;  // 2.5%
        tierCashbackRates[MembershipTier.DIAMOND] = 300;   // 3%
        
        // Default configuration
        basePointsPerToken = 10; // 10 points per CTG
        pointsExpiryDays = 365;
        referralBonusPoints = 500;
        welcomeBonusPoints = 100;
        redemptionCooldown = 1 days;
        dailyRedemptionLimit = 5;
    }

    // ============ Member Management ============

    /**
     * @notice Register a new member
     * @param referrer Optional referrer address
     */
    function registerMember(address referrer) external {
        if (members[msg.sender].joinDate > 0) return; // Already registered
        
        members[msg.sender] = MemberProfile({
            totalPoints: welcomeBonusPoints,
            availablePoints: welcomeBonusPoints,
            lifetimePoints: welcomeBonusPoints,
            tier: MembershipTier.BRONZE,
            tierExpiryDate: block.timestamp + 365 days,
            lastActivityDate: block.timestamp,
            joinDate: block.timestamp,
            totalBookings: 0,
            totalSpent: 0,
            isVIP: false
        });
        
        // Handle referral
        if (referrer != address(0) && referrer != msg.sender) {
            _processReferral(referrer, msg.sender);
        }
        
        emit TierUpgraded(msg.sender, MembershipTier.BRONZE, MembershipTier.BRONZE);
    }

    /**
     * @notice Earn points from a booking
     * @param member Member address
     * @param amount Booking amount in CTG
     * @param category Booking category
     * @param partner Partner address (optional)
     */
    function earnPoints(
        address member,
        uint256 amount,
        BookingCategory category,
        address partner
    ) external nonReentrant {
        if (msg.sender != address(ctgToken) && !hasRole(PARTNER_ROLE, msg.sender)) {
            revert PartnerNotActive();
        }
        
        MemberProfile storage profile = members[member];
        if (profile.joinDate == 0) {
            // Auto-register if not registered
            members[member] = MemberProfile({
                totalPoints: 0,
                availablePoints: 0,
                lifetimePoints: 0,
                tier: MembershipTier.BRONZE,
                tierExpiryDate: block.timestamp + 365 days,
                lastActivityDate: block.timestamp,
                joinDate: block.timestamp,
                totalBookings: 0,
                totalSpent: 0,
                isVIP: false
            });
            profile = members[member];
        }
        
        // Calculate base points
        uint256 points = (amount * basePointsPerToken) / 1e18;
        
        // Apply tier multiplier
        points = (points * tierMultipliers[profile.tier]) / 100;
        
        // Apply partner multiplier if applicable
        if (partner != address(0) && partners[partner].isActive) {
            points = (points * partners[partner].basePointsMultiplier) / 100;
        }
        
        // Apply seasonal bonus
        if (currentSeasonalBonus.season != Season.REGULAR &&
            block.timestamp >= currentSeasonalBonus.startDate &&
            block.timestamp <= currentSeasonalBonus.endDate) {
            points = (points * currentSeasonalBonus.pointsMultiplier) / 100;
        }
        
        // Update member profile
        profile.totalPoints += points;
        profile.availablePoints += points;
        profile.lifetimePoints += points;
        profile.lastActivityDate = block.timestamp;
        profile.totalBookings++;
        profile.totalSpent += amount;
        
        // Check for tier upgrade
        _checkTierUpgrade(member);
        
        emit PointsEarned(member, points, category, partner);
    }

    /**
     * @notice Redeem points for rewards
     * @param rewardId ID of the reward to redeem
     */
    function redeemReward(uint256 rewardId) external nonReentrant {
        Reward storage reward = rewardsCatalog[rewardId];
        MemberProfile storage profile = members[msg.sender];
        
        if (!reward.isActive) revert RewardAlreadyClaimed();
        if (profile.availablePoints < reward.pointsCost) revert InsufficientPoints();
        if (profile.tier < reward.minimumTier) revert InvalidTier();
        if (reward.availableQuantity == 0) revert RewardAlreadyClaimed();
        
        // Check cooldown
        if (block.timestamp < lastRedemption[msg.sender] + redemptionCooldown) {
            revert CooldownPeriodActive();
        }
        
        // Check daily limit
        uint256 today = block.timestamp / 1 days;
        if (dailyRedemptions[msg.sender][today] >= dailyRedemptionLimit) {
            revert CooldownPeriodActive();
        }
        
        // Process redemption
        profile.availablePoints -= reward.pointsCost;
        reward.availableQuantity--;
        lastRedemption[msg.sender] = block.timestamp;
        dailyRedemptions[msg.sender][today]++;
        claimedRewards[msg.sender][rewardId] = true;
        
        // Transfer CTG tokens if applicable
        if (reward.tokenValue > 0) {
            IERC20(address(ctgToken)).safeTransfer(msg.sender, reward.tokenValue);
        }
        
        emit PointsRedeemed(msg.sender, reward.pointsCost, rewardId);
    }

    /**
     * @notice Issue cashback for a booking
     * @param member Member address
     * @param amount Booking amount
     * @param category Booking category
     */
    function issueCashback(
        address member,
        uint256 amount,
        BookingCategory category
    ) external nonReentrant returns (uint256) {
        if (!hasRole(PARTNER_ROLE, msg.sender)) revert PartnerNotActive();
        
        MemberProfile storage profile = members[member];
        
        // Calculate cashback based on tier
        uint256 cashback = (amount * tierCashbackRates[profile.tier]) / 10000;
        
        // Apply partner cashback rate if higher
        if (partners[msg.sender].cashbackPercentage > tierCashbackRates[profile.tier]) {
            cashback = (amount * partners[msg.sender].cashbackPercentage) / 10000;
        }
        
        // Apply seasonal bonus (capped to ensure total stays within 3%)
        if (currentSeasonalBonus.season != Season.REGULAR &&
            block.timestamp >= currentSeasonalBonus.startDate &&
            block.timestamp <= currentSeasonalBonus.endDate) {
            uint256 bonusAmount = (cashback * currentSeasonalBonus.cashbackBonus) / 10000;
            // Ensure total cashback doesn't exceed 3% of amount
            uint256 maxCashback = (amount * 300) / 10000; // 3%
            if (cashback + bonusAmount > maxCashback) {
                cashback = maxCashback;
            } else {
                cashback = cashback + bonusAmount;
            }
        }
        
        // Transfer cashback in CTG tokens
        IERC20(address(ctgToken)).safeTransfer(member, cashback);
        
        emit CashbackIssued(member, cashback, category);
        
        return cashback;
    }

    // ============ Tier Management ============

    function _checkTierUpgrade(address member) private {
        MemberProfile storage profile = members[member];
        MembershipTier oldTier = profile.tier;
        MembershipTier newTier = _calculateTier(profile.lifetimePoints);
        
        if (newTier > oldTier) {
            profile.tier = newTier;
            profile.tierExpiryDate = block.timestamp + 365 days;
            emit TierUpgraded(member, oldTier, newTier);
        }
    }

    function _calculateTier(uint256 points) private view returns (MembershipTier) {
        if (points >= tierThresholds[MembershipTier.DIAMOND]) return MembershipTier.DIAMOND;
        if (points >= tierThresholds[MembershipTier.PLATINUM]) return MembershipTier.PLATINUM;
        if (points >= tierThresholds[MembershipTier.GOLD]) return MembershipTier.GOLD;
        if (points >= tierThresholds[MembershipTier.SILVER]) return MembershipTier.SILVER;
        return MembershipTier.BRONZE;
    }

    // ============ Referral System ============

    function _processReferral(address referrer, address referred) private {
        referrals[referrer].referralCount++;
        referrals[referrer].totalEarned += referralBonusPoints;
        referrals[referrer].lastReferralDate = block.timestamp;
        
        members[referrer].availablePoints += referralBonusPoints;
        members[referrer].totalPoints += referralBonusPoints;
        
        emit ReferralCompleted(referrer, referred, referralBonusPoints);
    }

    // ============ Partner Management ============

    function addPartner(
        address partner,
        string memory name,
        uint256 multiplier,
        uint256 cashbackRate,
        BookingCategory[] memory categories
    ) external onlyRole(REWARDS_MANAGER_ROLE) {
        if (partner == address(0)) revert InvalidAddress();
        if (multiplier < 100) revert InvalidMultiplier();
        if (cashbackRate > 300) revert InvalidPercentage(); // Max 3%
        
        partners[partner] = PartnerConfig({
            name: name,
            walletAddress: partner,
            basePointsMultiplier: multiplier,
            cashbackPercentage: cashbackRate,
            isActive: true,
            supportedCategories: categories
        });
        
        partnerList.push(partner);
        _grantRole(PARTNER_ROLE, partner);
        
        emit PartnerAdded(partner, name);
    }

    function updatePartnerStatus(address partner, bool status) 
        external 
        onlyRole(REWARDS_MANAGER_ROLE) 
    {
        partners[partner].isActive = status;
    }

    // ============ Seasonal Management ============

    function setSeasonalBonus(
        Season season,
        uint256 pointsMultiplier,
        uint256 cashbackBonus,
        uint256 duration
    ) external onlyRole(REWARDS_MANAGER_ROLE) {
        currentSeasonalBonus = SeasonalBonus({
            season: season,
            pointsMultiplier: pointsMultiplier,
            cashbackBonus: cashbackBonus,
            startDate: block.timestamp,
            endDate: block.timestamp + duration
        });
        
        emit SeasonalBonusActivated(season, pointsMultiplier);
    }

    // ============ Rewards Catalog Management ============

    function addReward(
        string memory name,
        string memory description,
        uint256 pointsCost,
        uint256 tokenValue,
        uint256 discountPercentage,
        uint256 quantity,
        MembershipTier minimumTier
    ) external onlyRole(REWARDS_MANAGER_ROLE) {
        rewardsCatalog.push(Reward({
            name: name,
            description: description,
            pointsCost: pointsCost,
            tokenValue: tokenValue,
            discountPercentage: discountPercentage,
            isActive: true,
            availableQuantity: quantity,
            minimumTier: minimumTier
        }));
    }

    function updateReward(
        uint256 rewardId,
        uint256 pointsCost,
        uint256 tokenValue,
        bool isActive
    ) external onlyRole(REWARDS_MANAGER_ROLE) {
        Reward storage reward = rewardsCatalog[rewardId];
        reward.pointsCost = pointsCost;
        reward.tokenValue = tokenValue;
        reward.isActive = isActive;
    }

    // ============ View Functions ============

    function getMemberProfile(address member) 
        external 
        view 
        returns (MemberProfile memory) 
    {
        return members[member];
    }

    function getAvailableRewards(address member) 
        external 
        view 
        returns (Reward[] memory) 
    {
        MemberProfile memory profile = members[member];
        uint256 count = 0;
        
        // Count available rewards
        for (uint256 i = 0; i < rewardsCatalog.length; i++) {
            if (rewardsCatalog[i].isActive &&
                rewardsCatalog[i].availableQuantity > 0 &&
                rewardsCatalog[i].minimumTier <= profile.tier &&
                profile.availablePoints >= rewardsCatalog[i].pointsCost) {
                count++;
            }
        }
        
        // Build array of available rewards
        Reward[] memory available = new Reward[](count);
        uint256 index = 0;
        
        for (uint256 i = 0; i < rewardsCatalog.length; i++) {
            if (rewardsCatalog[i].isActive &&
                rewardsCatalog[i].availableQuantity > 0 &&
                rewardsCatalog[i].minimumTier <= profile.tier &&
                profile.availablePoints >= rewardsCatalog[i].pointsCost) {
                available[index++] = rewardsCatalog[i];
            }
        }
        
        return available;
    }

    function calculatePointsForBooking(
        address member,
        uint256 amount,
        BookingCategory category,
        address partner
    ) external view returns (uint256) {
        MemberProfile memory profile = members[member];
        
        uint256 points = (amount * basePointsPerToken) / 1e18;
        points = (points * tierMultipliers[profile.tier]) / 100;
        
        if (partner != address(0) && partners[partner].isActive) {
            points = (points * partners[partner].basePointsMultiplier) / 100;
        }
        
        if (currentSeasonalBonus.season != Season.REGULAR &&
            block.timestamp >= currentSeasonalBonus.startDate &&
            block.timestamp <= currentSeasonalBonus.endDate) {
            points = (points * currentSeasonalBonus.pointsMultiplier) / 100;
        }
        
        return points;
    }

    // ============ Admin Functions ============

    function setVIPStatus(address member, bool status) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        members[member].isVIP = status;
        if (status && members[member].tier < MembershipTier.PLATINUM) {
            members[member].tier = MembershipTier.PLATINUM;
        }
    }

    function emergencyWithdraw(address token, uint256 amount) 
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