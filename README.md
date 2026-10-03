# CTG Token — Polygon Ecosystem

CTG Token is the blockchain layer of the CTG ecosystem. The canonical CTG One token is live on Polygon PoS and the repository contains the token implementation plus supporting rewards, booking, staking, accounting, governance, indexing, Web3 and security tooling.

> **Production safety rule**
>
> CTG One already exists on Polygon PoS and has holders. Development work must preserve that asset. Never deploy a replacement token or submit a mainnet upgrade simply because newer source exists in this repository. Every production change must start from the canonical deployment registry and pass provenance, storage-layout, authorization and governance checks.

## Canonical production state

Source of truth: [`deployments/polygon-mainnet.json`](./deployments/polygon-mainnet.json).

| Property | Canonical value |
| --- | --- |
| Network | Polygon PoS |
| Chain ID | `137` |
| Gas token | `POL` |
| Token | CTG One (`CTG`) |
| Decimals | `18` |
| Total supply | `15,980,000,000 CTG` |
| Canonical proxy | `0xe4200d6beD0DB8E720Cbb840c572182676515132` |
| Proxy standard | OpenZeppelin `ERC1967Proxy` |
| Live implementation | `0xa8cf58cc55f8bf24f81c1c45b3c65bac82e1bef2` |
| Production source | `contracts/CTGOneV3.sol` |
| Source equivalence | Exact byte-for-byte verified-source match |
| Deployment block | `82906828` |
| Deployment date | `2026-02-12T22:01:19Z` |
| Paused | `false` at last canonical verification |

The registry supersedes an older repository conclusion that described the proxy as non-standard. That conclusion resulted from a malformed 63-character transcription of the EIP-1967 implementation slot. The corrected 64-character slot, explorer metadata and independent storage reads all resolve the implementation above; the verified implementation source was then diffed against `contracts/CTGOneV3.sol` with zero differences.

### Live ecosystem proxies

The current registry records five OpenZeppelin ERC1967 proxies:

| Contract | Proxy | Implementation status |
| --- | --- | --- |
| CTGOneV3 | `0xe4200d6beD0DB8E720Cbb840c572182676515132` | exact repo source match |
| CTGAccounting | `0xfc65eacf3d1226bae2eef82eed3981061f332d1b` | known pre-fix live implementation |
| CTGRewards | `0x2a44d82c3c6cda9859039498669a803e544f0148` | live source baseline still required before H6 remediation |
| CTGStaking | `0x53c6549cc822cfbd1dc7e31119f78fce13bd75b8` | implementation differs from repo history; provenance required before H7 |
| CTGBooking | `0x8a1190f69b2b232881bf94500b6d12023faded4f` | implementation differs from repo history |

Do not infer that the whole live ecosystem equals one historical Git commit. Provenance is contract-specific.

## Governance status

The canonical TimelockController is:

`0x716c59fc3243085cb2cb44deb07772f2f9ed336c`

`DEFAULT_ADMIN_ROLE` has been migrated to the timelock on all five canonical proxies. `UPGRADER_ROLE`, however, remains on the deployer EOA for all five proxies, and the token also retains deployer-held operational roles. The target architecture remains Safe N-of-M → Timelock → protocol roles.

Mainnet governance work is therefore treated as a controlled convergence project, not as routine deployment automation.

## Network model

Development now uses the following network hierarchy:

| Environment | Chain ID | Purpose |
| --- | ---: | --- |
| Hardhat / Foundry local | local | deterministic unit, fuzz and invariant testing |
| Polygon Amoy | `80002` | testnet integration and destructive testing |
| Polygon PoS | `137` | canonical production network |

Mumbai is retired from active configuration. The repository rejects known deprecated Polygon RPC hosts and uses current Polygon-compatible provider defaults. Mainnet signing is disabled unless the operator deliberately sets `CTG_MAINNET_SIGNING_ENABLED=true` and supplies a key.

Useful read-only diagnostics:

```bash
npm run network:doctor
npm run network:polygon
npm run network:amoy
npm run mainnet:provenance
```

`network:*` and `mainnet:provenance` must remain transaction-free.

## Toolchain architecture

### Canonical production lane — Hardhat 2

The root project remains on the validated Hardhat 2 + OpenZeppelin Upgrades 3 generation while live UUPS compatibility is being preserved.

This is intentional. A production-toolchain major migration must not be conflated with a live contract-library or storage-layout migration.

Root commands include:

```bash
npm ci
npm run compile
npm test
npm run validate:token-remediation
npm run foundry:test
npm run assurance:local
```

`npm run assurance:local` performs the principal repository checks without requiring GitHub Actions. When Actions is unavailable because of billing/quota/runner conditions, `npm run certify:manual` generates a reproducible JSON evidence bundle from a clean local checkout. See [`docs/MANUAL_CERTIFICATION.md`](./docs/MANUAL_CERTIFICATION.md).

