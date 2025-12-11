# CTG One PoC - Quick Start Guide

This guide will help you get the CTG One token up and running in under 5 minutes.

## 🚀 Quick Setup

### 1. Install Dependencies

```bash
cd ctg-one-poc
npm install
```

### 2. Compile the Smart Contract

```bash
npm run compile
```

Expected output:
```
Compiled 1 Solidity file successfully
```

### 3. Run Tests

```bash
npm test
```

You should see all tests passing ✅

## 🧪 Local Testing (No Wallet Required)

### Start Local Blockchain

Terminal 1:
```bash
npm run node
```

This will start a local blockchain and give you 20 test accounts with ETH.

### Deploy to Local Network

Terminal 2:
```bash
npm run deploy:localhost
```

Save the contract address that appears!

### Interact with Contract

```bash
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3 npx hardhat run scripts/interact.js --network localhost
```

(Replace with your actual contract address)

## 🌐 Mumbai Testnet Deployment

### Prerequisites

1. **Get test MATIC**: Visit https://faucet.polygon.technology/
2. **Get Polygonscan API key**: Visit https://polygonscan.com/apis
3. **Export your MetaMask private key** (Settings → Security & Privacy → Show private key)

### Setup Environment

```bash
cp .env.example .env
```

Edit `.env`:
```bash
PRIVATE_KEY=your_private_key_without_0x
POLYGONSCAN_API_KEY=your_api_key
```

### Deploy

```bash
npm run deploy:mumbai
```

### Verify Contract

```bash
npx hardhat verify --network mumbai <CONTRACT_ADDRESS> "<YOUR_WALLET_ADDRESS>"
```

## 📱 Add to MetaMask

1. Open MetaMask
2. Switch to Polygon Mumbai Testnet
3. Click "Import tokens"
4. Enter contract address
5. Click "Add Custom Token"

## ✅ Test Key Features

The interaction script will automatically test:
- ✅ Token information
- ✅ Transfers
- ✅ Burning mechanism
- ✅ Pause/Unpause functionality

## 🔍 View on PolygonScan

Mumbai Testnet:
```
https://mumbai.polygonscan.com/address/<YOUR_CONTRACT_ADDRESS>
```

## 🆘 Troubleshooting

### "Insufficient funds" error
- Get more test MATIC from the faucet

### "Invalid private key" error
- Ensure no `0x` prefix in `.env`
- Check key is from the correct wallet

### Compilation errors
- Run `npm install` again
- Delete `node_modules` and reinstall

### Network issues
- Check RPC URL in `hardhat.config.js`
- Try alternative Mumbai RPC: `https://rpc-mumbai.matic.today`

## 📚 Next Steps

1. Review `contracts/CTGOne.sol` to understand the implementation
2. Check `test/CTGOne.test.js` for comprehensive test examples
3. Read the full README.md for detailed documentation
4. Review the Whitepaper and Governance PDFs

## 🎯 Key Contract Functions

```javascript
// Get token info
await ctgOne.name()           // "CTG One"
await ctgOne.symbol()         // "CTG"
await ctgOne.totalSupply()    // 15,980,000,000 * 10^18

// Transfer tokens
await ctgOne.transfer(address, amount)

// Burn tokens (deflationary)
await ctgOne.burn(amount)

// Pause (owner only)
await ctgOne.pause()
await ctgOne.unpause()

// Check balance
await ctgOne.balanceOf(address)
```

## 🎉 Success!

You now have a working CTG One token implementation!

For production deployment, remember to:
- ✅ Conduct security audit
- ✅ Use multi-sig wallet
- ✅ Lock liquidity
- ✅ Implement vesting schedules
- ✅ Set up governance

---

**Need help?** Check the main README.md or review the test files for examples.
