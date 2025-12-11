# 🚀 CTG One Token - Deployment Guide

## 📋 Pre-Deployment Checklist

Before deploying to Mumbai testnet, ensure you have:

- ✅ `.env` file created (copied from `.env.example`)
- ⏳ Private key added to `.env` file
- ⏳ Test MATIC in your wallet (for gas fees)
- ⏳ PolygonScan API key (optional, for verification)

## 🎯 Step-by-Step Deployment

### Step 1: Configure Your `.env` File

Open `.env` in your editor and add your credentials:

```bash
# Edit the .env file
code .env  # or use your preferred editor
```

Required fields:
```bash
# Your wallet's private key (WITHOUT 0x prefix)
PRIVATE_KEY=your_actual_private_key_here

# Mumbai RPC (default is fine)
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com

# Optional: For contract verification
POLYGONSCAN_API_KEY=your_polygonscan_api_key_here
```

⚠️ **Security Warning**: 
- NEVER commit `.env` to git
- NEVER share your private key
- `.env` is already in `.gitignore`

### Step 2: Get Test MATIC

#### Option A: Polygon Faucet (Recommended)
```bash
# Open in browser
open https://faucet.polygon.technology/
```
1. Connect your MetaMask
2. Select "Mumbai" network
3. Click "Request 0.5 MATIC"
4. Wait ~1 minute for tokens to arrive

#### Option B: Alchemy Faucet
```bash
open https://mumbaifaucet.com/
```

#### Check Your Balance
```bash
# You can check your balance on:
open https://mumbai.polygonscan.com/address/YOUR_WALLET_ADDRESS
```

You need at least **0.03 MATIC** for deployment.

### Step 3: Deploy to Mumbai Testnet

Run the deployment command:

```bash
npm run deploy:mumbai
```

Expected output:
```
🚀 Starting CTG One Token deployment...

📍 Deploying contracts with account: 0x...
💰 Account balance: 0.5 MATIC

⚙️  Initial owner (multi-sig in production): 0x...
⚙️  This address will receive all 15,980,000,000 CTG tokens

📝 Deploying CTGOne contract...
✅ CTGOne deployed to: 0x1234...abcd

============================================================

📊 TOKEN INFORMATION
============================================================
Name: CTG One
Symbol: CTG
Decimals: 18
Total Supply: 15980000000.0 CTG
Owner Balance: 15980000000.0 CTG
Contract Owner: 0x...
Paused: false

============================================================
🎉 Deployment completed successfully!
============================================================

📋 NEXT STEPS:
1. Save the contract address: 0x1234...abcd
2. Verify contract on PolygonScan:
   npx hardhat verify --network mumbai 0x1234...abcd "0x..."
3. Add token to MetaMask using the contract address
4. Configure multi-sig wallet and transfer ownership

💾 Deployment info saved to deployment-mumbai-*.json
```

### Step 4: Save Important Information

**Copy and save these details:**

- **Contract Address**: `0x...` (from deployment output)
- **Transaction Hash**: Check Mumbai PolygonScan
- **Deployer Address**: Your wallet address
- **Network**: Mumbai (Chain ID: 80001)
- **Deployment File**: `deployment-mumbai-*.json`

### Step 5: Verify Contract on PolygonScan

Make your contract's source code public:

```bash
# Replace with your actual contract address and deployer address
npx hardhat verify --network mumbai <CONTRACT_ADDRESS> "<DEPLOYER_ADDRESS>"
```

Example:
```bash
npx hardhat verify --network mumbai 0x1234567890abcdef... "0xYourWalletAddress"
```

Benefits of verification:
- ✅ Users can read the contract code
- ✅ Increases trust and transparency
- ✅ Enables interaction through PolygonScan UI
- ✅ Professional appearance

### Step 6: Add Token to MetaMask

1. Open MetaMask
2. Switch to "Mumbai" network
3. Click "Import tokens"
4. Paste your contract address
5. CTG symbol and 18 decimals should auto-fill
6. Click "Add Custom Token"
7. Confirm

You should now see your **15,980,000,000 CTG** tokens!

### Step 7: Test Your Deployment

Run the interaction script to test all features:

```bash
CONTRACT_ADDRESS=0xYourContractAddress npm run interact
```

Or use the full command:
```bash
CONTRACT_ADDRESS=0x... npx hardhat run scripts/interact.js --network mumbai
```

This will test:
- ✅ Token information retrieval
- ✅ Transfer functionality
- ✅ Burn mechanism
- ✅ Pause/Unpause (owner only)

## 🔍 Monitoring Your Deployment

### View on PolygonScan
```bash
# Replace with your contract address
open https://mumbai.polygonscan.com/address/0xYourContractAddress
```

### Check Token Transfers
```bash
open https://mumbai.polygonscan.com/token/0xYourContractAddress
```

### View Transaction
```bash
open https://mumbai.polygonscan.com/tx/0xYourTransactionHash
```

## 🎯 Post-Deployment Tasks

