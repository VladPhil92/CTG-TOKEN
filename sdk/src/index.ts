import { ethers, Contract, Provider, Signer, TransactionResponse } from 'ethers';

export const CTG_POLYGON_MAINNET = Object.freeze({
  name: 'CTG One',
  symbol: 'CTG',
  chainId: 137,
  contractAddress: '0xe4200d6beD0DB8E720Cbb840c572182676515132',
  decimals: 18,
  pricingPolicy: 'market-derived-only',
  staticFiatPrice: null
} as const);

// ABI (can be generated from contract)
const CTG_ONE_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function batchTransfer(address[] calldata recipients, uint256[] calldata amounts) returns (bool)",
  "function batchTransferFrom(address[] calldata senders, address[] calldata recipients, uint256[] calldata amounts) returns (bool)",
  "function burn(uint256 amount)",
  "function burnFrom(address account, uint256 amount)",
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function paused() view returns (bool)",
  "function feesEnabled() view returns (bool)",
  "function transferFeePercentage() view returns (uint96)",
  "function calculateFee(uint256 amount) view returns (uint256)",
  "function getReleasableAmount(address beneficiary) view returns (uint256)",
  "function releaseVestedTokens()",
  "function snapshot() returns (uint256)",
  "function getCurrentSnapshotId() view returns (uint256)",
  "function balanceOfAt(address account, uint256 snapshotId) view returns (uint256)",
  "function totalSupplyAt(uint256 snapshotId) view returns (uint256)",
  "function blacklisted(address account) view returns (bool)",
  "function whitelisted(address account) view returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
  "event FeesCollected(address indexed from, address indexed to, uint256 fee)",
  "event TokensReleased(address indexed beneficiary, uint256 amount)",
  "event SnapshotCreated(uint256 indexed snapshotId)"
];

export interface CTGConfig {
  contractAddress: string;
  provider?: Provider | Signer;
  chainId?: number;
}

export interface TransferOptions {
  gasLimit?: bigint;
  gasPrice?: bigint;
  maxFeePerGas?: bigint;
  maxPriorityFeePerGas?: bigint;
}

export interface TokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  paused: boolean;
}

export interface FeeInfo {
  enabled: boolean;
  percentage: number;
  calculate: (amount: bigint) => Promise<bigint>;
}

export interface VestingInfo {
  totalAmount: bigint;
  releasedAmount: bigint;
  releasableAmount: bigint;
}

export class CTGOneSDK {
  private contract: Contract;
  private provider: Provider | Signer;
  public readonly address: string;

  constructor(config: CTGConfig) {
    if (!config.provider) {
      throw new Error('Provider or Signer is required');
    }

    this.address = config.contractAddress;
    this.provider = config.provider;
    this.contract = new Contract(config.contractAddress, CTG_ONE_ABI, config.provider);
  }

  // ============ Token Information ============

  /**
   * Get token information
   */
  async getTokenInfo(): Promise<TokenInfo> {
    const [name, symbol, decimals, totalSupply, paused] = await Promise.all([
      this.contract.name(),
      this.contract.symbol(),
      this.contract.decimals(),
      this.contract.totalSupply(),
      this.contract.paused()
    ]);

    return {
      name,
      symbol,
      decimals: Number(decimals),
      totalSupply,
      paused
    };
  }

  /**
   * Get balance of an account
   */
  async balanceOf(address: string): Promise<bigint> {
    return await this.contract.balanceOf(address);
  }

  /**
   * Get formatted balance of an account
   */
  async getFormattedBalance(address: string): Promise<string> {
    const balance = await this.balanceOf(address);
    const decimals = await this.contract.decimals();
    return ethers.formatUnits(balance, decimals);
  }

  /**
   * Get allowance
   */
  async allowance(owner: string, spender: string): Promise<bigint> {
    return await this.contract.allowance(owner, spender);
  }

  // ============ Transfer Operations ============

  /**
   * Transfer tokens
   */
  async transfer(
    to: string,
    amount: bigint,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    return await this.contract.transfer(to, amount, options || {});
  }

  /**
   * Transfer tokens (with formatted amount)
   */
  async transferFormatted(
    to: string,
    amount: string,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    const decimals = await this.contract.decimals();
    const parsedAmount = ethers.parseUnits(amount, decimals);
    return await this.transfer(to, parsedAmount, options);
  }

  /**
   * Approve spender
   */
  async approve(
    spender: string,
    amount: bigint,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    return await this.contract.approve(spender, amount, options || {});
  }

  /**
   * Transfer from
   */
  async transferFrom(
    from: string,
    to: string,
    amount: bigint,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    return await this.contract.transferFrom(from, to, amount, options || {});
  }

  // ============ Batch Operations ============

  /**
   * Batch transfer to multiple recipients
   */
  async batchTransfer(
    recipients: string[],
    amounts: bigint[],
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    if (recipients.length !== amounts.length) {
      throw new Error('Recipients and amounts length mismatch');
    }
    return await this.contract.batchTransfer(recipients, amounts, options || {});
  }

