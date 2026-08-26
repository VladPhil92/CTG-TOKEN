// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "./CTGOneV3.sol";

/**
 * @title CTGAccounting - Complete Accounting System for CTG Token
 * @notice Tracks all transactions with exchange rates, pairs, and comprehensive reporting
 * @dev Integrates with price oracles for real-time valuation and tax reporting
 */
contract CTGAccounting is 
    Initializable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardUpgradeable
{
    // ============ Custom Errors ============
    error InvalidAddress();
    error InvalidAmount();
    error InvalidCurrency();
    error InvalidExchangeRate();
    error TransactionNotFound();
    error ReportingPeriodInvalid();
    error OracleNotAvailable();
    error UnauthorizedAccess();

    // ============ Roles ============
    bytes32 public constant ACCOUNTANT_ROLE = keccak256("ACCOUNTANT_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant RECORDER_ROLE = keccak256("RECORDER_ROLE");

    // ============ Enums ============
    enum TransactionType {
        TRANSFER,
        SWAP,
        PURCHASE,
        SALE,
        STAKING,
        UNSTAKING,
        REWARD,
        FEE,
        BURN,
        MINT,
        BOOKING,
        CASHBACK,
        REFUND
    }

    enum Currency {
        USD,
        EUR,
        GBP,
        JPY,
        CNY,
        AUD,
        CAD,
        CHF,
        MXN,
        BRL,
        MATIC,
        ETH,
        BTC,
        USDT,
        USDC
    }

    enum ReportPeriod {
        DAILY,
        WEEKLY,
        MONTHLY,
        QUARTERLY,
        YEARLY
    }

    // ============ Structs ============
    struct Transaction {
        uint256 id;
        address from;
        address to;
        uint256 amount;           // Amount in CTG
        uint256 exchangeRate;     // Rate at time of transaction (8 decimals)
        Currency currency;         // Currency paired with
        uint256 valueInCurrency;  // Value in the paired currency
        TransactionType txType;
        uint256 timestamp;
        uint256 blockNumber;
        bytes32 txHash;
        string memo;               // Optional memo for accounting
        bool isTaxable;
        uint256 gasUsed;
        uint256 gasPriceGwei;
    }

    struct AccountBalance {
        uint256 totalReceived;
        uint256 totalSent;
        uint256 totalFeesPaid;
        uint256 totalRewardsEarned;
        uint256 totalStaked;
        uint256 totalBurned;
        uint256 currentBalance;
        uint256 avgBuyPrice;      // Average purchase price in USD
        uint256 avgSellPrice;     // Average sale price in USD
        uint256 realizedPnL;      // Realized profit/loss in USD
        uint256 unrealizedPnL;    // Unrealized profit/loss in USD
    }

    struct ExchangeRate {
        uint256 rate;             // 8 decimal places
        uint256 timestamp;
        address oracle;
        bool isValid;
    }

    struct TaxReport {
        address account;
        uint256 year;
        uint256 totalIncome;      // In USD
        uint256 totalExpenses;    // In USD
        uint256 capitalGains;
        uint256 capitalLosses;
        uint256 netPnL;
        uint256[] transactionIds;
        bool finalized;
    }

    struct VolumeMetrics {
        uint256 volume24h;
        uint256 volume7d;
        uint256 volume30d;
        uint256 volumeTotal;
        uint256 transactionCount24h;
        uint256 transactionCount7d;
        uint256 transactionCount30d;
        uint256 transactionCountTotal;
    }

    struct PriceHistory {
        uint256 timestamp;
        uint256 openPrice;
        uint256 highPrice;
        uint256 lowPrice;
        uint256 closePrice;
        uint256 volume;
        Currency quoteCurrency;
    }

    // ============ State Variables ============
    CTGOneV3 public ctgToken;
    
    // Transaction tracking
    uint256 public nextTransactionId;
    mapping(uint256 => Transaction) public transactions;
    mapping(address => uint256[]) public userTransactions;
    mapping(bytes32 => uint256) public txHashToId;
    
    // Account balances and metrics
    mapping(address => AccountBalance) public accountBalances;
    mapping(address => mapping(uint256 => TaxReport)) public taxReports;
    
    // Exchange rates and price tracking
    mapping(Currency => ExchangeRate) public currentRates;
    mapping(Currency => mapping(uint256 => PriceHistory)) public priceHistory; // date => price
    uint256[] public priceHistoryDates;
    
    // Volume and metrics
    VolumeMetrics public globalMetrics;
    mapping(Currency => VolumeMetrics) public currencyMetrics;
    
    // Configuration
    address public priceOracle;
    uint256 public taxReportingThreshold; // Minimum USD value for tax reporting
    bool public autoTrackingEnabled;
    mapping(TransactionType => bool) public taxableTypes;
    
    // Cost basis tracking (FIFO)
    mapping(address => CostBasisEntry[]) public costBasis;
    
    struct CostBasisEntry {
        uint256 amount;
        uint256 costPerToken;    // In USD
        uint256 timestamp;
        uint256 transactionId;
    }

    // Appended after initial layout (upgrade-safe: new variable added at the
    // end of storage, nothing existing reordered or resized).
    uint256 public maxOracleAge; // Max age (seconds) before a rate is considered stale for auto-tracking

    // ============ Events ============
    event TransactionRecorded(
        uint256 indexed id,
        address indexed from,
        address indexed to,
        uint256 amount,
        uint256 valueUSD,
        TransactionType txType
    );
    event ExchangeRateUpdated(
        Currency indexed currency,
        uint256 rate,
        uint256 timestamp
    );
    event TaxReportGenerated(
        address indexed account,
        uint256 year,
        int256 netPnL
    );
    event PriceHistoryRecorded(
        Currency indexed currency,
        uint256 timestamp,
        uint256 closePrice
    );
    event CostBasisUpdated(
        address indexed account,
        uint256 amount,
        uint256 costPerToken
    );

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the accounting contract
     * @param _ctgToken Address of CTG token
     * @param _priceOracle Address of price oracle
     * @param _admin Admin address
     */
    function initialize(
        address _ctgToken,
        address _priceOracle,
        address _admin
    ) public initializer {
        if (_ctgToken == address(0) || _admin == address(0)) {
            revert InvalidAddress();
        }
        
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        
        ctgToken = CTGOneV3(_ctgToken);
        priceOracle = _priceOracle;
        
        _grantRole(DEFAULT_ADMIN_ROLE, _admin);
        _grantRole(ACCOUNTANT_ROLE, _admin);
        _grantRole(AUDITOR_ROLE, _admin);
        _grantRole(UPGRADER_ROLE, _admin);
        _grantRole(RECORDER_ROLE, _admin);

        if (_priceOracle != address(0)) {
            _grantRole(ORACLE_ROLE, _priceOracle);
        }

        // Initialize configuration
        nextTransactionId = 1;
        taxReportingThreshold = 600 * 10**8; // $600 USD (8 decimals)
        autoTrackingEnabled = true;
        maxOracleAge = 1 hours;
        
        // Set default taxable transaction types
        taxableTypes[TransactionType.SWAP] = true;
        taxableTypes[TransactionType.SALE] = true;
        taxableTypes[TransactionType.REWARD] = true;
        taxableTypes[TransactionType.CASHBACK] = true;
        taxableTypes[TransactionType.STAKING] = false;
        taxableTypes[TransactionType.UNSTAKING] = true;
    }

    /**
     * @notice Migration for a proxy that was already initialized before
     * RECORDER_ROLE and maxOracleAge existed in this contract.
     * @dev initialize() (above) only ever runs once, at first deployment
     * -- upgrading an already-initialized proxy to this implementation
     * does NOT re-run it. Without this migration, such a proxy would end
     * up with maxOracleAge == 0 (its zero-value default), which makes
     * autoTrackTransfer()'s staleness check (block.timestamp - rate.timestamp
     * > maxOracleAge) true for every rate, silently disabling all
     * auto-tracking; and with nobody holding RECORDER_ROLE, so
     * recordTransaction() would revert for the very admin who used to be
     * able to call it. Callable exactly once per proxy (reinitializer(2)),
     * only by an existing DEFAULT_ADMIN_ROLE holder -- which every
     * already-initialized proxy already has from its original initialize()
     * call. A fresh deployment on this contract version doesn't need it
     * (initialize() already sets both), but calling it afterward is a safe
     * no-op (_grantRole on an already-held role, and maxOracleAge reset to
     * the same 1-hour default).
     * @param recorder Address to grant RECORDER_ROLE to (pass address(0) to skip)
     */
    function migrateRecorderRoleAndOracleAge(address recorder)
        external
        reinitializer(2)
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        maxOracleAge = 1 hours;
        if (recorder != address(0)) {
            _grantRole(RECORDER_ROLE, recorder);
        }
    }

    // ============ Transaction Recording ============

    /**
     * @notice Record a transaction with full accounting details
     * @param from Sender address
     * @param to Receiver address
     * @param amount Amount in CTG
     * @param currency Currency used for exchange
     * @param exchangeRate Exchange rate at time of transaction
     * @param txType Type of transaction
     * @param memo Optional accounting memo
     */
    function recordTransaction(
        address from,
        address to,
        uint256 amount,
        Currency currency,
        uint256 exchangeRate,
        TransactionType txType,
        string memory memo
    ) external onlyRole(RECORDER_ROLE) nonReentrant returns (uint256) {
        return _recordTransaction(from, to, amount, currency, exchangeRate, txType, memo);
    }

    /**
     * @dev Shared implementation used by both the role-gated public entry
     * point above and the token-triggered auto-tracking hook below. Kept
     * internal (not called via `this.`) so it cannot be reentered through
     * an unrelated external call path and so it is not itself an
     * unauthenticated entry point.
     */
    function _recordTransaction(
        address from,
        address to,
        uint256 amount,
        Currency currency,
        uint256 exchangeRate,
        TransactionType txType,
        string memory memo
    ) internal returns (uint256) {
        // Validate inputs
        if (amount == 0) revert InvalidAmount();
        if (exchangeRate == 0) revert InvalidExchangeRate();

        // Calculate value in currency
        uint256 valueInCurrency = (amount * exchangeRate) / 10**18;
        
        // Create transaction record
        uint256 txId = nextTransactionId++;
        transactions[txId] = Transaction({
            id: txId,
            from: from,
            to: to,
            amount: amount,
            exchangeRate: exchangeRate,
            currency: currency,
            valueInCurrency: valueInCurrency,
            txType: txType,
            timestamp: block.timestamp,
            blockNumber: block.number,
            txHash: keccak256(abi.encodePacked(from, to, amount, block.timestamp)),
            memo: memo,
            isTaxable: taxableTypes[txType],
            gasUsed: 0, // Will be updated by oracle
            gasPriceGwei: 0 // Will be updated by oracle
        });
        
        // Update user transaction lists
        userTransactions[from].push(txId);
        if (to != address(0)) {
            userTransactions[to].push(txId);
        }
        
        // Update account balances
        _updateAccountBalance(from, to, amount, valueInCurrency, txType);
        
        // Update cost basis for tax calculations
        _updateCostBasis(from, to, amount, exchangeRate, txId, txType);
        
        // Update global metrics
        _updateMetrics(amount, valueInCurrency, currency);
        
        emit TransactionRecorded(txId, from, to, amount, valueInCurrency, txType);
        
        return txId;
    }

    /**
     * @notice Auto-track a transfer (called by token contract)
     * @param from Sender address
     * @param to Receiver address
     * @param amount Amount transferred
     */
    function autoTrackTransfer(
        address from,
        address to,
        uint256 amount
    ) external {
        if (!autoTrackingEnabled) return;
        if (msg.sender != address(ctgToken)) revert UnauthorizedAccess();

        // Without a valid, fresh oracle rate there is no reliable USD
        // valuation for this transfer. Previously this fell back to a
        // hardcoded $1/CTG, which silently fabricated accounting and PnL
        // data. Skip auto-tracking instead -- callers of this function
        // (CTGOneV3._update) already wrap the call in try/catch, so a plain
        // early return here simply means "not tracked", not "priced at $1".
        ExchangeRate memory usdRate = currentRates[Currency.USD];
        if (!usdRate.isValid || usdRate.rate == 0) return;
        if (block.timestamp - usdRate.timestamp > maxOracleAge) return;

        _recordTransaction(
            from,
            to,
            amount,
            Currency.USD,
            usdRate.rate,
            TransactionType.TRANSFER,
            "Auto-tracked transfer"
        );
    }

    // ============ Account Balance Management ============

    function _updateAccountBalance(
        address from,
        address to,
        uint256 amount,
        uint256 valueUSD,
        TransactionType txType
    ) private {
        // Update sender balance
        if (from != address(0)) {
            AccountBalance storage fromBalance = accountBalances[from];
            fromBalance.totalSent += amount;
            
            if (txType == TransactionType.FEE) {
                fromBalance.totalFeesPaid += amount;
            } else if (txType == TransactionType.BURN) {
                fromBalance.totalBurned += amount;
            } else if (txType == TransactionType.STAKING) {
                fromBalance.totalStaked += amount;
            }
            
            // Update average sell price for sales
            if (txType == TransactionType.SALE || txType == TransactionType.SWAP) {
                uint256 totalSoldValue = fromBalance.avgSellPrice * fromBalance.totalSent;
                fromBalance.avgSellPrice = (totalSoldValue + valueUSD) / (fromBalance.totalSent);
            }
        }
        
        // Update receiver balance
        if (to != address(0)) {
            AccountBalance storage toBalance = accountBalances[to];
            toBalance.totalReceived += amount;
            
            if (txType == TransactionType.REWARD) {
                toBalance.totalRewardsEarned += amount;
            } else if (txType == TransactionType.UNSTAKING) {
                toBalance.totalStaked = toBalance.totalStaked > amount ? 
                    toBalance.totalStaked - amount : 0;
            }
            
            // Update average buy price for purchases
            if (txType == TransactionType.PURCHASE || txType == TransactionType.SWAP) {
                uint256 totalBoughtValue = toBalance.avgBuyPrice * toBalance.totalReceived;
                toBalance.avgBuyPrice = (totalBoughtValue + valueUSD) / toBalance.totalReceived;
            }
        }
    }

    // ============ Cost Basis Tracking (FIFO) ============

    function _updateCostBasis(
        address from,
        address to,
        uint256 amount,
        uint256 exchangeRate,
        uint256 txId,
        TransactionType txType
    ) private {
        // Add to cost basis for purchases
        if (to != address(0) && (
            txType == TransactionType.PURCHASE ||
            txType == TransactionType.SWAP ||
            txType == TransactionType.REWARD
        )) {
            costBasis[to].push(CostBasisEntry({
                amount: amount,
                costPerToken: exchangeRate,
                timestamp: block.timestamp,
                transactionId: txId
            }));
        }
        
        // Remove from cost basis for sales (FIFO)
        if (from != address(0) && (
            txType == TransactionType.SALE ||
            txType == TransactionType.SWAP
        )) {
            _processFIFO(from, amount, exchangeRate);
        }
    }

    function _processFIFO(
        address account,
        uint256 amountToSell,
        uint256 salePrice
    ) private {
        CostBasisEntry[] storage entries = costBasis[account];
        uint256 remaining = amountToSell;
        uint256 totalCost = 0;
        uint256 i = 0;
        
        while (remaining > 0 && i < entries.length) {
            if (entries[i].amount > 0) {
                uint256 toSell = remaining > entries[i].amount ? 
                    entries[i].amount : remaining;
                
                totalCost += (toSell * entries[i].costPerToken) / 10**18;
                entries[i].amount -= toSell;
                remaining -= toSell;
            }
            i++;
        }
        
        // Calculate and record PnL
        uint256 saleValue = (amountToSell * salePrice) / 10**18;
        int256 pnl = int256(saleValue) - int256(totalCost);
        
        if (pnl > 0) {
            accountBalances[account].realizedPnL += uint256(pnl);
        }
    }

    // ============ Exchange Rate Management ============

    /**
     * @notice Update exchange rate for a currency
     * @param currency Currency to update
     * @param rate New exchange rate (8 decimals)
     */
    function updateExchangeRate(
        Currency currency,
        uint256 rate
    ) external onlyRole(ORACLE_ROLE) {
        _updateExchangeRate(currency, rate);
    }

    /**
     * @dev Shared implementation for updateExchangeRate/batchUpdateRates.
     * Not called via `this.` so batchUpdateRates does not need this
     * contract's own address to separately hold ORACLE_ROLE.
     */
    function _updateExchangeRate(Currency currency, uint256 rate) internal {
        if (rate == 0) revert InvalidExchangeRate();

        currentRates[currency] = ExchangeRate({
            rate: rate,
            timestamp: block.timestamp,
            oracle: msg.sender,
            isValid: true
        });
        
        // Record in price history (daily)
        uint256 today = block.timestamp / 1 days;
        PriceHistory storage history = priceHistory[currency][today];
        
        if (history.timestamp == 0) {
            // First price of the day
            history.timestamp = block.timestamp;
            history.openPrice = rate;
            history.highPrice = rate;
            history.lowPrice = rate;
            history.quoteCurrency = currency;
            priceHistoryDates.push(today);
        }
        
        // Update high/low
        if (rate > history.highPrice) history.highPrice = rate;
        if (rate < history.lowPrice || history.lowPrice == 0) history.lowPrice = rate;
        
        // Always update close price
        history.closePrice = rate;
        
        emit ExchangeRateUpdated(currency, rate, block.timestamp);
    }

    /**
     * @notice Batch update multiple exchange rates
     * @param currencies Array of currencies
     * @param rates Array of rates
     */
    function batchUpdateRates(
        Currency[] calldata currencies,
        uint256[] calldata rates
    ) external onlyRole(ORACLE_ROLE) {
        if (currencies.length != rates.length) revert InvalidAmount();

        for (uint256 i = 0; i < currencies.length; i++) {
            _updateExchangeRate(currencies[i], rates[i]);
        }
    }

    // ============ Metrics and Volume Tracking ============

    function _updateMetrics(
        uint256 amount,
        uint256 valueUSD,
        Currency currency
    ) private {
        uint256 currentTime = block.timestamp;
        uint256 dayAgo = currentTime - 1 days;
        uint256 weekAgo = currentTime - 7 days;
        uint256 monthAgo = currentTime - 30 days;
        
        // Update global metrics
        globalMetrics.volumeTotal += valueUSD;
        globalMetrics.transactionCountTotal++;
        
        // Update currency-specific metrics
        currencyMetrics[currency].volumeTotal += valueUSD;
        currencyMetrics[currency].transactionCountTotal++;
        
        // Note: 24h, 7d, 30d metrics would need periodic cleanup
        // This is simplified for demonstration
        globalMetrics.volume24h += valueUSD;
        globalMetrics.volume7d += valueUSD;
        globalMetrics.volume30d += valueUSD;
    }

    // ============ Tax Reporting ============

    /**
     * @notice Generate tax report for an account
     * @param account Account address
     * @param year Year for report
     */
    function generateTaxReport(
        address account,
        uint256 year
    ) external onlyRole(ACCOUNTANT_ROLE) returns (uint256, uint256, int256) {
        uint256[] memory txIds = userTransactions[account];
        uint256 totalIncome = 0;
        uint256 totalExpenses = 0;
        uint256 capitalGains = 0;
        uint256 capitalLosses = 0;
        uint256[] memory reportTxIds = new uint256[](txIds.length);
        uint256 reportTxCount = 0;
        
        uint256 startTime = year * 365 days;
        uint256 endTime = (year + 1) * 365 days;
        
        for (uint256 i = 0; i < txIds.length; i++) {
            Transaction memory tx = transactions[txIds[i]];
            
            // Check if transaction is in the report year
            if (tx.timestamp >= startTime && tx.timestamp < endTime) {
                if (tx.isTaxable) {
                    reportTxIds[reportTxCount++] = tx.id;
                    
                    // Calculate income/expenses
                    if (tx.to == account) {
                        if (tx.txType == TransactionType.REWARD || 
                            tx.txType == TransactionType.CASHBACK) {
                            totalIncome += tx.valueInCurrency;
                        }
                    } else if (tx.from == account) {
                        if (tx.txType == TransactionType.FEE) {
                            totalExpenses += tx.valueInCurrency;
                        }
                    }
                }
            }
        }
        
        // Calculate net PnL
        AccountBalance memory balance = accountBalances[account];
        int256 netPnL = int256(totalIncome) - int256(totalExpenses) + 
                        int256(balance.realizedPnL);
        
        // Store report
        taxReports[account][year] = TaxReport({
            account: account,
            year: year,
            totalIncome: totalIncome,
            totalExpenses: totalExpenses,
            capitalGains: capitalGains,
            capitalLosses: capitalLosses,
            netPnL: netPnL >= 0 ? uint256(netPnL) : 0,
            transactionIds: reportTxIds,
            finalized: false
        });
        
        emit TaxReportGenerated(account, year, netPnL);
        
        return (totalIncome, totalExpenses, netPnL);
    }

    /**
     * @notice Finalize a tax report (no further changes allowed)
     * @param account Account address
     * @param year Report year
     */
    function finalizeTaxReport(
        address account,
        uint256 year
    ) external onlyRole(AUDITOR_ROLE) {
        taxReports[account][year].finalized = true;
    }

    // ============ Reporting Functions ============

    /**
     * @notice Get transaction history for an account
     * @param account Account address
     * @param offset Start index
     * @param limit Number of transactions to return
     */
    function getTransactionHistory(
        address account,
        uint256 offset,
        uint256 limit
    ) external view returns (Transaction[] memory) {
        uint256[] memory txIds = userTransactions[account];
        uint256 end = offset + limit > txIds.length ? txIds.length : offset + limit;
        uint256 count = end - offset;
        
        Transaction[] memory history = new Transaction[](count);
        for (uint256 i = 0; i < count; i++) {
            history[i] = transactions[txIds[offset + i]];
        }
        
        return history;
    }

    /**
     * @notice Get account balance summary
     * @param account Account address
     */
    function getAccountSummary(address account) 
        external 
        view 
        returns (
            AccountBalance memory balance,
            uint256 currentValueUSD,
            int256 totalPnL
        ) 
    {
        balance = accountBalances[account];
        
        // Calculate current value
        uint256 currentCTGBalance = ctgToken.balanceOf(account);
        uint256 currentRate = currentRates[Currency.USD].rate;
        currentValueUSD = (currentCTGBalance * currentRate) / 10**18;
        
        // Calculate total PnL
        uint256 totalCost = balance.avgBuyPrice * balance.totalReceived / 10**18;
        totalPnL = int256(currentValueUSD) - int256(totalCost) + int256(balance.realizedPnL);
        
        return (balance, currentValueUSD, totalPnL);
    }

    /**
     * @notice Get volume metrics
     * @param currency Currency for metrics
     */
    function getVolumeMetrics(Currency currency) 
        external 
        view 
        returns (VolumeMetrics memory) 
    {
        if (currency == Currency.USD) {
            return globalMetrics;
        }
        return currencyMetrics[currency];
    }

    /**
     * @notice Get price history for a currency
     * @param currency Currency
     * @param startDate Start date (days since epoch)
     * @param endDate End date (days since epoch)
     */
    function getPriceHistory(
        Currency currency,
        uint256 startDate,
        uint256 endDate
    ) external view returns (PriceHistory[] memory) {
        uint256 count = 0;
        
        // Count entries in range
        for (uint256 i = 0; i < priceHistoryDates.length; i++) {
            if (priceHistoryDates[i] >= startDate && priceHistoryDates[i] <= endDate) {
                count++;
            }
        }
        
        // Build result array
        PriceHistory[] memory history = new PriceHistory[](count);
        uint256 index = 0;
        
        for (uint256 i = 0; i < priceHistoryDates.length; i++) {
            uint256 date = priceHistoryDates[i];
            if (date >= startDate && date <= endDate) {
                history[index++] = priceHistory[currency][date];
            }
        }
        
        return history;
    }

    /**
     * @notice Export transactions for external accounting
     * @param account Account address
     * @param format Export format (0=CSV, 1=JSON)
     */
    function exportTransactions(
        address account,
        uint256 format
    ) external view returns (string memory) {
        // Simplified for demonstration
        uint256[] memory txIds = userTransactions[account];
        
        if (format == 0) {
            // CSV format
            string memory csv = "ID,From,To,Amount,Currency,Value,Type,Date\n";
            for (uint256 i = 0; i < txIds.length && i < 100; i++) {
                Transaction memory tx = transactions[txIds[i]];
                // Concatenate CSV row (simplified)
                // In production, use a proper string library
            }
            return csv;
        }
        
        // JSON format would be similar
        return "";
    }

    // ============ Admin Functions ============

    function setAutoTracking(bool enabled) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        autoTrackingEnabled = enabled;
    }

    function setTaxableType(TransactionType txType, bool taxable) 
        external 
        onlyRole(ACCOUNTANT_ROLE) 
    {
        taxableTypes[txType] = taxable;
    }

    function setPriceOracle(address oracle) 
        external 
        onlyRole(DEFAULT_ADMIN_ROLE) 
    {
        if (oracle == address(0)) revert InvalidAddress();
        
        // Revoke old oracle role
        if (priceOracle != address(0)) {
            _revokeRole(ORACLE_ROLE, priceOracle);
        }
        
        priceOracle = oracle;
        _grantRole(ORACLE_ROLE, oracle);
    }

    function setTaxReportingThreshold(uint256 threshold) 
        external 
        onlyRole(ACCOUNTANT_ROLE) 
    {
        taxReportingThreshold = threshold;
    }

    function _authorizeUpgrade(address newImplementation) 
        internal 
        override 
        onlyRole(UPGRADER_ROLE) 
    {}
}