const fs = require('fs');
const path = require('path');

/**
 * Auto-generate comprehensive documentation from contract NatSpec comments
 * and project structure
 */
async function generateDocs() {
  console.log('📚 Generating Project Documentation...\n');

  const docs = {
    title: 'CTG One V3 - Complete Documentation',
    generated: new Date().toISOString(),
    sections: []
  };

  // Section 1: Overview
  docs.sections.push({
    title: 'Project Overview',
    content: generateOverview()
  });

  // Section 2: Architecture
  docs.sections.push({
    title: 'Architecture',
    content: generateArchitecture()
  });

  // Section 3: Smart Contracts
  docs.sections.push({
    title: 'Smart Contracts',
    content: await generateContractDocs()
  });

  // Section 4: Security
  docs.sections.push({
    title: 'Security Features',
    content: generateSecurityDocs()
  });

  // Section 5: API Reference
  docs.sections.push({
    title: 'API Reference',
    content: generateAPIReference()
  });

  // Section 6: Testing
  docs.sections.push({
    title: 'Testing Guide',
    content: generateTestingDocs()
  });

  // Section 7: Deployment
  docs.sections.push({
    title: 'Deployment Guide',
    content: generateDeploymentDocs()
  });

  // Generate markdown
  const markdown = generateMarkdown(docs);

  // Save to file
  const outputPath = path.join(__dirname, '../documentation/AUTO_GENERATED_DOCS.md');
  fs.writeFileSync(outputPath, markdown);

  console.log('✅ Documentation generated:', outputPath);
  console.log('📊 Total sections:', docs.sections.length);
  console.log('📄 Total length:', markdown.length, 'characters\n');

  return outputPath;
}

function generateOverview() {
  return `
## CTG One V3 Token

Advanced ERC-20 token implementation with enterprise features:

- **Total Supply**: 15,980,000,000 CTG
- **Decimals**: 18
- **Network**: Polygon PoS (Mainnet: 137, Testnet Amoy: 80002)
- **Standards**: ERC-20, EIP-2612 (Permit), ERC-2771 (Meta-transactions)

### Key Features

1. **Gas Optimized**: Custom errors, packed storage, batch operations
2. **Upgradeable**: UUPS proxy pattern with 48-hour timelock
3. **Advanced Token Features**: Fees, vesting, snapshots, anti-whale
4. **Security**: Role-based access control, pausable, blacklist/whitelist
5. **Developer Tools**: TypeScript SDK, React components, The Graph subgraph

### Quick Start

\`\`\`bash
# Install dependencies
npm install

# Run tests
npm run test:v3

# Deploy to testnet
npm run deploy:amoy:v3

# Interact with contract
npm run interact:v3
\`\`\`
`;
}

function generateArchitecture() {
  return `
## System Architecture

### Contract Hierarchy

\`\`\`
CTGOneV3
├── Initializable (OpenZeppelin)
├── ERC20Upgradeable
│   └── IERC20
├── ERC20BurnableUpgradeable
├── ERC20PausableUpgradeable
├── ERC20SnapshotUpgradeable
├── AccessControlUpgradeable
│   └── IAccessControl
└── UUPSUpgradeable
    └── ERC1967Upgrade
\`\`\`

### Governance Architecture

\`\`\`
Multi-sig Wallet (Gnosis Safe)
    ↓
TimelockController (48h delay)
    ↓
CTGOneV3 Proxy
    ↓
CTGOneV3 Implementation
\`\`\`

### Storage Layout

Optimized for gas efficiency using packed storage:

\`\`\`solidity
// Slot 1: Fee configuration (256 bits)
uint96 transferFeePercentage;  // 96 bits
address feeRecipient;           // 160 bits

// Slot 2: Limits (256 bits)
uint128 maxTransactionAmount;   // 128 bits
uint128 maxWalletAmount;        // 128 bits

// Slot 3: Flags
bool feesEnabled;
bool antiWhaleEnabled;
bool blacklistEnabled;
\`\`\`

### Event Flow

\`\`\`
User Action
    ↓
Frontend (React Widget)
    ↓
MetaMask/Web3 Wallet
    ↓
Polygon RPC
    ↓
CTGOneV3 Contract
    ↓
Event Emitted
    ↓
┌─────────────┬──────────────┬─────────────┐
│   Subgraph  │   Defender   │  Frontend   │
│  (Indexing) │ (Monitoring) │   (Update)  │
└─────────────┴──────────────┴─────────────┘
\`\`\`
`;
}