  /**
   * Batch transfer with formatted amounts
   */
  async batchTransferFormatted(
    recipients: string[],
    amounts: string[],
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    const decimals = await this.contract.decimals();
    const parsedAmounts = amounts.map(amt => ethers.parseUnits(amt, decimals));
    return await this.batchTransfer(recipients, parsedAmounts, options);
  }

  // ============ Burn Operations ============

  /**
   * Burn tokens
   */
  async burn(
    amount: bigint,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    return await this.contract.burn(amount, options || {});
  }

  /**
   * Burn tokens (formatted)
   */
  async burnFormatted(
    amount: string,
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    const decimals = await this.contract.decimals();
    const parsedAmount = ethers.parseUnits(amount, decimals);
    return await this.burn(parsedAmount, options);
  }

  // ============ Fee Mechanism ============

  /**
   * Get fee information
   */
  async getFeeInfo(): Promise<FeeInfo> {
    const [enabled, percentage] = await Promise.all([
      this.contract.feesEnabled(),
      this.contract.transferFeePercentage()
    ]);

    return {
      enabled,
      percentage: Number(percentage) / 100, // Convert basis points to percentage
      calculate: async (amount: bigint) => {
        return await this.contract.calculateFee(amount);
      }
    };
  }

  /**
   * Calculate fee for amount
   */
  async calculateFee(amount: bigint): Promise<bigint> {
    return await this.contract.calculateFee(amount);
  }

  // ============ Vesting ============

  /**
   * Get vesting information for account
   */
  async getVestingInfo(beneficiary: string): Promise<VestingInfo> {
    const schedule = await this.contract.vestingSchedules(beneficiary);
    const releasable = await this.contract.getReleasableAmount(beneficiary);

    return {
      totalAmount: schedule.totalAmount,
      releasedAmount: schedule.releasedAmount,
      releasableAmount: releasable
    };
  }

  /**
   * Release vested tokens
   */
  async releaseVestedTokens(
    options?: TransferOptions
  ): Promise<TransactionResponse> {
    return await this.contract.releaseVestedTokens(options || {});
  }

  // ============ Snapshots ============

  /**
   * Get current snapshot ID
   */
  async getCurrentSnapshotId(): Promise<bigint> {
    return await this.contract.getCurrentSnapshotId();
  }

  /**
   * Get balance at snapshot
   */
  async balanceOfAt(address: string, snapshotId: bigint): Promise<bigint> {
    return await this.contract.balanceOfAt(address, snapshotId);
  }

  /**
   * Get total supply at snapshot
   */
  async totalSupplyAt(snapshotId: bigint): Promise<bigint> {
    return await this.contract.totalSupplyAt(snapshotId);
  }

  // ============ Restrictions ============

  /**
   * Check if account is blacklisted
   */
  async isBlacklisted(address: string): Promise<boolean> {
    return await this.contract.blacklisted(address);
  }

  /**
   * Check if account is whitelisted
   */
  async isWhitelisted(address: string): Promise<boolean> {
    return await this.contract.whitelisted(address);
  }

  // ============ Events ============

  /**
   * Listen to transfer events
   */
  onTransfer(callback: (from: string, to: string, amount: bigint) => void) {
    this.contract.on('Transfer', callback);
    return () => this.contract.off('Transfer', callback);
  }

  /**
   * Listen to approval events
   */
  onApproval(callback: (owner: string, spender: string, amount: bigint) => void) {
    this.contract.on('Approval', callback);
    return () => this.contract.off('Approval', callback);
  }

  /**
   * Listen to fee collection events
   */
  onFeesCollected(callback: (from: string, to: string, fee: bigint) => void) {
    this.contract.on('FeesCollected', callback);
    return () => this.contract.off('FeesCollected', callback);
  }

  /**
   * Listen to vesting release events
   */
  onTokensReleased(callback: (beneficiary: string, amount: bigint) => void) {
    this.contract.on('TokensReleased', callback);
    return () => this.contract.off('TokensReleased', callback);
  }

  /**
   * Listen to snapshot creation events
   */
  onSnapshot(callback: (snapshotId: bigint) => void) {
    this.contract.on('SnapshotCreated', callback);
    return () => this.contract.off('SnapshotCreated', callback);
  }

  // ============ Utilities ============

  /**
   * Format amount from wei
   */
  async formatAmount(amount: bigint): Promise<string> {
    const decimals = await this.contract.decimals();
    return ethers.formatUnits(amount, decimals);
  }

  /**
   * Parse amount to wei
   */
  async parseAmount(amount: string): Promise<bigint> {
    const decimals = await this.contract.decimals();
    return ethers.parseUnits(amount, decimals);
  }

  /**
   * Get contract instance (for advanced usage)
   */
  getContract(): Contract {
    return this.contract;
  }
}

// Export default instance creator
export function createCTGOneSDK(config: CTGConfig): CTGOneSDK {
  return new CTGOneSDK(config);
}

export default CTGOneSDK;
