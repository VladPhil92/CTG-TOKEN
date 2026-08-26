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
 * @title CTGBooking - Tourism Booking & Escrow System
 * @notice Manages travel bookings with escrow, refunds, and payment splitting
 * @dev Integrates with rewards system for automatic points and cashback
 */
contract CTGBooking is 
    Initializable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardUpgradeable
{
    using SafeERC20 for IERC20;

    // ============ Custom Errors ============
    error InvalidAddress();
    error InvalidAmount();
    error BookingNotFound();
    error BookingNotActive();
    error BookingAlreadyConfirmed();
    error BookingAlreadyCancelled();
    error InvalidStatus();
    error UnauthorizedAction();
    error RefundPeriodExpired();
    error InsufficientEscrow();
    error DisputeAlreadyResolved();
    error InvalidPercentage();
    error ServiceNotDelivered();
    error InvalidDates();
    error PaymentAlreadyReleased();

    // ============ Roles ============
    bytes32 public constant BOOKING_MANAGER_ROLE = keccak256("BOOKING_MANAGER_ROLE");
    bytes32 public constant ARBITRATOR_ROLE = keccak256("ARBITRATOR_ROLE");
    bytes32 public constant SERVICE_PROVIDER_ROLE = keccak256("SERVICE_PROVIDER_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    // ============ Enums ============
    enum BookingStatus {
        PENDING,      // Initial state, payment in escrow
        CONFIRMED,    // Booking confirmed by provider
        IN_PROGRESS,  // Service being delivered
        COMPLETED,    // Service delivered, payment can be released
        CANCELLED,    // Booking cancelled
        REFUNDED,     // Refund issued
        DISPUTED,     // Under dispute
        RESOLVED      // Dispute resolved
    }

    enum ServiceType {
        FLIGHT,
        HOTEL,
        PACKAGE,
        CRUISE,
        CAR_RENTAL,
        ACTIVITY,
        RESTAURANT,
        TRANSPORT
    }

    enum RefundPolicy {
        NON_REFUNDABLE,
        PARTIAL_REFUNDABLE,  // Percentage based on time
        FULL_REFUNDABLE,     // Full refund within time limit
        FLEXIBLE            // Custom conditions
    }

    enum DisputeReason {
        SERVICE_NOT_PROVIDED,
        QUALITY_ISSUE,
        CANCELLATION_DISPUTE,
        PRICE_DISPUTE,
        OTHER
    }

    // ============ Structs ============
    struct Booking {
        uint256 bookingId;
        address traveler;
        address serviceProvider;
        uint256 amount;
        uint256 escrowAmount;
        ServiceType serviceType;
        BookingStatus status;
        uint256 bookingDate;
        uint256 serviceDate;
        uint256 checkInDate;
        uint256 checkOutDate;
        string bookingReference;
        RefundPolicy refundPolicy;
        uint256 refundDeadline;
        uint256 cancellationFee;
        bool pointsEarned;
        bool cashbackIssued;
    }

    struct PaymentSplit {
        address recipient;
        uint256 percentage; // Basis points (10000 = 100%)
        uint256 amount;
        bool isPaid;
        string description;
    }

    struct Dispute {
        uint256 bookingId;
        address initiator;
        DisputeReason reason;
        string description;
        uint256 proposedResolution; // Proposed refund amount
        uint256 createdAt;
        uint256 resolvedAt;
        bool isResolved;
        address resolver;
        string resolution;
    }

    struct ServiceProvider {
        string name;
        string providerType;
        address walletAddress;
        uint256 totalBookings;
        uint256 completedBookings;
        uint256 cancelledBookings;
        uint256 disputedBookings;
        uint256 averageRating;
        bool isVerified;
        bool isActive;
        uint256 commission; // Platform commission in basis points
    }

    struct CancellationRule {
        uint256 hoursBeforeService;
        uint256 refundPercentage; // Basis points
    }

    // ============ State Variables ============
    CTGOneV3 public ctgToken;
    CTGRewards public rewardsContract;
    
    // Booking management
    uint256 public nextBookingId;
    mapping(uint256 => Booking) public bookings;
    mapping(uint256 => PaymentSplit[]) public paymentSplits;
    mapping(uint256 => Dispute) public disputes;
    mapping(address => uint256[]) public userBookings;
    mapping(address => uint256[]) public providerBookings;
    
    // Service providers
    mapping(address => ServiceProvider) public serviceProviders;
    address[] public providerList;
    
    // Refund policies
    mapping(RefundPolicy => CancellationRule[]) public cancellationRules;
    
    // Platform configuration
    uint256 public platformCommission; // Basis points
    address public platformWallet;
    uint256 public minEscrowDuration;
    uint256 public maxEscrowDuration;
    uint256 public disputeResolutionTime;
    
    // Statistics
    uint256 public totalBookings;
    uint256 public totalEscrowValue;
    uint256 public totalRefundsIssued;
    uint256 public totalDisputesResolved;

    // ============ Events ============
    event BookingCreated(
        uint256 indexed bookingId,
        address indexed traveler,
        address indexed provider,
        uint256 amount,
        ServiceType serviceType
    );
    event BookingConfirmed(uint256 indexed bookingId);
    event BookingCompleted(uint256 indexed bookingId);
    event BookingCancelled(uint256 indexed bookingId, uint256 refundAmount);
    event PaymentReleased(uint256 indexed bookingId, uint256 amount);
    event RefundIssued(uint256 indexed bookingId, uint256 amount);
    event DisputeCreated(uint256 indexed bookingId, address initiator, DisputeReason reason);
    event DisputeResolved(uint256 indexed bookingId, address resolver, string resolution);
    event ServiceProviderAdded(address indexed provider, string name);
    event PaymentSplitExecuted(uint256 indexed bookingId, address recipient, uint256 amount);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the booking contract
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
        _grantRole(BOOKING_MANAGER_ROLE, _admin);
        _grantRole(ARBITRATOR_ROLE, _admin);
        _grantRole(UPGRADER_ROLE, _admin);
        
        // Initialize platform settings
        platformCommission = 250; // 2.5%
        platformWallet = _admin;
        minEscrowDuration = 1 days;
        maxEscrowDuration = 365 days;
        disputeResolutionTime = 7 days;
        nextBookingId = 1;
        
        // Initialize default cancellation rules
        _initializeCancellationRules();
    }

    function _initializeCancellationRules() private {
        // Full refundable policy
        cancellationRules[RefundPolicy.FULL_REFUNDABLE].push(
            CancellationRule(48, 10000)  // 100% refund if >48 hours
        );
        cancellationRules[RefundPolicy.FULL_REFUNDABLE].push(
            CancellationRule(24, 7500)   // 75% refund if >24 hours
        );
        cancellationRules[RefundPolicy.FULL_REFUNDABLE].push(
            CancellationRule(0, 0)       // 0% refund if <24 hours
        );
        
        // Partial refundable policy  
        cancellationRules[RefundPolicy.PARTIAL_REFUNDABLE].push(
            CancellationRule(72, 8000)   // 80% refund if >72 hours
        );
        cancellationRules[RefundPolicy.PARTIAL_REFUNDABLE].push(
            CancellationRule(48, 5000)   // 50% refund if >48 hours
        );
        cancellationRules[RefundPolicy.PARTIAL_REFUNDABLE].push(
            CancellationRule(24, 2500)   // 25% refund if >24 hours
        );
        cancellationRules[RefundPolicy.PARTIAL_REFUNDABLE].push(
            CancellationRule(0, 0)       // 0% refund if <24 hours
        );
    }

    // ============ Booking Management ============

    /**
     * @notice Create a new booking
     * @param provider Service provider address
     * @param amount Booking amount in CTG
     * @param serviceType Type of service
     * @param serviceDate Date of service
     * @param checkInDate Check-in date (for hotels)
     * @param checkOutDate Check-out date (for hotels)
     * @param refundPolicy Refund policy
     * @param bookingRef External booking reference
     */
    function createBooking(
        address provider,
        uint256 amount,
        ServiceType serviceType,
        uint256 serviceDate,
        uint256 checkInDate,
        uint256 checkOutDate,
        RefundPolicy refundPolicy,
        string memory bookingRef
    ) external nonReentrant returns (uint256) {
        return _createBooking(
            msg.sender,
            provider,
            amount,
            serviceType,
            serviceDate,
            checkInDate,
            checkOutDate,
            refundPolicy,
            bookingRef
        );
    }

    /**
     * @dev Shared booking-creation logic. Takes `traveler` explicitly
     * (always msg.sender of the external entry point that calls it) instead
     * of reading msg.sender internally, and is called directly -- never via
     * `this.` -- so it cannot collide with an already-active nonReentrant
     * guard and cannot end up attributing the booking to this contract's
     * own address instead of the real caller.
     */
    function _createBooking(
        address traveler,
        address provider,
        uint256 amount,
        ServiceType serviceType,
        uint256 serviceDate,
        uint256 checkInDate,
        uint256 checkOutDate,
        RefundPolicy refundPolicy,
        string memory bookingRef
    ) private returns (uint256) {
        if (provider == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();
        if (serviceDate < block.timestamp) revert InvalidDates();
        if (!serviceProviders[provider].isActive) revert UnauthorizedAction();

        uint256 bookingId = nextBookingId++;

        // Transfer tokens to escrow
        IERC20(address(ctgToken)).safeTransferFrom(traveler, address(this), amount);

        // refundDeadline is normally "24h before service", but serviceDate
        // is only guaranteed to be >= block.timestamp above, not >= 24h in
        // the future. Falling straight into `serviceDate - 24 hours` would
        // underflow (panic) for a booking made less than 24h before its own
        // service date. Fall back to "now" in that case instead.
        uint256 refundDeadline = serviceDate >= block.timestamp + 24 hours
            ? serviceDate - 24 hours
            : block.timestamp;

        // Create booking
        bookings[bookingId] = Booking({
            bookingId: bookingId,
            traveler: traveler,
            serviceProvider: provider,
            amount: amount,
            escrowAmount: amount,
            serviceType: serviceType,
            status: BookingStatus.PENDING,
            bookingDate: block.timestamp,
            serviceDate: serviceDate,
            checkInDate: checkInDate,
            checkOutDate: checkOutDate,
            bookingReference: bookingRef,
            refundPolicy: refundPolicy,
            refundDeadline: refundDeadline,
            cancellationFee: 0,
            pointsEarned: false,
            cashbackIssued: false
        });

        // Update tracking
        userBookings[traveler].push(bookingId);
        providerBookings[provider].push(bookingId);
        totalBookings++;
        totalEscrowValue += amount;

        // Update provider statistics
        serviceProviders[provider].totalBookings++;

        emit BookingCreated(bookingId, traveler, provider, amount, serviceType);

        return bookingId;
    }

    /**
     * @notice Create booking with payment splits
     * @param provider Service provider address
     * @param amount Booking amount
     * @param serviceType Type of service
     * @param serviceDate Date of service
     * @param refundPolicy Refund policy
     * @param bookingRef Booking reference
     * @param splits Payment split configuration
     */
    function createBookingWithSplits(
        address provider,
        uint256 amount,
        ServiceType serviceType,
        uint256 serviceDate,
        RefundPolicy refundPolicy,
        string memory bookingRef,
        PaymentSplit[] memory splits
    ) external nonReentrant returns (uint256) {
        // Validate splits
        uint256 totalPercentage = 0;
        for (uint256 i = 0; i < splits.length; i++) {
            totalPercentage += splits[i].percentage;
            if (splits[i].recipient == address(0)) revert InvalidAddress();
        }
        if (totalPercentage != 10000) revert InvalidPercentage(); // Must equal 100%

        // Create base booking. Previously this called `this.createBooking(...)`,
        // an external self-call that (a) collided with the nonReentrant guard
        // already held by this function, causing every call to revert, and
        // (b) would have made msg.sender inside createBooking equal to this
        // contract's own address instead of the real traveler, had it not
        // reverted first. Calling the shared internal helper directly with
        // the real caller fixes both.
        uint256 bookingId = _createBooking(
            msg.sender,
            provider,
            amount,
            serviceType,
            serviceDate,
            0,
            0,
            refundPolicy,
            bookingRef
        );
        
        // Store payment splits
        for (uint256 i = 0; i < splits.length; i++) {
            paymentSplits[bookingId].push(PaymentSplit({
                recipient: splits[i].recipient,
                percentage: splits[i].percentage,
                amount: (amount * splits[i].percentage) / 10000,
                isPaid: false,
                description: splits[i].description
            }));
        }
        
        return bookingId;
    }

    /**
     * @notice Confirm a booking (by service provider)
     * @param bookingId ID of the booking
     */
    function confirmBooking(uint256 bookingId) external nonReentrant {
        Booking storage booking = bookings[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (msg.sender != booking.serviceProvider) revert UnauthorizedAction();
        if (booking.status != BookingStatus.PENDING) revert InvalidStatus();
        
        booking.status = BookingStatus.CONFIRMED;
        
        emit BookingConfirmed(bookingId);
    }

    /**
     * @notice Mark booking as in progress (service delivery started)
     * @param bookingId ID of the booking
     */
    function startService(uint256 bookingId) external nonReentrant {
        Booking storage booking = bookings[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (msg.sender != booking.serviceProvider) revert UnauthorizedAction();
        if (booking.status != BookingStatus.CONFIRMED) revert InvalidStatus();
        if (block.timestamp < booking.serviceDate) revert ServiceNotDelivered();
        
        booking.status = BookingStatus.IN_PROGRESS;
    }

    /**
     * @notice Complete a booking and release payment
     * @param bookingId ID of the booking
     */
    function completeBooking(uint256 bookingId) external nonReentrant {
        Booking storage booking = bookings[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (booking.status != BookingStatus.IN_PROGRESS && 
            booking.status != BookingStatus.CONFIRMED) revert InvalidStatus();
        
        // Allow traveler or provider to complete after service date
        if (msg.sender != booking.traveler && msg.sender != booking.serviceProvider) {
            revert UnauthorizedAction();
        }
        
        // Auto-complete if past service date + buffer
        if (block.timestamp < booking.serviceDate + 1 days && 
            msg.sender == booking.serviceProvider) {
            revert ServiceNotDelivered();
        }
        
        booking.status = BookingStatus.COMPLETED;
        
        // Process payment
        _processPayment(bookingId);
        
        // Award loyalty points
        _processRewards(bookingId);
        
        // Update provider statistics
        serviceProviders[booking.serviceProvider].completedBookings++;
        
        emit BookingCompleted(bookingId);
    }

    /**
     * @notice Cancel a booking
     * @param bookingId ID of the booking
     */
    function cancelBooking(uint256 bookingId) external nonReentrant {
        Booking storage booking = bookings[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (booking.status != BookingStatus.PENDING && 
            booking.status != BookingStatus.CONFIRMED) revert InvalidStatus();
        
        // Only traveler or provider can cancel
        if (msg.sender != booking.traveler && msg.sender != booking.serviceProvider) {
            revert UnauthorizedAction();
        }
        
        booking.status = BookingStatus.CANCELLED;

        // Calculate refund based on policy
        uint256 refundAmount = _calculateRefund(bookingId);

        // Snapshot escrow before _issueRefund mutates it. _issueRefund
        // already does `booking.escrowAmount -= amount`, so reading
        // booking.escrowAmount again afterwards (as this code previously
        // did) double-counted the refund and underflowed on a full refund
        // (panic 0x11), reverting every cancellation that qualified for one.
        uint256 escrowBeforeRefund = booking.escrowAmount;

        if (refundAmount > 0) {
            _issueRefund(bookingId, refundAmount);
        }

        // Release remaining escrow to provider if any
        uint256 providerAmount = escrowBeforeRefund - refundAmount;
        if (providerAmount > 0) {
            // Apply platform commission
            uint256 commission = (providerAmount * platformCommission) / 10000;
            uint256 netAmount = providerAmount - commission;
            
            IERC20(address(ctgToken)).safeTransfer(booking.serviceProvider, netAmount);
            IERC20(address(ctgToken)).safeTransfer(platformWallet, commission);
            booking.escrowAmount = 0;
        }
        
        // Update provider statistics
        serviceProviders[booking.serviceProvider].cancelledBookings++;
        
        emit BookingCancelled(bookingId, refundAmount);
    }

    /**
     * @notice Calculate refund amount based on cancellation policy
     * @param bookingId ID of the booking
     */
    function _calculateRefund(uint256 bookingId) private view returns (uint256) {
        Booking memory booking = bookings[bookingId];
        
        if (booking.refundPolicy == RefundPolicy.NON_REFUNDABLE) {
            return 0;
        }
        
        if (booking.refundPolicy == RefundPolicy.FLEXIBLE) {
            // Custom logic for flexible policy
            if (msg.sender == booking.serviceProvider) {
                return booking.amount; // Full refund if provider cancels
            }
            return booking.amount / 2; // 50% refund if traveler cancels
        }
        
        // Calculate based on cancellation rules
        uint256 hoursUntilService = 0;
        if (booking.serviceDate > block.timestamp) {
            hoursUntilService = (booking.serviceDate - block.timestamp) / 1 hours;
        }
        
        CancellationRule[] memory rules = cancellationRules[booking.refundPolicy];
        
        for (uint256 i = 0; i < rules.length; i++) {
            if (hoursUntilService >= rules[i].hoursBeforeService) {
                return (booking.amount * rules[i].refundPercentage) / 10000;
            }
        }
        
        return 0;
    }

    /**
     * @notice Issue refund to traveler
     * @param bookingId ID of the booking
     * @param amount Refund amount
     */
    function _issueRefund(uint256 bookingId, uint256 amount) private {
        Booking storage booking = bookings[bookingId];
        
        if (amount > booking.escrowAmount) revert InsufficientEscrow();
        
        IERC20(address(ctgToken)).safeTransfer(booking.traveler, amount);
        booking.escrowAmount -= amount;
        booking.status = BookingStatus.REFUNDED;
        totalRefundsIssued += amount;
        
        emit RefundIssued(bookingId, amount);
    }

    /**
     * @notice Process payment release
     * @param bookingId ID of the booking
     */
    function _processPayment(uint256 bookingId) private {
        Booking storage booking = bookings[bookingId];
        
        if (booking.escrowAmount == 0) revert PaymentAlreadyReleased();
        
        uint256 amount = booking.escrowAmount;
        
        // Check if payment splits exist
        if (paymentSplits[bookingId].length > 0) {
            _processSplitPayments(bookingId);
        } else {
            // Single payment to provider
            uint256 commission = (amount * platformCommission) / 10000;
            uint256 netAmount = amount - commission;
            
            IERC20(address(ctgToken)).safeTransfer(booking.serviceProvider, netAmount);
            IERC20(address(ctgToken)).safeTransfer(platformWallet, commission);
            
            emit PaymentReleased(bookingId, netAmount);
        }
        
        booking.escrowAmount = 0;
        totalEscrowValue -= amount;
    }

    /**
     * @notice Process split payments
     * @param bookingId ID of the booking
     */
    function _processSplitPayments(uint256 bookingId) private {
        PaymentSplit[] storage splits = paymentSplits[bookingId];
        
        for (uint256 i = 0; i < splits.length; i++) {
            if (!splits[i].isPaid) {
                IERC20(address(ctgToken)).safeTransfer(splits[i].recipient, splits[i].amount);
                splits[i].isPaid = true;
                
                emit PaymentSplitExecuted(bookingId, splits[i].recipient, splits[i].amount);
            }
        }
    }

    /**
     * @notice Process rewards for completed booking
     * @param bookingId ID of the booking
     */
    function _processRewards(uint256 bookingId) private {
        Booking storage booking = bookings[bookingId];
        
        if (!booking.pointsEarned) {
            // Award loyalty points
            CTGRewards.BookingCategory category = _mapServiceType(booking.serviceType);
            rewardsContract.earnPoints(
                booking.traveler,
                booking.amount,
                category,
                booking.serviceProvider
            );
            booking.pointsEarned = true;
        }
        
        if (!booking.cashbackIssued) {
            // Issue cashback
            CTGRewards.BookingCategory category = _mapServiceType(booking.serviceType);
            rewardsContract.issueCashback(
                booking.traveler,
                booking.amount,
                category
            );
            booking.cashbackIssued = true;
        }
    }

    function _mapServiceType(ServiceType serviceType) private pure returns (CTGRewards.BookingCategory) {
        if (serviceType == ServiceType.FLIGHT) return CTGRewards.BookingCategory.FLIGHT;
        if (serviceType == ServiceType.HOTEL) return CTGRewards.BookingCategory.HOTEL;
        if (serviceType == ServiceType.CAR_RENTAL) return CTGRewards.BookingCategory.CAR_RENTAL;
        if (serviceType == ServiceType.CRUISE) return CTGRewards.BookingCategory.CRUISE;
        if (serviceType == ServiceType.PACKAGE) return CTGRewards.BookingCategory.TOUR_PACKAGE;
        if (serviceType == ServiceType.RESTAURANT) return CTGRewards.BookingCategory.RESTAURANT;
        if (serviceType == ServiceType.ACTIVITY) return CTGRewards.BookingCategory.ACTIVITY;
        return CTGRewards.BookingCategory.TRANSPORT;
    }

    // ============ Dispute Management ============

    /**
     * @notice Create a dispute for a booking
     * @param bookingId ID of the booking
     * @param reason Dispute reason
     * @param description Detailed description
     * @param proposedResolution Proposed refund amount
     */
    function createDispute(
        uint256 bookingId,
        DisputeReason reason,
        string memory description,
        uint256 proposedResolution
    ) external nonReentrant {
        Booking storage booking = bookings[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (msg.sender != booking.traveler && msg.sender != booking.serviceProvider) {
            revert UnauthorizedAction();
        }
        if (disputes[bookingId].createdAt > 0) revert DisputeAlreadyResolved();
        
        booking.status = BookingStatus.DISPUTED;
        
        disputes[bookingId] = Dispute({
            bookingId: bookingId,
            initiator: msg.sender,
            reason: reason,
            description: description,
            proposedResolution: proposedResolution,
            createdAt: block.timestamp,
            resolvedAt: 0,
            isResolved: false,
            resolver: address(0),
            resolution: ""
        });
        
        serviceProviders[booking.serviceProvider].disputedBookings++;
        
        emit DisputeCreated(bookingId, msg.sender, reason);
    }

    /**
     * @notice Resolve a dispute (arbitrator only)
     * @param bookingId ID of the booking
     * @param refundAmount Amount to refund
     * @param resolution Resolution description
     */
    function resolveDispute(
        uint256 bookingId,
        uint256 refundAmount,
        string memory resolution
    ) external onlyRole(ARBITRATOR_ROLE) nonReentrant {
        Booking storage booking = bookings[bookingId];
        Dispute storage dispute = disputes[bookingId];
        
        if (booking.bookingId == 0) revert BookingNotFound();
        if (booking.status != BookingStatus.DISPUTED) revert InvalidStatus();
        if (dispute.isResolved) revert DisputeAlreadyResolved();
        
        dispute.isResolved = true;
        dispute.resolvedAt = block.timestamp;
        dispute.resolver = msg.sender;
        dispute.resolution = resolution;
        
        if (refundAmount > 0) {
            _issueRefund(bookingId, refundAmount);
        }
        
        // Release remaining funds to provider
        if (booking.escrowAmount > 0) {
            uint256 commission = (booking.escrowAmount * platformCommission) / 10000;
            uint256 netAmount = booking.escrowAmount - commission;
            
            IERC20(address(ctgToken)).safeTransfer(booking.serviceProvider, netAmount);
            IERC20(address(ctgToken)).safeTransfer(platformWallet, commission);
            booking.escrowAmount = 0;
        }
        
        booking.status = BookingStatus.RESOLVED;
        totalDisputesResolved++;
        
        emit DisputeResolved(bookingId, msg.sender, resolution);
    }

    // ============ Service Provider Management ============

    /**
     * @notice Register a service provider
     * @param provider Provider address
     * @param name Provider name
     * @param providerType Type of provider
     * @param commission Custom commission rate
     */
    function registerServiceProvider(
        address provider,
        string memory name,
        string memory providerType,
        uint256 commission
    ) external onlyRole(BOOKING_MANAGER_ROLE) {
        if (provider == address(0)) revert InvalidAddress();
        if (commission > 5000) revert InvalidPercentage(); // Max 50% commission
        
        serviceProviders[provider] = ServiceProvider({
            name: name,
            providerType: providerType,
            walletAddress: provider,
            totalBookings: 0,
            completedBookings: 0,
            cancelledBookings: 0,
            disputedBookings: 0,
            averageRating: 0,
            isVerified: false,
            isActive: true,
            commission: commission
        });
        
        providerList.push(provider);
        _grantRole(SERVICE_PROVIDER_ROLE, provider);
        
        emit ServiceProviderAdded(provider, name);
    }

    /**
     * @notice Verify a service provider
     * @param provider Provider address
     */
    function verifyProvider(address provider) external onlyRole(BOOKING_MANAGER_ROLE) {
        serviceProviders[provider].isVerified = true;
    }

    /**
     * @notice Update provider status
     * @param provider Provider address
     * @param isActive Active status
     */
    function updateProviderStatus(address provider, bool isActive) 
        external 
        onlyRole(BOOKING_MANAGER_ROLE) 
    {
        serviceProviders[provider].isActive = isActive;
    }

    // ============ View Functions ============

    function getBooking(uint256 bookingId) external view returns (Booking memory) {
        return bookings[bookingId];
    }

    function getUserBookings(address user) external view returns (uint256[] memory) {
        return userBookings[user];
    }

    function getProviderBookings(address provider) external view returns (uint256[] memory) {
        return providerBookings[provider];
    }

    function getPaymentSplits(uint256 bookingId) external view returns (PaymentSplit[] memory) {
        return paymentSplits[bookingId];
    }

    function getDispute(uint256 bookingId) external view returns (Dispute memory) {
        return disputes[bookingId];
    }

    function getServiceProvider(address provider) external view returns (ServiceProvider memory) {
        return serviceProviders[provider];
    }

    function calculateRefundAmount(uint256 bookingId) external view returns (uint256) {
        return _calculateRefund(bookingId);
    }

    // ============ Admin Functions ============

    function updatePlatformCommission(uint256 commission) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (commission > 1000) revert InvalidPercentage(); // Max 10%
        platformCommission = commission;
    }

    function updatePlatformWallet(address wallet) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (wallet == address(0)) revert InvalidAddress();
        platformWallet = wallet;
    }

    function updateCancellationRule(
        RefundPolicy policy,
        uint256 index,
        uint256 hoursBeforeService,
        uint256 refundPercentage
    ) external onlyRole(BOOKING_MANAGER_ROLE) {
        if (refundPercentage > 10000) revert InvalidPercentage();
        
        if (index < cancellationRules[policy].length) {
            cancellationRules[policy][index] = CancellationRule(
                hoursBeforeService,
                refundPercentage
            );
        }
    }

    function emergencyWithdraw(address token, uint256 amount) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (token == address(0)) {
            // Reviewed: Slither flags any unconditional ETH send to
            // msg.sender as arbitrary-send-eth, but this function is
            // gated onlyRole(DEFAULT_ADMIN_ROLE) -- msg.sender here is
            // always an admin recovering accidentally-sent native
            // currency, not an arbitrary caller.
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