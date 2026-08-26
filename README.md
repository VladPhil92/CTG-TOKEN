# CTG Token — Polygon Ecosystem

CTG Token is the blockchain layer of the CTG ecosystem, built around an ERC-20 token on Polygon and supporting experimental modules for rewards, bookings, staking, accounting, governance, indexing, and Web3 integrations.

> **Production safety notice**
>
> The production token already exists on Polygon PoS and has holders. Repository code, testnet deployments, experimental contracts, and production state must therefore be treated as separate concerns. **Do not deploy a new token or execute a Mainnet upgrade solely because a newer contract exists in this repository.** Any Mainnet action must first verify the live proxy/implementation, storage layout, privileged roles, deployment history, and upgrade path.

---

## Network Status

### Production — Polygon PoS Mainnet

| Property | Value |
| --- | --- |
| Network | Polygon PoS |
| Chain ID | `137` |
| Token | CTG One |
| Symbol | `CTG` |
| Canonical token address | `0xe4200d6beD0DB8E720Cbb840c572182676515132` |
| Nominal project supply | `15,980,000,000 CTG` |
| DEX | QuickSwap V2 |
| Production implementation | **Pending independent on-chain verification** |
| Proxy / upgrade history | **Pending independent on-chain verification** |
| Privileged roles | **Pending independent on-chain verification** |

The address above is the canonical production token address currently used by the project. The repository must not assume that `CTGOne.sol`, `CTGOneV3.sol`, or any other local source file is the exact deployed implementation until the live bytecode and ERC-1967/UUPS state are reconstructed and verified.

### Testnet — Polygon Amoy

The repository contains historical and current testnet deployments on Polygon Amoy (`chainId 80002`). These addresses are **not production addresses**.

| Contract | Amoy address |
| --- | --- |
| CTGOneV3 | `0xDf2d28728f4a9bB32A9edeF5f6b590d2654c3f6f` |
| CTGRewards | `0x073f528e64CcD4672BfFBAEfa1E2D55793c42474` |
| CTGBooking | `0x31424E1348d9b3BddBc67a44Ed050D458e0e91d8` |
| CTGStaking | `0x0F7acadfd28883DE6618Cd2b1585bAF7809ebF75` |
| CTGAccounting | `0x792cee38F41EA2FC2cff87c2b91FdD9D36122981` |

Older Amoy/Mumbai addresses may still appear in archived documentation or legacy frontend/subgraph configuration. They must not be treated as canonical without verification.

### Experimental / Under Remediation

The following areas are considered experimental or under security remediation until their current implementations, tests, and deployment status have been validated:

- `CTGOneV3` upgradeable token features
- `CTGOneV3Optimized`
- staking economics and reward reserve accounting
- rewards/cashback authorization and idempotency
- booking escrow and split-booking paths
- accounting/oracle integration
- governance and timelock deployment scripts
- frontend network configuration
- subgraph Mainnet indexing

**Experimental code is not evidence of a Mainnet deployment.**

---

## Mainnet Change Policy

Mainnet continuity takes priority over feature velocity.

The repository follows these principles:

1. **Preserve the existing production token and holders.**
2. **Verify on-chain state before assuming source-code equivalence.**
3. **Never auto-deploy Mainnet from a push to `main`.**
4. **Use Pull Requests, tests, security analysis, and human approval for production changes.**
5. **Treat upgrades as upgrades of a verified existing proxy, never as an implicit `deployProxy()` replacement.**
6. **Never use invented price, oracle, liquidity, ownership, role, or deployment data.**
7. **No Mainnet transaction should be executed as part of repository cleanup or documentation work.**

A future production upgrade must require, at minimum:

- canonical proxy verification;
- implementation address verification;
- deployment and upgrade history reconstruction;
- storage-layout compatibility checks;
- privileged-role verification;
- full unit/integration/security test pass;
- static analysis;
- explicit human review;
- controlled governance procedure.

---

## Architecture

The repository contains the following major components:

```text
CTG-TOKEN/
├── contracts/              Solidity contracts
├── scripts/                Deployment, interaction and upgrade tooling
├── test/                   Hardhat tests
├── frontend/               Web3 frontend prototypes/integrations
├── subgraph/               The Graph indexing configuration
├── defender/               OpenZeppelin Defender-related tooling
├── dune-analytics/         Analytics resources
├── sdk/                    SDK/integration resources
├── docs/                   Current technical documentation
├── audit-documentation/    Audit-related material
└── documentation-archive/  Historical documentation
```

Historical documents are useful for provenance but do **not** override the current production registry or live on-chain state.

---

## Smart Contracts

### Token contracts

- `CTGOne.sol` — non-upgradeable ERC-20 base implementation.
- `CTGOneV3.sol` — UUPS-upgradeable token implementation with administrative controls and additional token-management features.
- `CTGOneV3Optimized.sol` — experimental optimization work; **must not be considered production-ready unless separately remediated and audited**.

### Ecosystem contracts

- `CTGRewards.sol` — loyalty, points, referrals, and cashback logic.
- `CTGBooking.sol` — booking and escrow functionality.
- `CTGStaking.sol` — CTG staking and reward logic.
- `CTGAccounting.sol` — transaction/accounting integration layer.
- governance contracts/scripts — role, timelock, and upgrade-management prototypes.

These modules are undergoing security hardening. Their presence in the repository does not imply that they are active in Polygon Mainnet.

---

## Security Status

