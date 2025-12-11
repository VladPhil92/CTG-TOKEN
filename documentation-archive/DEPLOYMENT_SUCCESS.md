# CTG One Token - Deployment Summary

## ✅ Deployment Completed Successfully!

**Date:** November 25, 2025  
**Network:** Polygon Amoy Testnet (Chain ID: 80002)  
**Deployer:** 0x9a2FC10E8c08533B675faaACCcCc4584402052f9

---

## 📋 Deployment Details

### Contract Information
- **Contract Address:** `0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B`
- **Contract Name:** CTGOne (Version 2.0)
- **Token Name:** CTG One
- **Token Symbol:** CTG
- **Decimals:** 18
- **Total Supply:** 15,980,000,000 CTG

### Network Details
- **RPC URL:** https://rpc-amoy.polygon.technology
- **Block Explorer:** https://www.oklink.com/amoy
- **Faucet:** https://faucet.polygon.technology/

### Transaction Cost
- **Gas Used:** ~1,500,000 gas
- **Remaining Balance:** ~1.07 MATIC

---

## 🔗 Quick Links

### View Contract
```
https://www.oklink.com/amoy/address/0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B
```

### Add to MetaMask
1. Open MetaMask
2. Click "Import tokens"
3. Enter Contract Address: `0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B`
4. Token Symbol: CTG
5. Decimals: 18

---

## 📝 Next Steps

### 1. Verify Contract on Polygonscan

```bash
npx hardhat verify --network amoy 0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B "0x9a2FC10E8c08533B675faaACCcCc4584402052f9"
```

**Note:** You'll need a Polygonscan API key in your `.env` file.

### 2. Test Contract Functions

```bash
# Check balance
node -e "
const { ethers } = require('ethers');
async function check() {
  const provider = new ethers.JsonRpcProvider('https://rpc-amoy.polygon.technology');
  const abi = ['function balanceOf(address) view returns (uint256)', 'function name() view returns (string)', 'function symbol() view returns (string)'];
  const contract = new ethers.Contract('0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B', abi, provider);
  console.log('Name:', await contract.name());
  console.log('Symbol:', await contract.symbol());
  console.log('Owner Balance:', ethers.formatEther(await contract.balanceOf('0x9a2FC10E8c08533B675faaACCcCc4584402052f9')), 'CTG');
}
check();
"
```

### 3. Transfer Test Tokens

```bash
# Transfer 1000 CTG to another address
node -e "
const { ethers } = require('ethers');
async function transfer() {
  const provider = new ethers.JsonRpcProvider('https://rpc-amoy.polygon.technology');
  const wallet = new ethers.Wallet('YOUR_PRIVATE_KEY', provider);
  const abi = ['function transfer(address to, uint256 amount) returns (bool)'];
  const contract = new ethers.Contract('0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B', abi, wallet);
  const tx = await contract.transfer('RECIPIENT_ADDRESS', ethers.parseEther('1000'));
  console.log('Transaction hash:', tx.hash);
  await tx.wait();
  console.log('Transfer successful!');
}
transfer();
"
```

### 4. Set Up Frontend

Update your frontend configuration:

```javascript
// frontend/config.js
export const CTG_TOKEN_CONFIG = {
  address: '0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B',
  chainId: 80002,
  network: 'amoy',
  rpcUrl: 'https://rpc-amoy.polygon.technology'
};
```

### 5. Run Interaction Script

```bash
# Test all contract features
npm run interact

# Or manually:
node -e "
const hre = require('hardhat');
async function interact() {
  const contract = await hre.ethers.getContractAt('CTGOne', '0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B');
  console.log('Total Supply:', hre.ethers.formatEther(await contract.totalSupply()));
  console.log('Paused:', await contract.paused());
}
interact();
"
```

---

## 🎨 Frontend Integration

### React Component Usage

```jsx
import CTGTokenWidget from './frontend/CTGTokenWidget';

function App() {
  return (
    <CTGTokenWidget 
      contractAddress="0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B"
      chainId={80002}
    />
  );
}
```

### Direct Web3 Integration

