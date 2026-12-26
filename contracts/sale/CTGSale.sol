// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

/**
 * @title CTGSale
 * @notice Primary sale of existing CTG for USDC at an offer price, for verified buyers.
 * @dev Not upgradeable. Holds only the CTG inventory: every payment is forwarded to the
 * liquidity and treasury wallets in the same transaction. The offer price is not a market
 * price and guarantees no resale value.
 */
contract CTGSale is AccessControl, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");
    uint256 public constant BPS = 10_000;
    uint256 private constant CTG_UNIT = 1e18;

    struct Terms {
        uint256 price; // USDC base units per 1 CTG
        uint256 minPurchase; // USDC base units per transaction
        uint256 walletCap; // USDC base units per buyer, cumulative
        uint256 saleCap; // USDC base units, cumulative
        uint64 startTime;
        uint64 endTime;
    }

    IERC20 public immutable ctg;
    IERC20 public immutable usdc;

    Terms public terms;
    address public treasury;
    address public liquidityWallet;
    uint256 public liquidityBps;
    uint256 public totalRaised;
    mapping(address => uint256) public contributed;
    mapping(address => bool) public allowed;

    error InvalidConfiguration();
    error SaleClosed();
    error BuyerNotVerified();
    error BelowMinimum();
    error WalletCapExceeded();
    error SaleCapExceeded();
    error CostAboveMaximum();
    error IncompleteDelivery();

    event Purchased(address indexed buyer, uint256 ctgAmount, uint256 cost, uint256 toLiquidity);
    event TermsUpdated(Terms terms);
    event RecipientsUpdated(address treasury, address liquidityWallet, uint256 liquidityBps);
    event BuyerUpdated(address indexed buyer, bool allowed);

    constructor(
        IERC20 _ctg,
        IERC20 _usdc,
        address admin,
        address _treasury,
        address _liquidityWallet,
        uint256 _liquidityBps,
        Terms memory _terms
    ) {
        if (address(_ctg) == address(0) || address(_usdc) == address(0) || admin == address(0)) {
            revert InvalidConfiguration();
        }
        ctg = _ctg;
        usdc = _usdc;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _setRecipients(_treasury, _liquidityWallet, _liquidityBps);
        _setTerms(_terms);
        // Nothing can be bought until the admin opens the sale deliberately.
        _pause();
    }

    function quote(uint256 ctgAmount) public view returns (uint256) {
        return Math.mulDiv(ctgAmount, terms.price, CTG_UNIT, Math.Rounding.Ceil);
    }

    /// @param maxCost protects the buyer against a price change before inclusion.
    function buy(uint256 ctgAmount, uint256 maxCost) external whenNotPaused nonReentrant {
        Terms memory t = terms;
        if (block.timestamp < t.startTime || block.timestamp >= t.endTime) revert SaleClosed();
        if (!allowed[msg.sender]) revert BuyerNotVerified();

        uint256 cost = quote(ctgAmount);
        if (cost == 0 || cost < t.minPurchase) revert BelowMinimum();
        if (cost > maxCost) revert CostAboveMaximum();
        if (contributed[msg.sender] + cost > t.walletCap) revert WalletCapExceeded();
        if (totalRaised + cost > t.saleCap) revert SaleCapExceeded();

        contributed[msg.sender] += cost;
        totalRaised += cost;

        uint256 toLiquidity = (cost * liquidityBps) / BPS;
        if (toLiquidity > 0) usdc.safeTransferFrom(msg.sender, liquidityWallet, toLiquidity);
        if (cost > toLiquidity) usdc.safeTransferFrom(msg.sender, treasury, cost - toLiquidity);

        // CTG can charge a transfer fee. A buyer must receive exactly what was paid for.
        uint256 balanceBefore = ctg.balanceOf(msg.sender);
        ctg.safeTransfer(msg.sender, ctgAmount);
        if (ctg.balanceOf(msg.sender) - balanceBefore != ctgAmount) revert IncompleteDelivery();

        emit Purchased(msg.sender, ctgAmount, cost, toLiquidity);
    }

    function setBuyers(address[] calldata buyers, bool isAllowed) external onlyRole(OPERATOR_ROLE) {
        for (uint256 i = 0; i < buyers.length; ++i) {
            allowed[buyers[i]] = isAllowed;
            emit BuyerUpdated(buyers[i], isAllowed);
        }
    }

    function setTerms(Terms calldata newTerms) external onlyRole(DEFAULT_ADMIN_ROLE) whenPaused {
        _setTerms(newTerms);
    }

    function setRecipients(address newTreasury, address newLiquidityWallet, uint256 newLiquidityBps)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
        whenPaused
    {
        _setRecipients(newTreasury, newLiquidityWallet, newLiquidityBps);
    }

    /// @notice Either role can stop the sale at once; only the admin can reopen it.
    function pause() external {
        if (!hasRole(OPERATOR_ROLE, msg.sender)) _checkRole(DEFAULT_ADMIN_ROLE);
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    /// @notice Recover unsold CTG, or tokens sent here by mistake.
    function recover(IERC20 token, address to, uint256 amount) external onlyRole(DEFAULT_ADMIN_ROLE) whenPaused {
        token.safeTransfer(to, amount);
    }

    function _setTerms(Terms memory t) private {
        if (t.price == 0 || t.walletCap < t.minPurchase || t.saleCap < t.walletCap || t.endTime <= t.startTime) {
            revert InvalidConfiguration();
        }
        terms = t;
        emit TermsUpdated(t);
    }

    function _setRecipients(address _treasury, address _liquidityWallet, uint256 _liquidityBps) private {
        if (_treasury == address(0) || _liquidityWallet == address(0) || _liquidityBps > BPS) {
            revert InvalidConfiguration();
        }
        treasury = _treasury;
        liquidityWallet = _liquidityWallet;
        liquidityBps = _liquidityBps;
        emit RecipientsUpdated(_treasury, _liquidityWallet, _liquidityBps);
    }
}
