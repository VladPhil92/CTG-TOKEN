# CTG One SDK

Official TypeScript/JavaScript SDK for interacting with CTG One Token V3.

## Installation

```bash
npm install @ctg/ctg-one-sdk ethers
```

## Quick Start

The SDK exports the canonical Polygon production identity so consumers do not need to duplicate token metadata:

```typescript
import { CTGOneSDK, CTG_POLYGON_MAINNET } from '@ctg/ctg-one-sdk';
import { ethers } from 'ethers';

const provider = new ethers.BrowserProvider(window.ethereum);

const sdk = new CTGOneSDK({
  contractAddress: CTG_POLYGON_MAINNET.contractAddress,
  provider,
  chainId: CTG_POLYGON_MAINNET.chainId
});

const info = await sdk.getTokenInfo();
console.log(info);

const balance = await sdk.getFormattedBalance('0x...');
console.log(`Balance: ${balance} CTG`);
```

The production identity is Polygon PoS chain `137`, contract
`0xe4200d6beD0DB8E720Cbb840c572182676515132`.

### Fiat-price rule

The SDK intentionally exports **no static CTG/USD price**. `CTG_POLYGON_MAINNET.staticFiatPrice` is `null`.

Applications should consume an independently indexed market price when a verified provider mapping exists, otherwise a clearly labeled fresh canonical DEX observation, otherwise display the CTG balance with **price unavailable**.

For write operations, obtain a signer only after confirming the intended network and transaction:

```typescript
const signer = await provider.getSigner();
const sdkWithSigner = new CTGOneSDK({
  contractAddress: CTG_POLYGON_MAINNET.contractAddress,
  provider: signer,
  chainId: CTG_POLYGON_MAINNET.chainId
});

// Example only: this sends a real Polygon transaction when executed.
// const tx = await sdkWithSigner.transferFormatted('0x...recipient', '100');
// await tx.wait();
```

## Features

### Basic Operations

```typescript
// Get balance
const balance = await sdk.balanceOf('0x...');
const formattedBalance = await sdk.getFormattedBalance('0x...');

// Transfer
await sdk.transfer('0x...', ethers.parseEther('100'));
await sdk.transferFormatted('0x...', '100'); // Easier!

// Approve
await sdk.approve('0x...spender', ethers.parseEther('1000'));

// Check allowance
const allowance = await sdk.allowance('0x...owner', '0x...spender');
```

### Batch Operations

```typescript
// Batch transfer to multiple recipients
await sdk.batchTransfer(
  ['0x...addr1', '0x...addr2', '0x...addr3'],
  [ethers.parseEther('10'), ethers.parseEther('20'), ethers.parseEther('30')]
);

// Or with formatted amounts
await sdk.batchTransferFormatted(
  ['0x...addr1', '0x...addr2'],
  ['10', '20']
);
```

### Burn Tokens

```typescript
// Burn tokens
await sdk.burn(ethers.parseEther('100'));

// Or formatted
await sdk.burnFormatted('100');
```

### Fee Information

```typescript
// Get fee configuration
const feeInfo = await sdk.getFeeInfo();
console.log(`Fees enabled: ${feeInfo.enabled}`);
console.log(`Fee percentage: ${feeInfo.percentage}%`);

// Calculate fee for specific amount
const fee = await sdk.calculateFee(ethers.parseEther('1000'));
console.log(`Fee: ${ethers.formatEther(fee)} CTG`);

// Or use the helper
const feeAmount = await feeInfo.calculate(ethers.parseEther('1000'));
```

### Vesting

```typescript
// Get vesting information
const vestingInfo = await sdk.getVestingInfo('0x...beneficiary');
console.log(`Total: ${vestingInfo.totalAmount}`);
console.log(`Released: ${vestingInfo.releasedAmount}`);
console.log(`Releasable: ${vestingInfo.releasableAmount}`);

// Release vested tokens
if (vestingInfo.releasableAmount > 0) {
  await sdk.releaseVestedTokens();
}
```

### Snapshots

```typescript
// Get current snapshot ID
const snapshotId = await sdk.getCurrentSnapshotId();

// Get balance at specific snapshot
const balanceAtSnapshot = await sdk.balanceOfAt('0x...', snapshotId);

// Get total supply at snapshot
const supplyAtSnapshot = await sdk.totalSupplyAt(snapshotId);
```

### Account Restrictions

```typescript
// Check if account is blacklisted
const isBlacklisted = await sdk.isBlacklisted('0x...');

// Check if account is whitelisted
const isWhitelisted = await sdk.isWhitelisted('0x...');
```