### Compatibility lane — Hardhat 3

[`toolchains/hardhat3/`](./toolchains/hardhat3/) is an isolated Hardhat 3 migration lane. It is not a production deployment path.

Pinned compatibility stack:

- Hardhat `3.15.0`
- `@nomicfoundation/hardhat-toolbox-mocha-ethers` `3.0.7`
- `@nomicfoundation/hardhat-ethers` `4.0.15`
- OpenZeppelin Hardhat Upgrades `4.1.0`
- OpenZeppelin Contracts / Contracts Upgradeable `5.4.0`
- ethers `6.17.0`
- Node.js `>=22.10.0 <25`

The lane:

- is ESM-based;
- uses an in-memory EDR simulated network only;
- contains no Polygon RPC configuration;
- contains no `PRIVATE_KEY` or mainnet signer;
- mirrors the root Solidity sources byte-for-byte;
- fingerprints the source mirror with SHA-256;
- uses the explicit Hardhat 3 OpenZeppelin API `upgrades(hre, connection)`;
- deploys only fresh local UUPS proxies in its smoke tests.

Commands:

```bash
npm run hardhat3:preflight
npm run hardhat3:install
npm run hardhat3:build
npm run hardhat3:test
npm run hardhat3:check
```

A root-toolchain cutover is allowed only after runtime parity, storage-layout validation parity, governance-script migration and reproducible installation are proven.

## Actions budget policy

GitHub Actions is no longer the only continuous-development gate for this private repository. Local/manual certification is an explicit fallback for engineering continuity, while protected production merges and on-chain execution remain independently gated.

`.github/workflows/ci-cd.yml`, the governance evidence workflow and mainnet readiness workflow are manually triggered with `workflow_dispatch`. Routine commits and pull requests do not automatically spend Actions budget.

Dependabot version-update PR generation is disabled with `open-pull-requests-limit: 0`. Dependency modernization is handled as an explicit engineering phase so blockchain runtime, plugin and UUPS compatibility can be reviewed together. Security findings remain a separate concern and should be triaged deliberately.

## Mainnet change policy

Mainnet continuity takes priority over feature velocity.

1. Preserve the canonical token and existing holders.
2. Resolve the proxy and current implementation from the canonical registry before any upgrade work.
3. Verify exact live source or establish an explicit live-source baseline for the target contract.
4. Compare storage layouts before preparing any UUPS candidate.
5. Keep mainnet signing disabled in ordinary development tooling.
6. Never auto-deploy from a push, pull request or dependency update.
7. Run unit, integration, fuzz/invariant, upgrade-safety and static-analysis checks before governance preparation.
8. Produce deterministic calldata/evidence before any Safe/Timelock execution.
9. Keep transaction submission outside automated validation workflows.

## Contract status

### CTGOneV3

`contracts/CTGOneV3.sol` is the verified implementation source for the canonical production token. Any remediation candidate must preserve the verified storage layout and UUPS authorization model.

### CTGAccounting

The live implementation is a known pre-fix build. Repository remediations must not be described as deployed until an explicitly governed upgrade is completed and verified on-chain.

Actions-independent candidate certification is available with:

```bash
npm run accounting:certify:local
# With Polygon fork evidence:
POLYGON_RPC_URL=... RECORDER_ADDRESS=0x... npm run accounting:certify:fork
```

See [`docs/security/ACCOUNTING_LOCAL_CERTIFICATION.md`](./docs/security/ACCOUNTING_LOCAL_CERTIFICATION.md). Candidate certification never deploys or upgrades the Polygon proxy.

### CTGRewards — H6

The unresolved priority is settlement integrity: cashback/points issuance must become booking-linked and idempotent rather than trusting a repeatable partner-reported amount. A verified live source/storage baseline is a prerequisite for preparing the UUPS candidate.

### CTGStaking — H7

The unresolved priority is economic reserve integrity: principal liabilities and reward reserves must be explicitly segregated so reward payouts cannot consume user principal. Because the live implementation differs from repository history, provenance and storage-layout capture are mandatory before remediation.

### CTGBooking

The live implementation already differs from historical repository code and does not reproduce some previously documented booking defects. Treat its canonical live source as authoritative when evaluating future changes.

## Repository architecture

```text
CTG-TOKEN/
├── contracts/                  Solidity protocol contracts
├── deployments/                canonical network/proxy/provenance registry
├── scripts/                    audit, governance, deployment and tooling scripts
├── test/                       Hardhat 2 regression/security tests
├── test/foundry/               Foundry fuzz/property assurance
├── toolchains/hardhat3/        isolated Hardhat 3 compatibility lane
├── frontend/                   Web3 consumer prototype/integration
├── subgraph/                   The Graph indexing configuration
├── sdk/                        integration resources
├── defender/                   Defender-related operational tooling
├── docs/                       current architecture/security/audit documentation
└── documentation-archive/      historical material
```

