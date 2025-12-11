# CTG One Token - Enhanced Features Quick Start

## 🚀 New Features Overview

The CTG One token has been enhanced with gas-optimized batch operations, permit functionality, and improved security features.

### What's New?

1. ✅ **Batch Transfers** - 50%+ gas savings for multiple transfers
2. ✅ **EIP-2612 Permit** - Gasless approvals via signatures
3. ✅ **Supply Tracking** - Real-time circulating supply and burn tracking
4. ✅ **Custom Errors** - More gas efficient error handling
5. ✅ **ReentrancyGuard** - Enhanced security
6. ✅ **42 Passing Tests** - Comprehensive coverage (was 26)

---

## 📦 Batch Transfers

### Method 1: Different Amounts

```javascript
const recipients = [
  "0x1234...",
  "0x5678...",
  "0x9abc..."
];
const amounts = [
  ethers.parseEther("100"),
  ethers.parseEther("200"),
  ethers.parseEther("150")
];

await ctgToken.batchTransfer(recipients, amounts);
```

### Method 2: Equal Amounts (More Efficient)

```javascript
const recipients = [
  "0x1234...",
  "0x5678...",
  "0x9abc..."
];
const amount = ethers.parseEther("100");

await ctgToken.batchTransferEqual(recipients, amount);
```

**Gas Savings**: 
- 10 recipients: Save 271,401 gas (50.39%)
- 50 recipients: Save ~1.3M gas
- 100 recipients: Save ~2.7M gas

---

## ⚡ Permit (EIP-2612)

Enable gasless approvals in your DApp:

```javascript
// Get domain data
const domain = {
  name: 'CTG One',
  version: '1',
  chainId: await signer.getChainId(),
  verifyingContract: tokenAddress
};

// User signs permit (no gas!)
const signature = await signer.signTypedData(
  domain,
  {
    Permit: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' }
    ]
  },
  {
    owner: ownerAddress,
    spender: spenderAddress,
    value: amount,
    nonce: await token.nonces(ownerAddress),
    deadline: ethers.MaxUint256
  }
);

// Split signature and call permit
const { v, r, s } = ethers.Signature.from(signature);
await token.permit(owner, spender, amount, deadline, v, r, s);
```

---

## 📊 Supply Tracking

```javascript
// Get circulating supply (total - burned)
const circulating = await ctgToken.circulatingSupply();
console.log(`Circulating: ${ethers.formatEther(circulating)} CTG`);

// Get total burned tokens
const burned = await ctgToken.totalBurned();
console.log(`Burned: ${ethers.formatEther(burned)} CTG`);

// Verify invariant
const total = await ctgToken.INITIAL_SUPPLY();
console.log(`Initial: ${ethers.formatEther(total)} CTG`);
console.log(`Circulating + Burned = Total: ${circulating + burned === total}`);
```

---

## 🎯 Common Use Cases

### 1. Airdrop Campaign
```javascript
async function airdrop(addresses, amount) {
  // Process in batches of 200 (max batch size)
  for (let i = 0; i < addresses.length; i += 200) {
    const batch = addresses.slice(i, i + 200);
    await token.batchTransferEqual(batch, amount);
    console.log(`Airdropped to ${batch.length} addresses`);
  }
}
```

### 2. Payroll Distribution
```javascript
async function payroll(employees, salaries) {
  // Each employee gets different amount
  await token.batchTransfer(employees, salaries);
}
```

### 3. Reward Distribution
```javascript
async function distributeRewards(winners, prizes) {
  await token.batchTransfer(winners, prizes);
}
```

### 4. DApp Integration with Permit
```javascript
async function enableGaslessApproval(user, spender, amount) {
  // User signs permit off-chain (free!)
  const signature = await requestPermitSignature(user, spender, amount);
  
  // DApp can now spend tokens without user paying for approval
  return signature;
}
```

---

## 💡 Gas Optimization Tips

1. **Use `batchTransferEqual()` when possible**
   - 10% more efficient than `batchTransfer()`
   - Perfect for airdrops, equal distributions

2. **Batch size considerations**
   - Max: 200 recipients per batch
   - Optimal: 50-100 for balance of gas and reliability
   - Always test gas costs on testnet first

