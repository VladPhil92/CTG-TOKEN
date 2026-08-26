// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CTGOne
 * @author CTG Ecosystem
 * @notice ERC-20 utility token for the CTG business ecosystem
 * @dev Implements fixed supply, burnable, pausable with multi-sig governance support
 * 
 * Key Features:
 * - ERC-20 standard token on Polygon PoS
 * - Fixed supply: 15,980,000,000 CTG (no minting capability)
 * - Burnable: Deflationary mechanism through token burning
 * - Pausable: Emergency pause for security incidents
 * - Multi-sig ready: Designed for 2/3 multi-signature wallet control
 * - Emergency recovery: Can rescue accidentally sent ERC-20 tokens
 * - Permit (EIP-2612): Gasless approvals via signatures
 * - Batch operations: Gas-efficient multi-recipient transfers
 * - ReentrancyGuard: Protection against reentrancy attacks
 * 
 * Based on CTG One Whitepaper v2.0 and Governance Document v1.0
 */
contract CTGOne is ERC20, ERC20Burnable, ERC20Pausable, ERC20Permit, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Total supply: 15,980,000,000 tokens with 18 decimals
    uint256 public constant INITIAL_SUPPLY = 15_980_000_000 * 10**18;
    
    /// @notice Maximum number of recipients in a batch transfer to prevent gas limit issues
    uint256 public constant MAX_BATCH_SIZE = 200;

    // Custom errors for gas optimization
    error InvalidAddress();
    error CannotWithdrawCTGTokens();
    error InvalidBatchLength();
    error BatchSizeTooLarge();
    error ArrayLengthMismatch();

    /// @notice Emitted when the token is paused
    /// @param by Address that triggered the pause
    /// @param timestamp Block timestamp when paused
    event TokensPaused(address indexed by, uint256 timestamp);

    /// @notice Emitted when the token is unpaused
    /// @param by Address that triggered the unpause
    /// @param timestamp Block timestamp when unpaused
    event TokensUnpaused(address indexed by, uint256 timestamp);

    /// @notice Emitted when emergency token withdrawal occurs
    /// @param token Address of the token being withdrawn
    /// @param to Destination address
    /// @param amount Amount withdrawn
    event EmergencyWithdrawal(address indexed token, address indexed to, uint256 amount);
    
    /// @notice Emitted when a batch transfer is executed
    /// @param from Address sending the tokens
    /// @param totalAmount Total amount transferred
    /// @param recipientCount Number of recipients
    event BatchTransfer(address indexed from, uint256 totalAmount, uint256 recipientCount);

    /**
     * @notice Creates the CTG One token and mints initial supply
     * @dev Can deploy with msg.sender or specify an initialOwner for direct multi-sig deployment
     * @param initialOwner Address that will own the contract and receive all tokens
     *                     Use address(0) to set msg.sender as owner (simpler deployment)
     *                     Or provide multi-sig address for production deployment
     * 
     * Recommended multi-sig composition (2/3):
     * 1. CEO - Legal Representative
     * 2. CTO / Lead Blockchain Developer
     * 3. Institutional Hardware Wallet (physical vault)
     */
    constructor(address initialOwner) 
        ERC20("CTG One", "CTG")
        ERC20Permit("CTG One")
        Ownable(initialOwner == address(0) ? msg.sender : initialOwner) 
    {
        address owner = initialOwner == address(0) ? msg.sender : initialOwner;
        _mint(owner, INITIAL_SUPPLY);
    }

    /**
     * @notice Pauses all token transfers
     * @dev Only callable by owner (multi-sig). Use only in emergency situations.
     *      Emits both Paused (from Pausable) and TokensPaused events
     */
    function pause() external onlyOwner {
        _pause();
        emit TokensPaused(msg.sender, block.timestamp);
    }

    /**
     * @notice Unpauses all token transfers
     * @dev Only callable by owner (multi-sig).
     *      Emits both Unpaused (from Pausable) and TokensUnpaused events
     */
    function unpause() external onlyOwner {
        _unpause();
        emit TokensUnpaused(msg.sender, block.timestamp);
    }

    /**
     * @notice Emergency function to recover accidentally sent ERC-20 tokens
     * @dev Cannot withdraw CTG tokens (use burn instead). Only owner can call.
     * @param tokenAddress Address of the ERC-20 token to withdraw
     * @param to Destination address for the recovered tokens
     * @param amount Amount of tokens to withdraw
     */
    function emergencyWithdrawToken(
        address tokenAddress,
        address to,
        uint256 amount
    ) external onlyOwner nonReentrant {
        if (tokenAddress == address(this)) revert CannotWithdrawCTGTokens();
        if (to == address(0) || tokenAddress == address(0)) revert InvalidAddress();

        IERC20(tokenAddress).safeTransfer(to, amount);
        emit EmergencyWithdrawal(tokenAddress, to, amount);
    }
    
    /**
     * @notice Batch transfer tokens to multiple recipients
     * @dev More gas efficient than multiple individual transfers
     * @param recipients Array of recipient addresses
     * @param amounts Array of amounts corresponding to each recipient
     */
    function batchTransfer(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external whenNotPaused returns (bool) {
        uint256 length = recipients.length;
        if (length == 0) revert InvalidBatchLength();
        if (length != amounts.length) revert ArrayLengthMismatch();
        if (length > MAX_BATCH_SIZE) revert BatchSizeTooLarge();
        
        uint256 totalAmount = 0;
        for (uint256 i = 0; i < length;) {
            if (recipients[i] == address(0)) revert InvalidAddress();
            totalAmount += amounts[i];
            _transfer(msg.sender, recipients[i], amounts[i]);
            unchecked { ++i; }
        }
        
        emit BatchTransfer(msg.sender, totalAmount, length);
        return true;
    }
    
    /**
     * @notice Batch transfer equal amounts to multiple recipients
     * @dev Gas optimized version when all recipients get the same amount
     * @param recipients Array of recipient addresses
     * @param amount Amount to send to each recipient
     */
    function batchTransferEqual(
        address[] calldata recipients,
        uint256 amount
    ) external whenNotPaused returns (bool) {
        uint256 length = recipients.length;
        if (length == 0) revert InvalidBatchLength();
        if (length > MAX_BATCH_SIZE) revert BatchSizeTooLarge();
        
        uint256 totalAmount = amount * length;
        for (uint256 i = 0; i < length;) {
            if (recipients[i] == address(0)) revert InvalidAddress();
            _transfer(msg.sender, recipients[i], amount);
            unchecked { ++i; }
        }
        
        emit BatchTransfer(msg.sender, totalAmount, length);
        return true;
    }

    /**
     * @notice Returns complete token information in a single call
     * @dev Useful for frontend integration and monitoring tools
     * @return tokenName The name of the token
     * @return tokenSymbol The symbol of the token
     * @return totalSupply The initial/maximum supply
     * @return tokenDecimals Number of decimals
     */
    function getTokenInfo()
        external
        pure
        returns (
            string memory tokenName,
            string memory tokenSymbol,
            uint256 totalSupply,
            uint8 tokenDecimals
        )
    {
        return ("CTG One", "CTG", INITIAL_SUPPLY, 18);
    }

    /**
     * @dev Internal function to update token balances
     * @dev Required override due to multiple inheritance (ERC20 + ERC20Pausable)
     * @param from Source address (address(0) for minting)
     * @param to Destination address (address(0) for burning)
     * @param value Amount of tokens
     */
    function _update(
        address from,
        address to,
        uint256 value
    ) internal override(ERC20, ERC20Pausable) {
        super._update(from, to, value);
    }
    
    /**
     * @notice Get the current circulating supply (total supply minus burned tokens)
     * @dev Calculated as INITIAL_SUPPLY minus tokens sent to address(0)
     * @return Current circulating supply
     */
    function circulatingSupply() external view returns (uint256) {
        return totalSupply();
    }
    
    /**
     * @notice Get the total amount of tokens burned
     * @dev Calculated as INITIAL_SUPPLY minus current total supply
     * @return Total burned tokens
     */
    function totalBurned() external view returns (uint256) {
        return INITIAL_SUPPLY - totalSupply();
    }
}