### Event Listeners

```typescript
// Listen to transfers
const unsubscribe = sdk.onTransfer((from, to, amount) => {
  console.log(`Transfer: ${from} -> ${to}: ${amount}`);
});

// Listen to fees
sdk.onFeesCollected((from, to, fee) => {
  console.log(`Fee collected: ${fee}`);
});

// Listen to vesting releases
sdk.onTokensReleased((beneficiary, amount) => {
  console.log(`${beneficiary} released ${amount} tokens`);
});

// Listen to snapshots
sdk.onSnapshot((snapshotId) => {
  console.log(`New snapshot created: ${snapshotId}`);
});

// Unsubscribe when done
unsubscribe();
```

### Utilities

```typescript
// Format amount
const formatted = await sdk.formatAmount(ethers.parseEther('1000'));
// "1000.0"

// Parse amount
const parsed = await sdk.parseAmount('1000');
// 1000000000000000000000n

// Get contract for advanced usage
const contract = sdk.getContract();
```

## React Hook Example

```typescript
import { useState, useEffect } from 'react';
import { CTGOneSDK } from '@ctg/ctg-one-sdk';

function useCTGBalance(sdk: CTGOneSDK, address: string) {
  const [balance, setBalance] = useState('0');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadBalance = async () => {
      try {
        const bal = await sdk.getFormattedBalance(address);
        setBalance(bal);
      } finally {
        setLoading(false);
      }
    };

    loadBalance();

    // Listen to transfers
    const unsubscribe = sdk.onTransfer((from, to) => {
      if (from === address || to === address) {
        loadBalance();
      }
    });

    return () => unsubscribe();
  }, [sdk, address]);

  return { balance, loading };
}

// Usage
function MyComponent() {
  const { balance, loading } = useCTGBalance(sdk, myAddress);
  
  return (
    <div>
      {loading ? 'Loading...' : `Balance: ${balance} CTG`}
    </div>
  );
}
```

## API Reference

### Constructor

```typescript
new CTGOneSDK(config: CTGConfig)
```

**CTGConfig:**
- `contractAddress: string` - Token contract address
- `provider: Provider | Signer` - Ethers provider or signer
- `chainId?: number` - Chain ID (optional)

### Methods

#### Token Information
- `getTokenInfo(): Promise<TokenInfo>`
- `balanceOf(address: string): Promise<bigint>`
- `getFormattedBalance(address: string): Promise<string>`
- `allowance(owner: string, spender: string): Promise<bigint>`

#### Transfer Operations
- `transfer(to: string, amount: bigint, options?: TransferOptions): Promise<TransactionResponse>`
- `transferFormatted(to: string, amount: string, options?: TransferOptions): Promise<TransactionResponse>`
- `approve(spender: string, amount: bigint, options?: TransferOptions): Promise<TransactionResponse>`
- `transferFrom(from: string, to: string, amount: bigint, options?: TransferOptions): Promise<TransactionResponse>`

#### Batch Operations
- `batchTransfer(recipients: string[], amounts: bigint[], options?: TransferOptions): Promise<TransactionResponse>`
- `batchTransferFormatted(recipients: string[], amounts: string[], options?: TransferOptions): Promise<TransactionResponse>`

#### Burn Operations
- `burn(amount: bigint, options?: TransferOptions): Promise<TransactionResponse>`
- `burnFormatted(amount: string, options?: TransferOptions): Promise<TransactionResponse>`

#### Fee Mechanism
- `getFeeInfo(): Promise<FeeInfo>`
- `calculateFee(amount: bigint): Promise<bigint>`

#### Vesting
- `getVestingInfo(beneficiary: string): Promise<VestingInfo>`
- `releaseVestedTokens(options?: TransferOptions): Promise<TransactionResponse>`

#### Snapshots
- `getCurrentSnapshotId(): Promise<bigint>`
- `balanceOfAt(address: string, snapshotId: bigint): Promise<bigint>`
- `totalSupplyAt(snapshotId: bigint): Promise<bigint>`

#### Restrictions
- `isBlacklisted(address: string): Promise<boolean>`
- `isWhitelisted(address: string): Promise<boolean>`

#### Events
- `onTransfer(callback): () => void`
- `onApproval(callback): () => void`
- `onFeesCollected(callback): () => void`
- `onTokensReleased(callback): () => void`
- `onSnapshot(callback): () => void`

#### Utilities
- `formatAmount(amount: bigint): Promise<string>`
- `parseAmount(amount: string): Promise<bigint>`
- `getContract(): Contract`

## License

MIT