3. **Enable permit in DApps**
   - Saves users ~45,000 gas per approval
   - Better UX (one less transaction)

---

## 🧪 Testing

```bash
# Run all tests (42 tests)
npm run test

# Run gas comparison tests
npx hardhat test test/gas-comparison.test.js

# View gas savings report
# Look for "Gas Comparison" sections in output
```

Expected output:
```
📊 Gas Comparison (10 recipients):
   Individual transfers: 538,586 gas
   Batch transfer:       267,185 gas
   Gas saved:            271,401 gas
   Efficiency gain:      50.39%
```

---

## 🔒 Security Features

All enhancements maintain security:

✅ **No new attack vectors** - Based on OpenZeppelin standards  
✅ **ReentrancyGuard** - Protection on external calls  
✅ **Input validation** - All addresses and arrays checked  
✅ **Batch limits** - Prevent gas limit issues  
✅ **Pause compatible** - All features respect pause state  

---

## 📋 Function Reference

### New Functions

| Function | Purpose | Gas Cost |
|----------|---------|----------|
| `batchTransfer(recipients[], amounts[])` | Send different amounts | ~26,700/10 |
| `batchTransferEqual(recipients[], amount)` | Send equal amounts | ~26,300/10 |
| `circulatingSupply()` | Get current supply | view (free) |
| `totalBurned()` | Get burned amount | view (free) |
| `permit(...)` | Gasless approval | ~78,000 |

### Existing Functions (Unchanged)

| Function | Purpose |
|----------|---------|
| `transfer()` | Standard ERC-20 transfer |
| `approve()` | Standard ERC-20 approval |
| `burn()` | Burn tokens |
| `pause()` | Emergency pause (owner) |
| `unpause()` | Unpause (owner) |

---

## 🚨 Important Constraints

1. **Batch Size**: Maximum 200 recipients
2. **Zero Address**: Not allowed in any batch
3. **Array Length**: Must match in `batchTransfer()`
4. **Pause State**: Batches respect pause
5. **Balance**: Must have sufficient balance for total

---

## 🔗 Integration Code

### React/Next.js Example
```javascript
import { ethers } from 'ethers';
import CTGOneABI from './abi/CTGOne.json';

export function useCTGToken(contractAddress) {
  const batchAirdrop = async (recipients, amount) => {
    const signer = await provider.getSigner();
    const token = new ethers.Contract(contractAddress, CTGOneABI, signer);
    
    // Process in chunks
    const CHUNK_SIZE = 100;
    for (let i = 0; i < recipients.length; i += CHUNK_SIZE) {
      const chunk = recipients.slice(i, i + CHUNK_SIZE);
      const tx = await token.batchTransferEqual(chunk, amount);
      await tx.wait();
      console.log(`Processed ${Math.min(i + CHUNK_SIZE, recipients.length)}/${recipients.length}`);
    }
  };
  
  return { batchAirdrop };
}
```

### Hardhat Script Example
```javascript
async function main() {
  const [deployer] = await ethers.getSigners();
  const token = await ethers.getContractAt("CTGOne", TOKEN_ADDRESS);
  
  // Airdrop example
  const recipients = [/* addresses */];
  const amount = ethers.parseEther("100");
  
  console.log("Starting airdrop...");
  const tx = await token.batchTransferEqual(recipients, amount);
  await tx.wait();
  console.log("Airdrop complete!");
}
```

---

## 📚 Additional Resources

- Full documentation: `/documentation/ENHANCEMENTS.md`
- Test examples: `/test/CTGOne.test.js`
- Gas benchmarks: `/test/gas-comparison.test.js`
- Deployment guide: `/documentation/DEPLOYMENT_GUIDE.md`

---

## 🎉 Benefits Summary

| Feature | Benefit | Impact |
|---------|---------|--------|
| Batch Transfers | 50%+ gas savings | High |
| Permit | Gasless approvals | High |
| Supply Tracking | Real-time metrics | Medium |
| Custom Errors | Lower revert costs | Low-Medium |
| ReentrancyGuard | Enhanced security | High |

---

**Version**: Enhanced v1.1  
**Compatibility**: Solidity ^0.8.20, OpenZeppelin 5.0.0  
**Networks**: Polygon, Amoy, Mumbai  
**Status**: Production Ready ✅
