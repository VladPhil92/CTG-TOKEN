# 🌍 CTG Tourism Ecosystem - Deployed on Polygon Amoy

## 📝 Overview

The CTG Tourism Ecosystem is a comprehensive blockchain solution for the travel and tourism industry, featuring loyalty rewards, booking management, staking benefits, and advanced accounting capabilities. All contracts are now **LIVE on Polygon Amoy Testnet**.

## 🚀 Deployed Contracts

| Contract | Address | Explorer |
|----------|---------|----------|
| **CTGOneV3** (Token) | `0xDf2d28728f4a9bB32A9edeF5f6b590d2654c3f6f` | [View](https://www.oklink.com/amoy/address/0xDf2d28728f4a9bB32A9edeF5f6b590d2654c3f6f) |
| **CTGRewards** | `0x073f528e64CcD4672BfFBAEfa1E2D55793c42474` | [View](https://www.oklink.com/amoy/address/0x073f528e64CcD4672BfFBAEfa1E2D55793c42474) |
| **CTGBooking** | `0x31424E1348d9b3BddBc67a44Ed050D458e0e91d8` | [View](https://www.oklink.com/amoy/address/0x31424E1348d9b3BddBc67a44Ed050D458e0e91d8) |
| **CTGStaking** | `0x0F7acadfd28883DE6618Cd2b1585bAF7809ebF75` | [View](https://www.oklink.com/amoy/address/0x0F7acadfd28883DE6618Cd2b1585bAF7809ebF75) |
| **CTGAccounting** | `0x792cee38F41EA2FC2cff87c2b91FdD9D36122981` | [View](https://www.oklink.com/amoy/address/0x792cee38F41EA2FC2cff87c2b91FdD9D36122981) |

**Network:** Polygon Amoy Testnet (Chain ID: 80002)  
**Total Supply:** 15,980,000,000 CTG  
**Deployer:** `0x9a2FC10E8c08533B675faaACCcCc4584402052f9`

## 🎯 Key Features

### 1. 🎁 Loyalty Rewards System (CTGRewards)
- **5 Membership Tiers** with increasing benefits
- **Sustainable Cashback Rates** (1-3% range):
  - Bronze: 1.0% cashback
  - Silver: 1.5% cashback
  - Gold: 2.0% cashback
  - Platinum: 2.5% cashback
  - Diamond: 3.0% cashback
- **Points System**: Earn 1 point per CTG spent
- **Referral Bonuses**: Earn rewards for bringing new users
- **Seasonal Campaigns**: Special promotions and bonuses
- **Partner Integration**: Support for merchant partnerships

### 2. ✈️ Booking Management (CTGBooking)
- **Escrow System**: Secure payment holding
- **4 Refund Policies**:
  - STRICT: Non-refundable
  - MODERATE: 48hr cancellation, 50% refund
  - FLEXIBLE: 24hr cancellation, 75% refund
  - SUPER_FLEXIBLE: 6hr cancellation, 90% refund
- **Service Provider Management**
- **Dispute Resolution System**
- **Automated Payment Splits**
- **Platform Commission**: 2.5%

### 3. 💎 Staking System (CTGStaking)
- **7 Pool Types** with travel benefits:
  - STANDARD: 30 days, 5% APY, 2% travel discount
  - PREMIUM: 90 days, 8% APY, 5% travel discount
  - VIP: 180 days, 12% APY, 10% travel discount
  - ELITE: 365 days, 15% APY, 20% travel discount
  - DESTINATION: Location-specific pools
  - SEASONAL: Time-limited pools
  - PARTNERSHIP: Partner-exclusive pools
- **Travel Benefits by Tier**:
  - Lounge access
  - Priority check-in
  - Room upgrades
  - Travel insurance discounts
- **Compound Interest Support**
- **Emergency Withdrawal (with penalty)**

### 4. 📊 Accounting System (CTGAccounting)
- **Multi-Currency Support** (15 pairs):
  - Fiat: USD, EUR, GBP, JPY, CNY, AUD, CAD, CHF, INR, KRW
  - Crypto: ETH, BTC, BNB, MATIC, USDT
- **Automatic Transaction Tracking**
- **Exchange Rate History**
- **Tax Reporting Features**:
  - FIFO cost basis tracking
  - P&L calculations
  - Export functionality
- **Volume Analytics**
- **Price Oracle Integration Ready**

## 🛠️ Quick Start

### Prerequisites
```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Add your private key to .env
```

### Interact with Deployed Contracts
```bash
# Run the interactive tool
npx hardhat run scripts/interact-ecosystem.js --network amoy

# Verify deployment
npx hardhat run scripts/verify-deployment.js --network amoy
```

## 💻 Available Scripts

| Script | Description |
|--------|-------------|
| `deploy-ecosystem.js` | Deploy all contracts |
| `verify-deployment.js` | Verify deployed contracts |
| `interact-ecosystem.js` | Interactive CLI for testing |
| `test/CTGEcosystem.test.js` | Integration tests |

## 📋 Usage Examples

### Process a Tourism Purchase
```javascript
// Approve tokens
await ctgToken.approve(CTGRewards_ADDRESS, amount);

// Process purchase (earns points and cashback)
await ctgRewards.processPurchase(
  customerAddress,
  amount,
  partnerId // 0 for no partner
);
```

### Create a Booking
```javascript
// Approve tokens
await ctgToken.approve(CTGBooking_ADDRESS, amount);

// Create booking with escrow
await ctgBooking.createBooking(
  amount,
  serviceProvider,
  checkInTime,
  checkOutTime,
  refundPolicy, // 0-3
  metadata
);
```

### Stake for Travel Benefits
```javascript
// Approve tokens
await ctgToken.approve(CTGStaking_ADDRESS, amount);

// Stake in a pool
await ctgStaking.stake(
  poolType, // 0-6
  amount
);
```

### Track Transaction with Accounting
```javascript
// Automatic tracking is enabled by default
// Manual recording:
await ctgAccounting.recordTransaction(
  from,
  to,
  amount,
  "USD", // currency pair
  exchangeRate
);
```

## 🔒 Security Features

- **ReentrancyGuard**: Protection against reentrancy attacks
- **Ownable**: Admin functions protected
- **Pausable**: Emergency pause capability
- **Role-Based Access**: Granular permissions
- **Escrow Protection**: Secure fund handling
- **Slippage Protection**: For staking/unstaking

## 📊 Current Statistics

- **Total Supply**: 15.98 Billion CTG
- **Active Staking Pools**: 2 (STANDARD, PREMIUM)
- **Platform Commission**: 2.5%
- **Cashback Range**: 1-3%
- **Supported Currencies**: 15

## 🗺️ Roadmap

### Phase 1 (Completed ✅)
- Smart contract development
- Testnet deployment
- Basic integration testing

### Phase 2 (Current)
- Contract verification on PolygonScan
- Extensive testing with real scenarios
- Partner onboarding preparation

### Phase 3 (Upcoming)
- Mainnet deployment
- DEX liquidity provision
- Oracle integration
- Mobile app integration

### Phase 4 (Future)
- Cross-chain bridges
- Advanced analytics dashboard
- AI-powered recommendations
- Global partner network

## 🤝 Partnership Opportunities

The CTG Tourism Ecosystem is designed for seamless integration with:
- Hotels and Resorts
- Airlines
- Travel Agencies
- Car Rental Services
- Tourism Boards
- Experience Providers

## 📞 Support & Contact

- **Technical Support**: dev@ctgtoken.com
- **Business Inquiries**: partnerships@ctgtoken.com
- **Documentation**: [docs.ctgtoken.com](https://docs.ctgtoken.com)

## ⚠️ Important Notes

1. **Testnet Only**: Currently deployed on Polygon Amoy testnet
2. **Get Test MATIC**: Use [Polygon Faucet](https://faucet.polygon.technology/)
3. **Exchange Rates**: Currently set to default values, will integrate oracles
4. **Gas Optimization**: Contracts use viaIR optimizer for efficiency

## 🔐 Admin Functions

Only the contract owner can:
- Update membership tier requirements
- Modify cashback rates (within 1-3% range)
- Add/remove partners
- Create new staking pools
- Update exchange rates
- Pause/unpause contracts

## 📜 License

MIT License - See LICENSE file for details

---

**🎉 The CTG Tourism Ecosystem is LIVE and ready for testing on Polygon Amoy!**

Join us in revolutionizing the tourism industry with blockchain technology.