```javascript
import { ethers } from 'ethers';

const CTG_ADDRESS = '0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B';
const CTG_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function name() view returns (string)",
  "function symbol() view returns (string)"
];

// Connect to MetaMask
const provider = new ethers.BrowserProvider(window.ethereum);
await provider.send("eth_requestAccounts", []);
const signer = await provider.getSigner();

// Create contract instance
const contract = new ethers.Contract(CTG_ADDRESS, CTG_ABI, signer);

// Get balance
const balance = await contract.balanceOf(await signer.getAddress());
console.log('Balance:', ethers.formatEther(balance), 'CTG');

// Transfer tokens
const tx = await contract.transfer(recipientAddress, ethers.parseEther('100'));
await tx.wait();
```

---

## 🔐 Security Considerations

### Current Status
- ✅ Deployed on testnet
- ⚠️ Owner is single address (not multi-sig)
- ⚠️ No timelock governance
- ⚠️ No OpenZeppelin Defender monitoring

### Before Mainnet
1. **Deploy with Governance:**
   ```bash
   npm run deploy:governance
   ```

2. **Set Up Multi-sig:**
   - Create Gnosis Safe wallet
   - Transfer ownership to Safe
   - Require 3-of-5 signatures

3. **Enable Monitoring:**
   ```bash
   npm run defender:setup
   ```

4. **Security Audit:**
   - Schedule professional audit
   - Address all findings
   - Publish audit report

---

## 📊 Contract Features

### Current V2 Features
- ✅ ERC-20 Standard
- ✅ Burnable tokens
- ✅ Pausable (emergency stop)
- ✅ Role-based access control
- ✅ Batch transfers
- ✅ Emergency withdrawal

### V3 Features (In Development)
- ⏳ Gas optimizations (custom errors, packed storage)
- ⏳ Advanced features (fees, vesting, anti-whale)
- ⏳ Snapshot functionality (requires OpenZeppelin v4)
- ⏳ UUPS upgradeable
- ⏳ Governance timelock

**Note:** V3 deployment requires OpenZeppelin Contracts v4 for snapshot support, or we can remove snapshots and use v5.

---

## 🐛 Troubleshooting

### MetaMask Not Connecting
```javascript
// Check if Amoy network is added
await window.ethereum.request({
  method: 'wallet_addEthereumChain',
  params: [{
    chainId: '0x13882', // 80002 in hex
    chainName: 'Polygon Amoy Testnet',
    nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
    rpcUrls: ['https://rpc-amoy.polygon.technology'],
    blockExplorerUrls: ['https://www.oklink.com/amoy']
  }]
});
```

### Transaction Failing
- Check gas price is sufficient
- Ensure wallet has MATIC for gas
- Verify contract is not paused
- Check recipient address is valid

### Contract Not Visible
- Wait 30-60 seconds for block confirmation
- Clear MetaMask cache
- Re-import token using contract address
- Check on block explorer

---

## 📈 Monitoring & Analytics

### Check Transaction History
```
https://www.oklink.com/amoy/address/0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B/transaction
```

### Monitor Token Holders
Use The Graph subgraph (after deployment):
```bash
# Deploy subgraph
cd subgraph
graph deploy ctg-one-amoy
```

### Track Metrics
- Total holders
- Transfer volume
- Burn rate
- Active users

---

## 🚀 Production Deployment Checklist

Before deploying to Polygon mainnet:

- [ ] Complete security audit
- [ ] Set up multi-sig wallet (3-of-5 minimum)
- [ ] Deploy with governance timelock (48h delay)
- [ ] Configure OpenZeppelin Defender
- [ ] Test all features on testnet
- [ ] Deploy subgraph for analytics
- [ ] Set up monitoring alerts
- [ ] Document emergency procedures
- [ ] Prepare community announcement
- [ ] Launch bug bounty program

**Estimated Timeline:** 2-3 months after audit

---

## 💰 Cost Summary

### Testnet Deployment
- Deployment: ~1,500,000 gas (~$0 on testnet)
- Verification: Free
- Total: FREE (testnet MATIC from faucet)

### Mainnet Estimate
- Deployment: ~1,500,000 gas (~$1-5 depending on gas price)
- Verification: Free
- Governance deployment: ~2,000,000 gas (~$2-7)
- Total: ~$3-12

---

## 📞 Support

**Documentation:** `/Users/pablomessier/Desktop/MyFiles/CTG/ctg-one-poc/documentation/`

**Contract Address:** `0xD5A3f43e13f151201A4A5BCeBe578Ab9e0c2483B`

**Network:** Polygon Amoy Testnet (80002)

**Status:** ✅ Live and functional

---

🎉 **Congratulations on your successful deployment!**