async function generateContractDocs() {
  const contractPath = path.join(__dirname, '../contracts/CTGOneV3.sol');
  const content = fs.readFileSync(contractPath, 'utf8');

  // Extract functions
  const functionRegex = /function\s+(\w+)\s*\([^)]*\)\s*(public|external|internal|private)?\s*(view|pure)?\s*(returns\s*\([^)]*\))?/g;
  const functions = [];
  let match;

  while ((match = functionRegex.exec(content)) !== null) {
    functions.push({
      name: match[1],
      visibility: match[2] || 'public',
      modifier: match[3] || '',
      returns: match[4] || ''
    });
  }

  return `
## CTGOneV3.sol

Main token contract with all features.

### State Variables

- \`transferFeePercentage\`: Fee percentage in basis points (0-1000 = 0-10%)
- \`feeRecipient\`: Address receiving collected fees
- \`maxTransactionAmount\`: Maximum tokens per transaction (anti-whale)
- \`maxWalletAmount\`: Maximum tokens per wallet (anti-whale)
- \`feesEnabled\`: Toggle for fee collection
- \`antiWhaleEnabled\`: Toggle for transaction limits
- \`blacklistEnabled\`: Toggle for blacklist feature

### Public Functions

${functions.filter(f => f.visibility === 'public' || f.visibility === 'external').map(f => 
  `#### \`${f.name}()\`\n- Visibility: ${f.visibility}\n- Modifier: ${f.modifier || 'none'}\n- Returns: ${f.returns || 'none'}\n`
).join('\n')}

### Events

- \`Transfer(address from, address to, uint256 value)\`
- \`FeesCollected(address from, address to, uint256 fee)\`
- \`TokensReleased(address beneficiary, uint256 amount)\`
- \`VestingScheduleCreated(address beneficiary, uint128 amount, uint64 duration)\`
- \`SnapshotCreated(uint256 snapshotId)\`
- \`AccountBlacklisted(address account, bool status)\`
- \`AccountWhitelisted(address account, bool status)\`

### Custom Errors

- \`InvalidAddress()\`: Zero address provided
- \`InsufficientBalance()\`: Not enough tokens
- \`TransferAmountExceedsMax()\`: Anti-whale limit exceeded
- \`AccountBlacklisted()\`: Address is blacklisted
- \`VestingNotStarted()\`: Vesting cliff not reached
- \`NoTokensToRelease()\`: No vested tokens available
- \`FeeExceedsMax()\`: Fee percentage too high
- \`ArrayLengthMismatch()\`: Batch operation arrays different lengths
`;
}

function generateSecurityDocs() {
  return `
## Security Architecture

### Access Control (RBAC)

\`\`\`solidity
DEFAULT_ADMIN_ROLE  // Full control, can grant/revoke all roles
PAUSER_ROLE         // Can pause/unpause contract
SNAPSHOT_ROLE       // Can create snapshots
UPGRADER_ROLE       // Can upgrade implementation
FEE_MANAGER_ROLE    // Can modify fee settings
\`\`\`

### Timelock Governance

All admin actions require 48-hour delay:

1. **Propose**: Submit operation to timelock
2. **Wait**: 48-hour community review period
3. **Execute**: Complete operation after delay

### Multi-sig Requirement

Critical operations require multiple signatures:

- Minimum 2-of-3 for testnet
- Minimum 3-of-5 recommended for mainnet

### Emergency Procedures

#### Pause Contract
\`\`\`javascript
// Via Defender Autotask (automated)
// OR via Timelock (48h delay)
await timelock.schedule(
  ctgToken.address,
  0,
  ctgToken.interface.encodeFunctionData("pause"),
  ethers.ZeroHash,
  salt,
  48 * 60 * 60
);
\`\`\`

#### Blacklist Malicious Address
\`\`\`javascript
await ctgToken.setBlacklist(maliciousAddress, true);
\`\`\`

### Security Monitoring

- **OpenZeppelin Defender**: Real-time transaction monitoring
- **Slither**: Static analysis in CI/CD
- **Foundry Fuzz Tests**: Property-based testing
- **Formal Verification**: Certora (recommended)

### Audit Status

- [ ] Internal security review
- [ ] External security audit (recommended: CertiK, OpenZeppelin, Trail of Bits)
- [ ] Bug bounty program (recommended: Immunefi)
`;
}

function generateAPIReference() {
  return `
## SDK API Reference

### Installation

\`\`\`bash
npm install @ctg-ecosystem/ctg-one-sdk
\`\`\`

### Initialization

\`\`\`typescript
import { CTGOneSDK } from '@ctg-ecosystem/ctg-one-sdk';
import { ethers } from 'ethers';

const provider = new ethers.BrowserProvider(window.ethereum);
const signer = await provider.getSigner();

const sdk = new CTGOneSDK({
  contractAddress: '0x...',
  provider: signer,
  chainId: 137
});
\`\`\`

### Token Information

\`\`\`typescript
// Get token details
const info = await sdk.getTokenInfo();
// { name, symbol, decimals, totalSupply, paused }

// Get balance
const balance = await sdk.balanceOf(address);
const formatted = await sdk.getFormattedBalance(address);
\`\`\`

### Transfers

\`\`\`typescript
// Single transfer
const tx = await sdk.transfer(toAddress, amount);
await tx.wait();

// Batch transfer
const recipients = ['0x...', '0x...'];
const amounts = [ethers.parseEther('100'), ethers.parseEther('200')];
const batchTx = await sdk.batchTransfer(recipients, amounts);
\`\`\`

### Fees

\`\`\`typescript
// Get fee info
const feeInfo = await sdk.getFeeInfo();
// { enabled, percentage, calculate: Function }

// Calculate fee for amount
const fee = await feeInfo.calculate(ethers.parseEther('1000'));
\`\`\`

### Vesting

\`\`\`typescript
// Get vesting info
const vestingInfo = await sdk.getVestingInfo(beneficiary);
// { totalAmount, releasedAmount, releasableAmount }

// Release vested tokens
const releaseTx = await sdk.releaseVestedTokens();
\`\`\`

### Snapshots

\`\`\`typescript
// Get current snapshot ID
const snapshotId = await sdk.getCurrentSnapshotId();

// Get historical balance
const historicalBalance = await sdk.balanceOfAt(address, snapshotId);
\`\`\`

### Event Listeners

\`\`\`typescript
// Listen for transfers
sdk.onTransfer((from, to, value) => {
  console.log(\`Transfer: \${ethers.formatEther(value)} CTG\`);
});

// Listen for fees
sdk.onFeesCollected((from, to, fee) => {
  console.log(\`Fee collected: \${ethers.formatEther(fee)} CTG\`);
});
\`\`\`
`;
}