Historical documentation is provenance, not production truth. When documentation conflicts with `deployments/polygon-mainnet.json`, the machine-readable deployment registry wins.

## Frontend and indexer alignment

The frontend defaults to Polygon PoS and the canonical token proxy. Wallet connection logic performs an EIP-1193 chain check/switch before constructing a signer. Polygon Amoy remains an explicit testnet reference.

The production subgraph targets Polygon using the canonical proxy and deployment start block. Consumer configuration must never invent a separate production token address.

## Local development

Requirements:

- Node.js supported by the root Hardhat 2 stack;
- npm;
- Git;
- optional Foundry for property/fuzz assurance;
- Node.js `>=22.10.0` when executing the isolated Hardhat 3 lane.

Install the canonical root toolchain:

```bash
npm ci
```

Compile and test:

```bash
npm run compile
npm test
```

Run the direct/local assurance suite:

```bash
npm run assurance:local
```

Testnet deployment is deliberately explicit:

```bash
npm run deploy:amoy
# or
npm run deploy:amoy:v3
```

Direct Polygon deployment through the root npm script is intentionally disabled. Production changes must use the governed upgrade procedure for the existing canonical proxy.

## Secrets

Never commit:

- private keys or mnemonics;
- RPC credentials;
- explorer API keys;
- Safe/Defender signing credentials;
- GitHub tokens;
- governance secrets.

Explorer/source capture accepts `ETHERSCAN_API_KEY` or `POLYGONSCAN_API_KEY` through the environment. Mainnet source/provenance operations should remain read-only unless a separately approved governance procedure explicitly requires execution.

## Security roadmap

### Completed / established

- canonical Polygon mainnet registry;
- exact CTGOneV3 implementation/source equivalence;
- ERC-1967 provenance checks;
- read-only mainnet provenance gate;
- production frontend/subgraph alignment;
- deprecated Polygon RPC/Mumbai cleanup;
- manual-only GitHub Actions policy;
- automated Dependabot version PRs disabled;
- local assurance command;
- isolated Hardhat 3 compatibility lane and safety preflight.

### Next security-development sequence

1. Execute and lock the Hardhat 3 lane with a reproducible lane lockfile.
2. Port behavioral and upgrade-layout parity checks to Hardhat 3.
3. Capture verified live source + storage baseline for CTGRewards and CTGStaking.
4. Implement H6 booking-linked/idempotent rewards settlement.
5. Implement H7 segregated staking principal/reward reserves.
6. Extend Foundry invariants around solvency and duplicate settlement prevention.
7. Prepare governed Safe/Timelock upgrade evidence only after all gates pass.

## Market and pricing policy

CTG does not have a project-guaranteed fiat price. Production applications must not hard-code a CTG/USD value or invent a provider mapping. When a reliable market quote is unavailable, products should show the on-chain CTG balance without an artificial fiat valuation.

Current market policy: [`docs/MARKET_HEALTH_POLICY.md`](./docs/MARKET_HEALTH_POLICY.md)  
Supply reconciliation: [`docs/SUPPLY_RECONCILIATION.md`](./docs/SUPPLY_RECONCILIATION.md)  
Public-market readiness gate: [`docs/MARKET_READINESS.md`](./docs/MARKET_READINESS.md)  
Machine-readable market registry: [`deployments/polygon-market.json`](./deployments/polygon-market.json)  
Supply classification authority: [`deployments/polygon-supply-policy.json`](./deployments/polygon-supply-policy.json)

The market registry intentionally fails closed until supply classification, governance/security/compliance evidence, a canonical market, and a market-data authority are all documented. Market or liquidity work must preserve the canonical CTG token and existing holders.

Useful read-only commands:

```bash
npm run market:supply:validate
npm run market:supply:capture -- --out evidence/market/ctg-supply-snapshot.json
npm run market:price:validate
npm run market:price:readiness
POLYGON_RPC_URL=... npm run market:pair:inspect -- --out evidence/market/ctg-market-observation.json
npm run market:readiness
```

MetaMask/price readiness is documented in [`docs/METAMASK_PRICE_READINESS.md`](./docs/METAMASK_PRICE_READINESS.md). The historical QuickSwap reference is kept only as an unverified candidate until the read-only Polygon inspector confirms it. Provider mappings remain null until independently verified.

The supply and market-capture commands load no signer and submit no transaction. `market:readiness` is expected to remain blocked while governance, Accounting remediation, supply reconciliation, canonical market and compliance/security evidence are incomplete.

## Disclaimer

This repository contains blockchain software and experimental protocol components. Token supply, APY, price, rewards, market capitalization or other economic figures in code or documentation are not guarantees of liquidity, value, return or future performance.

## License

MIT License.