A professional repository audit identified areas requiring remediation before this codebase can be treated as a fully hardened production source of truth.

Current priorities include:

- eliminating automatic Mainnet deployment paths;
- establishing a canonical deployment registry;
- reconstructing the live Mainnet proxy/implementation relationship;
- validating UUPS storage compatibility and authorization;
- quarantining unsafe experimental assembly/storage optimizations;
- separating staking principal from reward reserves;
- hardening accounting record authorization and oracle failure behavior;
- repairing booking self-call/reentrancy paths;
- making rewards settlement-backed and idempotent;
- replacing single-EOA "multisig" assumptions with real governance architecture;
- aligning frontend, scripts, subgraph, documentation, and ABI data with verified deployments.

Until those controls are complete, the appropriate status is:

> **MAINNET HARDENING REQUIRED**

This does **not** mean the existing CTG balances are invalid. It means the repository and auxiliary protocol modules require further hardening before they should control or modify the production asset.

---

## Price and Wallet Display

A wallet balance and a fiat valuation are different data sources.

CTG may remain present in a wallet even when a wallet interface does not display a USD value. Fiat display depends on external token metadata, market indexing, recognized price providers, and sufficient market/liquidity data.

Therefore:

- missing fiat valuation must **not** be interpreted as a zero token balance;
- no contract, frontend, or accounting module may fall back to an invented `$1/CTG` price;
- DEX spot price from a very small liquidity pool must not be represented as realizable market capitalization;
- wash trading or artificial price manipulation is not an acceptable indexing strategy.

The target price-discovery path is based on verifiable market infrastructure and metadata rather than a hardcoded wallet price.

---

## Local Development

### Requirements

- Node.js compatible with the current Hardhat toolchain
- npm
- Git

Optional security/development tooling includes Foundry and Slither.

### Install

```bash
npm ci
```

### Compile

```bash
npm run compile
```

### Run tests

```bash
npm test
```

### Coverage

```bash
npm run test:coverage
```

### Foundry tests

```bash
npm run foundry:test
```

### Lint

```bash
npm run lint
```

---

## Testnet Deployment

Polygon Amoy is the intended environment for development deployment and destructive testing.

```bash
npm run deploy:amoy
```

or, for the V3 testnet flow:

```bash
npm run deploy:amoy:v3
```

Before using any deployment script, inspect its target network and behavior.

### Mainnet warning

The repository currently contains legacy Mainnet-related npm/scripts such as `deploy:polygon` and upgrade tooling. **Do not run them until the remediation work explicitly validates and replaces the Mainnet release procedure.**

Production deployment/upgrades must not be performed as part of routine development.

---

## Configuration and Secrets

Secrets must be supplied through environment variables or an approved secret manager and must never be committed.

Examples include:

- private keys;
- mnemonics;
- RPC credentials;
- explorer API keys;
- GitHub credentials;
- governance/signing secrets.

Use `.env.example` only for variable names and safe placeholders.

---

## Development Workflow

Expected workflow:

```text
feature / remediation branch
        ↓
Pull Request
        ↓
lint
        ↓
compile
        ↓
unit + integration tests
        ↓
security / invariant tests
        ↓
coverage + static analysis
        ↓
human review
        ↓
merge
```

A normal merge must **not** trigger a Mainnet token deployment.

---

## Repository Documentation

Documentation is being reorganized around four categories:

- **Architecture** — protocol and module design.
- **Deployments** — verified network-specific addresses and provenance.
- **Security** — privileged roles, governance, audit findings, and threat model.
- **Operations** — CI/CD, release process, incident handling, and Mainnet procedures.

The `documentation-archive/` directory contains historical project material and should be interpreted as historical unless explicitly promoted into current documentation.

---

## Production Source of Truth

The long-term source of truth should be machine-readable deployment manifests, for example:

```text
deployments/
├── polygon-mainnet.json
└── polygon-amoy.json
```

The Mainnet manifest must ultimately contain verified values for:

- chain ID;
- canonical token address;
- proxy standard;
- implementation address;
- deployment transaction and block;
- deployer;
- owner/admin;
- AccessControl roles;
- QuickSwap pair;
- quote token;
- LP ownership/governance;
- verification status.

Unknown values must remain `null` or explicitly marked `unverified`; they must never be guessed.

---

## Current Remediation Roadmap

### P0 — Operational safety

- disable automatic Mainnet deployment;
- protect `main`;
- establish the canonical production registry;
- quarantine unsafe experimental code.

### P1 — On-chain reconstruction

- identify proxy and implementation;
- reconstruct deployment/upgrade history;
- verify owner and privileged roles;
- reconstruct QuickSwap V2 pair and liquidity state read-only.

### P2 — Contract hardening

- staking;
- accounting;
- rewards;
- booking;
- UUPS/storage safety;
- adversarial and invariant testing.

### P3 — Governance and delivery

- real Safe multisig architecture;
- timelock policy;
- protected GitHub workflow;
- explicit manual Mainnet release procedure.

### P4 — Market infrastructure

- explorer/source verification;
- frontend network alignment;
- subgraph alignment;
- DEX/indexer metadata;
- recognized market-data provider integration.

---

## License

MIT License.

---

## Disclaimer

This repository contains blockchain software and experimental protocol components. Documentation of token supply, APY, market price, valuation, rewards, or other economic metrics must not be interpreted as a guarantee of liquidity, return, market value, or future performance.