function generateTestingDocs() {
  return `
## Testing Guide

### Test Coverage

- **90+ tests** across all features
- **100% line coverage** target
- **Fuzz testing** with Foundry
- **Invariant testing** for critical properties

### Running Tests

\`\`\`bash
# Hardhat tests
npm run test:v3

# With coverage
npm run test:coverage

# With gas reporting
npm run test:gas

# Foundry fuzz tests
npm run foundry:fuzz

# All foundry tests
forge test -vvv
\`\`\`

### Test Categories

1. **Deployment Tests**: Initial state verification
2. **Transfer Tests**: Standard and batch transfers
3. **Fee Tests**: Fee calculation and collection
4. **Vesting Tests**: Schedule creation and release
5. **Anti-Whale Tests**: Transaction limit enforcement
6. **Blacklist Tests**: Access control verification
7. **Snapshot Tests**: Historical balance queries
8. **Upgrade Tests**: UUPS upgrade mechanism
9. **Gas Tests**: Gas optimization benchmarks
10. **Fuzz Tests**: Property-based testing with random inputs

### Writing New Tests

\`\`\`javascript
describe("My New Feature", function () {
  let ctgToken, owner, user1;

  beforeEach(async function () {
    [owner, user1] = await ethers.getSigners();
    const CTGOneV3 = await ethers.getContractFactory("CTGOneV3");
    ctgToken = await upgrades.deployProxy(CTGOneV3, [owner.address]);
  });

  it("Should do something", async function () {
    // Your test here
    expect(await ctgToken.balanceOf(owner.address)).to.be.gt(0);
  });
});
\`\`\`
`;
}

function generateDeploymentDocs() {
  return `
## Deployment Guide

### Prerequisites

1. Node.js v18+
2. Polygon RPC endpoint
3. Private key with MATIC for gas
4. Polygonscan API key (for verification)

### Environment Setup

\`\`\`.env
# RPC Endpoints
POLYGON_RPC_URL=https://polygon-rpc.com
AMOY_RPC_URL=https://rpc-amoy.polygon.technology

# Deployment
PRIVATE_KEY=your_private_key_here

# Verification
POLYGONSCAN_API_KEY=your_api_key_here

# Defender (optional)
DEFENDER_API_KEY=your_defender_key
DEFENDER_API_SECRET=your_defender_secret
\`\`\`

### Testnet Deployment

\`\`\`bash
# Deploy to Amoy testnet
npm run deploy:amoy:v3

# Verify contract
npm run verify:amoy -- PROXY_ADDRESS

# Interact with contract
npm run interact:v3
\`\`\`

### Mainnet Deployment (with Governance)

\`\`\`bash
# 1. Deploy with timelock governance
npm run deploy:governance

# Output:
# - Timelock: 0x...
# - Proxy: 0x...
# - Implementation: 0x...

# 2. Set up Defender monitoring
npm run defender:setup

# 3. Test all features on testnet first!
\`\`\`

### Post-Deployment Checklist

- [ ] Verify contract on Polygonscan
- [ ] Transfer ownership to multi-sig
- [ ] Set up OpenZeppelin Defender
- [ ] Configure The Graph subgraph
- [ ] Create Dune Analytics dashboards
- [ ] Update frontend with contract address
- [ ] Announce deployment to community
- [ ] Monitor for 48 hours
- [ ] Schedule security audit
`;
}

function generateMarkdown(docs) {
  let md = `# ${docs.title}\n\n`;
  md += `*Auto-generated: ${docs.generated}*\n\n`;
  md += `---\n\n`;

  md += `## Table of Contents\n\n`;
  docs.sections.forEach((section, i) => {
    md += `${i + 1}. [${section.title}](#${section.title.toLowerCase().replace(/\s+/g, '-')})\n`;
  });
  md += `\n---\n\n`;

  docs.sections.forEach(section => {
    md += `# ${section.title}\n\n`;
    md += section.content;
    md += `\n\n---\n\n`;
  });

  return md;
}

// Run if called directly
if (require.main === module) {
  generateDocs()
    .then(() => process.exit(0))
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { generateDocs };
