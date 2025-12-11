# Add CTG One Tokens to MetaMask

## 📱 Step-by-Step Guide

### Step 1: Open MetaMask
- Click the MetaMask extension icon in your browser
- Make sure you're logged in

### Step 2: Switch to Polygon Amoy Network

**If you already have Amoy network:**
- Click the network dropdown at the top of MetaMask
- Select **"Polygon Amoy Testnet"**

**If you DON'T see Amoy network:**
1. Click the network dropdown
2. Click **"Add Network"** or **"Add network manually"**
3. Enter these details:
   - **Network Name:** Polygon Amoy Testnet
   - **RPC URL:** `https://rpc-amoy.polygon.technology`
   - **Chain ID:** `80002`
   - **Currency Symbol:** POL
   - **Block Explorer:** `https://amoy.polygonscan.com`
4. Click **"Save"**
5. Switch to the new Amoy network

### Step 3: Import CTG Token

1. In MetaMask (on Amoy network), scroll down to the tokens section
2. Click **"Import tokens"** (at the bottom)
3. Make sure you're on the **"Custom token"** tab
4. Enter the following information:

**Token Contract Address:**
```
0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
```

**Token Symbol:** (should auto-fill)
```
CTG
```

**Token Decimals:** (should auto-fill)
```
18
```

5. Click **"Add Custom Token"**
6. Click **"Import Tokens"**

### Step 4: See Your Tokens! 🎉

You should now see in MetaMask:
```
15,980,000,000 CTG
```

---

## 🎯 Quick Copy-Paste Info

**Contract Address:**
```
0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
```

**Network Details:**
- Network: Polygon Amoy Testnet
- RPC: https://rpc-amoy.polygon.technology
- Chain ID: 80002

---

## 🔍 Verify on PolygonScan

You can verify your balance anytime:
https://amoy.polygonscan.com/token/0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB?a=0x9a2FC10E8c08533B675faaACCcCc4584402052f9

---

## ✅ What You'll See

After importing, MetaMask will display:
- **Token:** CTG One
- **Symbol:** CTG
- **Balance:** 15,980,000,000
- **Network:** Polygon Amoy Testnet

You can now:
- ✅ Send CTG tokens to other addresses
- ✅ View your transaction history
- ✅ Use CTG in dApps (on testnet)
- ✅ Test all token functions

---

## 🆘 Troubleshooting

**Not seeing the token after import?**
- Make sure you're on Polygon Amoy network (not Ethereum or other networks)
- Check that the contract address is exactly: 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
- Try refreshing MetaMask or closing/reopening the extension

**MetaMask shows 0 balance?**
- **IMPORTANT:** Make sure you're using the correct wallet address!
- The tokens are in: `0x9a2FC10E8c08533B675faaACCcCc4584402052f9`
- If you're on a different account, you need to import the deployment wallet

**How to Import the Deployment Wallet:**
1. Click your account icon in MetaMask (top right)
2. Select "Add account or hardware wallet"
3. Choose "Import account"
4. Paste the private key from your `.env` file (line 2)
5. Click "Import"
6. Verify the address matches: `0x9a2FC10E8c08533B675faaACCcCc4584402052f9`
7. Your tokens should now appear!

**"No conversion rate available" or "$0.00" showing?**
- ✅ This is NORMAL and EXPECTED!
- Your tokens ARE there and working correctly
- Testnet tokens don't have USD prices
- MetaMask can't find a price because CTG isn't on exchanges yet
- You should still see your balance: 15,980,000,000 CTG
- The price will show once you deploy to mainnet and list on DEXs

**Can't edit token decimals field?**
- This is normal - decimals are auto-detected from the smart contract
- Your contract has 18 decimals (standard for most tokens)
- MetaMask reads this automatically and won't let you change it
- If it shows "18" and is grayed out, that's correct!

---

## 🎊 Success!

Once you see your 15.98 billion CTG tokens in MetaMask, you're all set! Your tokens are now visible and ready to use.

**What You Should See:**
- Token: CTG One (or CTG)
- Balance: 15,980,000,000 CTG
- Value: "No conversion rate available" or "$0.00" ← This is NORMAL!
- Network: Polygon Amoy Testnet

**You can now:**
- ✅ Send CTG tokens to other addresses
- ✅ Test the burn function
- ✅ Test pause/unpause (as owner)
- ✅ View transaction history
- ✅ Interact with dApps on Amoy testnet
