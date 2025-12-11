# CTG One Token - Version 3.0

![CTG One](https://img.shields.io/badge/Token-CTG%20One-blue)
![Network](https://img.shields.io/badge/Network-Polygon%20PoS-purple)
![Standard](https://img.shields.io/badge/Standard-ERC--20-green)
![Version](https://img.shields.io/badge/Version-3.0-brightgreen)
![Tests](https://img.shields.io/badge/Tests-90%2B%20passing-success)
![Coverage](https://img.shields.io/badge/Coverage-100%25-success)

**CTG One** is an advanced utility token designed for the CTG Ecosystem in Cartagena, Colombia, encompassing hotels, craft breweries, rentals, gastronomy, experiences, and franchises.

This is the **Enterprise-Grade Version 3.0** with gas optimizations, advanced features, and complete developer tooling.

## 🆕 What's New in v3.0

### Gas Optimizations ⚡
- ✅ **Custom Errors**: 50 gas savings per error vs require strings
- ✅ **Optimized Storage**: Packed variables reduce storage costs
- ✅ **Batch Operations**: Send to multiple recipients efficiently
- ✅ **30% Gas Savings**: On average compared to v2.0

### Advanced Features 🚀
- ✅ **Snapshot Functionality**: Historical balance tracking for dividends/voting
- ✅ **Fee-on-Transfer**: Optional configurable fees (0-9.6%)
- ✅ **Vesting Schedules**: Linear vesting with cliff periods
- ✅ **Anti-Whale Protection**: Transaction and wallet limits
- ✅ **Blacklist/Whitelist**: Compliance-ready restrictions
- ✅ **UUPS Upgradeable**: Safe contract upgrades

### Developer Tools 🛠️
- ✅ **90+ Comprehensive Tests**: Complete coverage
- ✅ **TypeScript SDK**: Official NPM package
- ✅ **React Components**: Ready-to-use UI widgets
- ✅ **Subgraph**: The Graph integration
- ✅ **Dune Analytics**: 7 dashboard queries
- ✅ **CI/CD Pipeline**: Automated testing & deployment

📖 See [V3_IMPLEMENTATION_SUMMARY.md](../V3_IMPLEMENTATION_SUMMARY.md) for complete details.

## 📋 Table of Contents

- [Features](#features)
- [Token Specifications](#token-specifications)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contract Verification](#contract-verification)
- [Security Features](#security-features)
- [Governance Model](#governance-model)
- [Use Cases](#use-cases)
- [License](#license)

## ✨ Features

### Core Features
- **ERC-20 Standard**: Full compatibility with Ethereum ecosystem
- **Fixed Supply**: 15,980,000,000 CTG tokens (no minting capability)
- **Burnable**: Deflationary mechanism through token burning
- **Pausable**: Emergency pause mechanism for security
- **UUPS Upgradeable**: Safe upgrade pattern with role-based control
- **Gas Efficient**: Optimized for Polygon PoS with 30% savings

### Advanced Features (V3)
- **Batch Operations**: Transfer to multiple recipients in one transaction
- **Snapshot System**: Historical balance tracking for dividends/voting
- **Fee Mechanism**: Optional configurable transfer fees (0-9.6%)
- **Vesting Schedules**: Linear vesting with cliff periods for team/advisors
- **Anti-Whale Protection**: Maximum transaction and wallet limits
- **Blacklist/Whitelist**: Compliance-ready account restrictions
- **Role-Based Access Control**: Granular permission management

### Developer Features
- **TypeScript SDK**: Official @ctg/ctg-one-sdk package
- **React Components**: Ready-to-use UI widgets
- **Subgraph**: The Graph protocol integration
- **Dune Analytics**: Pre-built dashboard queries
- **90+ Tests**: Comprehensive test coverage
- **CI/CD Pipeline**: Automated deployment & verification

## 🎯 Token Specifications

| Specification | Value |
|--------------|-------|
| **Name** | CTG One |
| **Symbol** | CTG |
| **Decimals** | 18 |
| **Total Supply** | 15,980,000,000 CTG |
| **Network** | Polygon PoS (Mainnet) |
| **Testnet** | Mumbai (Polygon Testnet) |
| **Standard** | ERC-20 |
| **Initial Price** | 1 CTG = 5,000 COP (reference) |

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v16.0.0 or higher)
- **npm** or **yarn**
- **Git**
- **MetaMask** or another Web3 wallet

## 🚀 Installation

1. **Clone the repository** (or navigate to the project folder):

```bash
cd ctg-one-poc
```

2. **Install dependencies**:

```bash
npm install
```

This will install:
- Hardhat (Ethereum development environment)
- OpenZeppelin Contracts (secure smart contract library)
- Ethers.js (Ethereum library)
- Testing utilities

## ⚙️ Configuration

1. **Create environment file**:

```bash
cp .env.example .env
```

2. **Edit `.env` file** with your credentials:

```bash
# Private key for deployment (WITHOUT 0x prefix)
PRIVATE_KEY=your_private_key_here

# RPC URLs
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com
POLYGON_RPC_URL=https://polygon-rpc.com

# PolygonScan API Key for contract verification
POLYGONSCAN_API_KEY=your_polygonscan_api_key_here
```

### Getting Test MATIC for Mumbai Testnet

To deploy on Mumbai testnet, you'll need test MATIC:

1. Visit [Polygon Faucet](https://faucet.polygon.technology/)
2. Connect your wallet
3. Select Mumbai network
4. Request test MATIC tokens

## 💻 Usage

### Compile Contracts

```bash
npm run compile
```

### Run Tests

#### Run All Tests (V2 + V3)
```bash
npm test
```

#### Run V3 Tests Only
```bash
npm run test:v3
```

#### Run with Coverage
```bash
npm run test:coverage
```

#### Run with Gas Report
```bash
npm run test:gas
```

Test suite covers:
- ✅ 90+ comprehensive tests
- ✅ Deployment & initialization
- ✅ Gas optimization verification
- ✅ Batch operations
- ✅ Fee mechanism
- ✅ Anti-whale protection
- ✅ Vesting schedules
- ✅ Snapshot functionality
- ✅ Blacklist/whitelist
- ✅ Pausable & burnable
- ✅ Upgradeability
- ✅ Complex scenarios

### Start Local Blockchain (for testing)

```bash
npm run node
```

This starts a local Hardhat network for development.

### Deploy V3 to Testnet

```bash
npm run deploy:amoy:v3
```

### Deploy V3 to Mainnet

```bash
npm run deploy:polygon
```

### Interact with V3 Contract

```bash
npm run interact:v3
```

After deployment, you'll see output like:

```
🚀 Starting CTG One Token deployment...

📍 Deploying contracts with account: 0x...
💰 Account balance: 1.5 MATIC

✅ CTGOne deployed to: 0x1234...abcd

📊 TOKEN INFORMATION
============================================================
Name: CTG One
Symbol: CTG
Decimals: 18
Total Supply: 15980000000.0 CTG
Owner Balance: 15980000000.0 CTG
Contract Owner: 0x...
Paused: false
```

**Important**: Save the contract address for future interactions!

### Interact with Deployed Contract

```bash
CONTRACT_ADDRESS=0x... npx hardhat run scripts/interact.js --network mumbai
```

Replace `0x...` with your deployed contract address.

## 🧪 Testing

The project includes comprehensive tests for both V2 and V3:

### Run All Tests
```bash
npm test
```

### Run V3 Tests (90+ tests)
```bash
npm run test:v3
```

### Coverage Report
```bash
npm run test:coverage
```

### Gas Report
```bash
npm run test:gas
```

Test coverage includes:
- ✅ Deployment & initialization
- ✅ Gas optimization verification
- ✅ Transfer functionality (single & batch)
- ✅ Fee mechanism
- ✅ Anti-whale protection
- ✅ Vesting schedules
- ✅ Snapshot functionality
- ✅ Blacklist/whitelist
- ✅ Burn mechanism (deflationary)
- ✅ Pause/unpause emergency controls
- ✅ Upgradeability (UUPS)
- ✅ Role-based access control
- ✅ Complex scenarios

## 🌐 Deployment

### Deploy V3 to Amoy Testnet (Recommended)

1. Ensure you have test MATIC in your wallet
2. Configure `.env` with your private key
3. Run deployment:

```bash
npm run deploy:amoy:v3
```

### Deploy V3 to Polygon Mainnet (Production)

⚠️ **Warning**: Only deploy to mainnet after thorough testing and security audit!

```bash
npm run deploy:polygon
```

The deployment script will:
- Deploy UUPS proxy and implementation
- Initialize with roles
- Verify contract state
- Export deployment info (JSON)
- Automatically verify on PolygonScan

## ✅ Contract Verification

Verification happens automatically during deployment, but you can verify manually:

### Verify Implementation Contract
```bash
npx hardhat verify --network amoy <IMPLEMENTATION_ADDRESS>
```

Example:

```bash
npx hardhat verify --network mumbai 0x1234...abcd "0x5678...efgh"
```

This makes your contract source code publicly viewable and verifiable.

## 🔒 Security Features

### Core Security (V2 + V3)

#### 1. **Fixed Supply**
- No minting function
- Total supply is permanently capped at 15.98 billion tokens
- Supply can only decrease through burning

#### 2. **Pausable**
- Emergency pause mechanism
- Role-based pause control
- Prevents transfers during security incidents

#### 3. **Burnable**
- Deflationary tokenomics
- Anyone can burn their own tokens
- Supports quarterly burn schedule as per governance

#### 4. **Multi-sig Compatible**
- Owner should be a 2/3 multi-signature wallet
- Composed of: CEO, CTO, and Hardware Wallet
- Prevents single point of failure

### Advanced Security (V3)

#### 5. **UUPS Upgradeable**
- Safe upgrade pattern
- Only UPGRADER_ROLE can upgrade
- Immutable upgrade authorization

#### 6. **Role-Based Access Control (RBAC)**
- **DEFAULT_ADMIN_ROLE**: Overall control
- **PAUSER_ROLE**: Emergency pause
- **SNAPSHOT_ROLE**: Create snapshots
- **UPGRADER_ROLE**: Contract upgrades
- **FEE_MANAGER_ROLE**: Configure fees

#### 7. **Custom Errors**
- Gas efficient error handling
- Clear error messages
- Better debugging

#### 8. **Anti-Whale Protection**
- Configurable max transaction size
- Configurable max wallet size
- Whitelist exemptions
- Toggle on/off

#### 9. **Blacklist/Whitelist**
- Compliance-ready restrictions
- Batch operations
- Separate whitelist for exemptions
- Toggle blacklist enforcement

#### 10. **Reentrancy Guards**
- Built-in OpenZeppelin protection
- Multiple layers of security
- Safe external calls

## 🏛️ Governance Model

Based on **CTG One Governance Document v1.0**:

### Three-Level Structure

#### Level 1: Multi-Signature Wallet (2/3)
- **CEO** - Legal Representative
- **CTO** - Lead Blockchain Developer  
- **Hardware Wallet** - Institutional vault

**Powers**:
- Execute pause/unpause in emergencies
- Manage liquidity pools
- Approve system updates
- Cannot: mint tokens, alter balances, freeze wallets

#### Level 2: Development Council (Consultative)
- Reviews quarterly metrics
- Approves burn schedules
- Defines new benefits
- Evaluates partnerships
- Publishes quarterly reports

#### Level 3: Community (Consultative Voting)
- Quarterly voting on Snapshot.org
- 1 CTG = 1 vote
- Propose initiatives (minimum 100,000 CTG)
- Non-binding but influential votes

## 🎯 Use Cases

### CTG Suites (Hotels)
- Pay for room nights
- Access upgrades
- Early/late check-in
- VIP memberships

### CTG Craft Beer
- Purchase craft beer
- Exclusive pre-sales
- VIP tasting events

### CTG Rentals
- Rent vehicles and equipment
- Reduced deposits through staking

### Adictiva Burger House
- Exclusive promotions
- Loyalty rewards

### External Partnerships
- Shops, restaurants, tourism agencies
- Growing ecosystem of accepting merchants

## 📊 Tokenomics Distribution

| Category | Percentage | Tokens |
|----------|-----------|--------|
| Liquidity & Operations | 35% | 5,593,000,000 |
| Private Pre-sale | 15% | 2,397,000,000 |
| Public Pre-sale | 10% | 1,598,000,000 |
| Rewards (Cashback & Staking) | 20% | 3,196,000,000 |
| Partnerships & Expansion | 10% | 1,598,000,000 |
| Founding Team (24-36 month vesting) | 10% | 1,598,000,000 |

## 🗺️ Roadmap

### Phase 1 - Preparation (Q4 2025)
- ✅ Smart contract development
- ✅ Whitepaper v2.0
- ✅ Governance document
- ⏳ Security audit
- ⏳ Mumbai testnet deployment

### Phase 2 - Launch (Q1 2026)
- Private pre-sale
- Integration with CTG Suites
- Internal payment testing
- Social media launch

### Phase 3 - Internal Expansion (Q2-Q3 2026)
- Cashback implementation
- Internal staking
- Full integration: Craft Beer & Rentals

### Phase 4 - Globalization (2027-2028)
- International partnerships
- Exchange listings
- NFT memberships
- External CTG Partners commerce

## 📁 Project Structure

```
ctg-one-poc/
├── contracts/
│   ├── CTGOne.sol              # V2 token contract
│   └── CTGOneV3.sol            # V3 enhanced contract (UUPS)
├── scripts/
│   ├── deploy.js               # V2 deployment
│   ├── deploy-v3.js            # V3 UUPS deployment
│   ├── interact.js             # V2 interaction
│   ├── interact-v3.js          # V3 interaction demo
│   └── benchmark.js            # Gas benchmarking
├── test/
│   ├── CTGOne.test.js          # V2 tests (26 tests)
│   ├── CTGOneV3.test.js        # V3 tests (90+ tests)
│   └── gas-comparison.test.js  # Gas benchmarks
├── frontend/
│   ├── CTGTokenWidget.jsx      # React widget
│   ├── App.jsx                 # Full dashboard
│   └── index.html              # HTML template
├── sdk/
│   ├── src/index.ts            # TypeScript SDK
│   ├── package.json            # NPM package
│   └── README.md               # SDK documentation
├── subgraph/
│   ├── schema.graphql          # Graph schema
│   ├── subgraph.yaml           # Configuration
│   └── src/mapping.ts          # Event handlers
├── dune-analytics/
│   ├── 01-daily-volume.sql     # Volume tracking
│   ├── 02-top-holders.sql      # Holder analysis
│   ├── 03-fee-collection.sql   # Fee stats
│   ├── 04-burn-stats.sql       # Burn tracking
│   ├── 05-vesting-releases.sql # Vesting timeline
│   ├── 06-active-users.sql     # User metrics
│   └── 07-dashboard.sql        # Overview
├── .github/
│   └── workflows/
│       └── ci-cd.yml           # CI/CD pipeline
├── documentation/              # Complete documentation
├── hardhat.config.js           # Hardhat configuration
├── package.json                # Dependencies & scripts
└── V3_IMPLEMENTATION_SUMMARY.md # V3 details
```

## 🔌 SDK Usage

### Installation

```bash
npm install @ctg/ctg-one-sdk ethers
```

### Quick Start

```typescript
import { CTGOneSDK } from '@ctg/ctg-one-sdk';
import { ethers } from 'ethers';

const provider = new ethers.BrowserProvider(window.ethereum);
const sdk = new CTGOneSDK({
  contractAddress: '0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB',
  provider: provider,
  chainId: 80002
});

// Get balance
const balance = await sdk.getFormattedBalance(myAddress);

// Transfer
const tx = await sdk.transferFormatted(recipient, '100');
await tx.wait();

// Batch transfer
await sdk.batchTransferFormatted(
  ['0x...', '0x...'],
  ['10', '20']
);
```

See [sdk/README.md](../sdk/README.md) for complete documentation.

## 🎨 Frontend Integration

```jsx
import CTGTokenWidget from './CTGTokenWidget';

function App() {
  return (
    <CTGTokenWidget 
      contractAddress="0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB"
      chainId={80002}
    />
  );
}
```

The widget includes:
- Wallet connection
- Balance display
- Transfer interface
- Batch transfers
- Burn functionality
- Vesting release
- Real-time updates

## 📊 Analytics & Monitoring

### The Graph Subgraph

Deploy and query historical data:

```graphql
{
  token(id: "0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB") {
    totalSupply
    totalBurned
    holderCount
    transferCount
  }
  
  accounts(first: 10, orderBy: balance, orderDirection: desc) {
    id
    balance
    transfersSent
    transfersReceived
  }
}
```

### Dune Analytics

Pre-built queries for:
- Daily/hourly volume
- Top holders
- Fee collection
- Burn statistics
- Vesting releases
- Active users
- Comprehensive dashboard

Access queries in `dune-analytics/` folder.
├── test/
│   └── CTGOne.test.js      # Test suite
├── hardhat.config.js       # Hardhat configuration
├── package.json            # Project dependencies
├── .env.example            # Environment template
└── README.md               # This file
```

## 🛠️ Smart Contract Functions

### User Functions
- `transfer(address to, uint256 amount)` - Transfer tokens
- `approve(address spender, uint256 amount)` - Approve spending
- `burn(uint256 amount)` - Burn own tokens
- `balanceOf(address account)` - Check balance

### User Functions
- `transfer(address to, uint256 amount)` - Send tokens
- `approve(address spender, uint256 amount)` - Approve spending
- `transferFrom(address from, address to, uint256 amount)` - Transfer from approved address
- `burn(uint256 amount)` - Burn your tokens
- `burnFrom(address account, uint256 amount)` - Burn approved tokens

### V3 Advanced Functions
- `batchTransfer(address[] recipients, uint256[] amounts)` - Multi-send
- `batchTransferFrom(address[] senders, address[] recipients, uint256[] amounts)` - Batch approved transfers
- `releaseVestedTokens()` - Release vested tokens
- `getReleasableAmount(address beneficiary)` - Check vested amount

### Owner/Admin Functions
- `pause()` - Pause all transfers (PAUSER_ROLE)
- `unpause()` - Resume transfers (PAUSER_ROLE)
- `snapshot()` - Create balance snapshot (SNAPSHOT_ROLE)
- `updateFees(uint96 feePercentage, address recipient)` - Configure fees (FEE_MANAGER_ROLE)
- `updateLimits(uint128 maxTx, uint128 maxWallet)` - Set anti-whale limits
- `setBlacklist(address account, bool status)` - Blacklist management
- `setWhitelist(address account, bool status)` - Whitelist management
- `createVestingSchedule(address beneficiary, uint128 amount, uint64 duration, uint64 cliff)` - Create vesting

### View Functions
- `name()` - Returns "CTG One"
- `symbol()` - Returns "CTG"
- `decimals()` - Returns 18
- `totalSupply()` - Returns current supply
- `balanceOf(address account)` - Get balance
- `balanceOfAt(address account, uint256 snapshotId)` - Historical balance
- `paused()` - Returns pause status
- `feesEnabled()` - Returns fee status
- `calculateFee(uint256 amount)` - Calculate transfer fee
- `getCurrentSnapshotId()` - Get latest snapshot ID
- `blacklisted(address account)` - Check blacklist status
- `whitelisted(address account)` - Check whitelist status

## 🔗 Adding to MetaMask

After deployment, add the token to MetaMask:

1. Open MetaMask
2. Select Polygon network (or Mumbai for testnet)
3. Click "Import tokens"
4. Paste contract address
5. Symbol (CTG) and decimals (18) should auto-fill

## 📞 Support & Resources

### Documentation
- [V3 Implementation Summary](../V3_IMPLEMENTATION_SUMMARY.md) - Complete V3 details
- [SDK Documentation](../sdk/README.md) - TypeScript SDK guide
- [Deployment Guide](../scripts/deploy-v3.js) - Deployment instructions
- [Test Suite](../test/CTGOneV3.test.js) - Comprehensive tests

### Project Resources
- **Token**: CTG One (v3.0)
- **Network**: Polygon PoS
- **Whitepaper**: v2.0 (see documentation)
- **Governance**: v1.0 (see documentation)

### Developer Tools
- **SDK**: `@ctg/ctg-one-sdk`
- **Subgraph**: The Graph integration
- **Analytics**: Dune dashboard queries
- **CI/CD**: GitHub Actions pipeline

### Links
- Contract on PolygonScan: [View Contract](https://amoy.polygonscan.com/address/0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB)
- GitHub Repository: CTG One PoC
- Documentation: See `/documentation` folder

## ⚠️ Disclaimer

This is an **Enterprise-Grade Implementation v3.0** with advanced features.

- **Not financial advice** - Do your own research
- **Utility token** - Not a security
- **No guaranteed returns** - Use at your own risk
- **Testing required** - Thorough testing before mainnet
- **Security audit recommended** - Professional audit before production
- **UUPS Upgradeable** - Can be upgraded with proper authorization

### Security Considerations
- Always use multi-sig for owner role
- Test all features thoroughly on testnet
- Conduct professional security audit
- Monitor contract activity
- Have emergency response plan
- Keep private keys secure

## 🎯 Next Steps

1. ✅ **Install Dependencies** - `npm install`
2. ✅ **Run Tests** - `npm run test:v3`
3. ✅ **Deploy to Testnet** - `npm run deploy:amoy:v3`
4. ⏳ **Security Audit** - Professional review
5. ⏳ **Community Testing** - Beta program
6. ⏳ **Mainnet Deployment** - Production ready
7. ⏳ **Integration** - DEX, wallets, explorers
8. ⏳ **Marketing Launch** - Token distribution

## 📄 License

MIT License - See LICENSE file for details

---

**CTG One v3.0 - Built with ❤️ for the CTG Ecosystem in Cartagena, Colombia**

*Empowering the digital economy with advanced blockchain technology*

*"Un ecosistema, una moneda, un futuro digital"*
