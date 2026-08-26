# CTG Token — Polygon Ecosystem

CTG Token is the blockchain layer of the CTG ecosystem, built around an ERC-20 token on Polygon and supporting experimental modules for rewards, bookings, staking, accounting, governance, indexing, and Web3 integrations.

> **Production safety notice**
>
> The production token already exists on Polygon PoS and has holders. Repository code, testnet deployments, experimental contracts, and production state must therefore be treated as separate concerns. **Do not deploy a new token or execute a Mainnet upgrade solely because a newer contract exists in this repository.** Any Mainnet action must first verify the live proxy/implementation, storage layout, privileged roles, deployment history, and upgrade path.
# CTG One - Tourism Ecosystem on Polygon

A comprehensive blockchain solution for the travel and tourism industry
featuring loyalty rewards, booking management, staking benefits, and
multi-currency accounting.

## CTG TOKEN — NETWORK STATUS

This section is the entry point for "what's real" in this repository.
Full detail and provenance for every address below lives in
[`deployments/`](./deployments/) — treat that directory as the source of
truth and this table as a summary of it, not the other way around.

### PRODUCTION — Polygon PoS Mainnet (chain ID 137)

| | |
|---|---|
| Token | CTG One (CTG) |
| Canonical address | `0xe4200d6beD0DB8E720Cbb840c572182676515132` |
| Verified (read-only, on-chain) | name, symbol, decimals (18), totalSupply (15,980,000,000 CTG), paused (false) |
| **Not yet verified** | which contract in `contracts/` (if any) this corresponds to, deployer, deployment block, admin/owner, upgrade history |

**Important:** the bytecode at this address does not match OpenZeppelin's
standard proxy bytecode and does not cleanly resolve to any `.sol` file
currently in this repo. Do not assume `CTGOneV3` or any other local
contract is "the" production implementation — see
[`deployments/polygon-mainnet.json`](./deployments/polygon-mainnet.json)
for exactly what was and wasn't confirmed, and how to confirm the rest.
This repository is working toward being the reliable technical source for
this existing asset — it is not the place a new mainnet deployment should
come from.

### TESTNET — Polygon Amoy (chain ID 80002)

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
None of these are the production token. See
[`deployments/polygon-amoy.json`](./deployments/polygon-amoy.json).

### EXPERIMENTAL — not deployed anywhere

- `contracts/experimental/CTGOneV3Optimized.sol` — gas-optimization
  prototype, not referenced by any deploy script or test. See
  `contracts/experimental/README.md`.

## CI/CD safety

There is **no automatic mainnet (or testnet) deployment in this
repository's CI.** `.github/workflows/ci-cd.yml` runs lint/compile/test/
coverage/Slither only. `.github/workflows/mainnet-release.yml` is
`workflow_dispatch`-only and runs compile/test/Slither as a readiness
check — it does not call any deploy or upgrade script. Any real mainnet
action is a separate, manual, human-approved procedure. See
`docs/audit/` for the full remediation record.

## Key Features (ecosystem contracts, testnet)

### Loyalty Rewards
- 5 membership tiers (Bronze → Diamond)
- 1-3% cashback rates
- Points system & referral bonuses

### Booking Management
- Secure escrow system
- 4 refund policies (Strict → Super Flexible)
- 2.5% platform commission

### Staking System
- 7 pool types (Standard → Partnership)
- 5-15% APY with travel benefits
- Lounge access, upgrades, priority check-in

### Accounting
- 15 currency pairs (fiat + crypto)
- Automatic transaction tracking
- Tax reporting & FIFO cost basis

Claims above describe designed/implemented functionality in this repo's
contracts, tested on Polygon Amoy — they are not claims about the
production mainnet token pending the verification described above.

## Quick Start

```bash
# Install dependencies
npm ci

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
# Deploy to Amoy (local key, not from CI)
npm run deploy:amoy
```

## Documentation

- [`deployments/`](./deployments/) — canonical address registry (start here)
- [`docs/audit/`](./docs/audit/) — remediation findings, baseline, mainnet
  readiness checklist
- [`docs/security/`](./docs/security/) — privileged roles, governance model
- `/documentation-archive`, `/documentation` — historical reports and
  project summaries; treat anything there as historical context, not
  current production status, unless cross-checked against `deployments/`.

## License

This repository contains blockchain software and experimental protocol components. Documentation of token supply, APY, market price, valuation, rewards, or other economic metrics must not be interpreted as a guarantee of liquidity, return, market value, or future performance.