### Immediate Tasks
- [ ] Save contract address in a secure location
- [ ] Verify contract on PolygonScan
- [ ] Add token to MetaMask
- [ ] Test all functions (transfer, burn, pause)
- [ ] Share contract address with team

### Before Mainnet
- [ ] Complete security audit
- [ ] Set up multi-sig wallet (Gnosis Safe)
- [ ] Transfer ownership to multi-sig
- [ ] Lock liquidity (Unicrypt/Team Finance)
- [ ] Implement vesting contracts
- [ ] Extended testing with multiple users
- [ ] Update documentation with contract address

## 🛠️ Troubleshooting

### Error: "insufficient funds"
**Solution**: Get more test MATIC from faucet
```bash
open https://faucet.polygon.technology/
```

### Error: "invalid private key"
**Solution**: 
- Check `.env` file exists
- Ensure no `0x` prefix on private key
- Ensure no quotes around the key

### Error: "network timeout"
**Solution**: Try alternative RPC
```bash
# In .env, change to:
MUMBAI_RPC_URL=https://rpc-mumbai.matic.today
```

### Error: "nonce too high"
**Solution**: Reset your MetaMask account
- Settings → Advanced → Reset Account

### Deployment is slow
**Normal**: Mumbai can take 2-5 seconds per transaction
**Wait**: Don't interrupt the process

## 📊 Gas Costs (Mumbai)

Based on benchmarks:

| Operation | Estimated Gas | Est. Cost |
|-----------|--------------|-----------|
| Deployment | ~954,000 | ~0.03 MATIC |
| Transfer | ~37,000 | ~0.001 MATIC |
| Burn | ~36,000 | ~0.001 MATIC |

## 🎓 Understanding the Deployment

### What Happens When You Deploy

1. **Compilation**: Solidity code → bytecode
2. **Transaction**: Bytecode sent to Mumbai network
3. **Contract Creation**: New contract address generated
4. **Token Minting**: All 15.98B tokens minted to deployer
5. **Ownership**: Deployer becomes contract owner

### Your Deployed Contract

- **Fixed Supply**: 15,980,000,000 CTG (cannot mint more)
- **Burnable**: Anyone can burn their tokens
- **Pausable**: Only owner can pause (for emergencies)
- **Multi-sig Ready**: Transfer ownership to Gnosis Safe later

## 📝 Next Steps After Mumbai

### 1. Testing Phase (1-2 weeks)
- Test all functions extensively
- Try transfers with multiple wallets
- Test pause/unpause
- Test burn functionality
- Verify all edge cases

### 2. Documentation
- Update README with contract address
- Document all tested functions
- Create user guide
- Prepare audit documents

### 3. Security Review
- Internal code review
- External security audit
- Community review period

### 4. Mainnet Preparation
- Set up Gnosis Safe (2/3 multi-sig)
- Prepare deployment script with multi-sig
- Prepare liquidity locking
- Prepare token distribution plan

### 5. Mainnet Deployment
```bash
# ONLY after thorough testing and audit
npm run deploy:polygon
```

## ⚠️ Important Reminders

### Security
- 🔒 Keep your private key secure
- 🔒 Never share your `.env` file
- 🔒 Use multi-sig for mainnet
- 🔒 Get professional audit before mainnet

### Testing
- ✅ Test on Mumbai first
- ✅ Test with multiple wallets
- ✅ Test all edge cases
- ✅ Verify contract functionality

### Mainnet
- ⚠️ Mainnet deployment costs real MATIC (~$0.50)
- ⚠️ Mainnet deployment is PERMANENT
- ⚠️ Always use multi-sig on mainnet
- ⚠️ Get audit before mainnet deployment

## 📞 Support

### Documentation
- **Main Guide**: README.md
- **Quick Start**: QUICKSTART.md
- **Improvements**: IMPROVEMENTS.md
- **Benchmark**: BENCHMARK_README.md

### Resources
- **Mumbai Explorer**: https://mumbai.polygonscan.com
- **Faucet**: https://faucet.polygon.technology/
- **Hardhat Docs**: https://hardhat.org/
- **OpenZeppelin**: https://docs.openzeppelin.com/

## ✅ Deployment Checklist

Mark off as you complete:

- [ ] Created `.env` file
- [ ] Added private key to `.env`
- [ ] Got test MATIC from faucet
- [ ] Ran `npm run deploy:mumbai`
- [ ] Saved contract address
- [ ] Verified contract on PolygonScan
- [ ] Added token to MetaMask
- [ ] Tested transfer function
- [ ] Tested burn function
- [ ] Tested pause/unpause
- [ ] Documented contract address
- [ ] Shared with team

---

## 🎉 Ready to Deploy?

If you've completed steps 1-2, run:

```bash
npm run deploy:mumbai
```

Good luck! 🚀

---

**Version**: 2.0  
**Network**: Mumbai Testnet  
**Status**: Ready for Deployment  

*Built with ❤️ for the CTG Ecosystem*
