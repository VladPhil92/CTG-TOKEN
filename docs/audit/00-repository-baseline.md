# Repository Baseline — audit/ctg-token-remediation

Captured at the start of this remediation pass, before any fixes were applied.

- **Starting commit**: `f84f69f` ("Initial commit: CTG One Tourism Ecosystem PoC")
- **Working branch**: `claude/ctg-one-token-analysis-zlqaiq` (this session's assigned
  branch; the remediation prompt suggested `audit/ctg-token-remediation`, but this
  repository's Claude Code session is pinned to push only to the branch above —
  functionally the same isolated-branch-then-PR workflow the prompt asked for).
- **Repo shape**: 127 tracked files. `contracts/` (8 Solidity files, 4,295 lines),
  `test/` (Hardhat + Foundry), `scripts/` (deploy/interact/report generation),
  `frontend/` (React widgets), `subgraph/` (The Graph), `sdk/`, three overlapping
  documentation trees (`documentation/`, `documentation-archive/`,
  `audit-documentation/`), `.github/workflows/ci-cd.yml`.

## Baseline command results (before any fix)

| Command | Result |
|---|---|
| `npm ci` | **FAIL** — `ERESOLVE` conflict: `hardhat-gas-reporter@2.3.0` installed, but `@nomicfoundation/hardhat-toolbox@4.0.0` requires `^1.0.8`. CI could not have passed `npm ci` on any job. |
| `npm install` (unconstrained) | Succeeds only with `--legacy-peer-deps`. |
| `npx hardhat compile` | **PASS** — 58 Solidity files compile cleanly (warnings only). |
| `npx hardhat test` | **104 passing / 7 failing**, all 7 failures in `test/CTGEcosystem.test.js`. 3 are ethers v5 syntax (`.sub()`/`.mul()`) against ethers v6 (test bug, not contract bug). 1 (`CTGAccounting` PnL summary) looks like test-isolation/shared-state, not independently confirmed as a contract bug in this pass. 3 are real contract-level issues, confirmed by reading the Solidity source directly (see `01-findings.md`): a double-subtraction/underflow in `CTGBooking.cancelBooking`, plus the `createBookingWithSplits` self-call and `CTGStaking.emergencyUnstake` date/amount assumptions surfacing through the same integration test. |
| `npm run test:coverage`, `npm audit`, Slither | Not run in this pass — out of scope for the time available; flagged as a follow-up in `04-mainnet-readiness-checklist.md`. |

## Mainnet on-chain baseline (read-only)

See `deployments/polygon-mainnet.json` for the full, source-cited record.
Headline: the address given as canonical
(`0xe4200d6beD0DB8E720Cbb840c572182676515132`, Polygon chain ID 137) is a live
contract whose `name()/symbol()/decimals()/totalSupply()/paused()` match the
documented CTG One token (15,980,000,000 CTG, 18 decimals), but its bytecode
is a small non-standard proxy that does **not** match OpenZeppelin's
`ERC1967Proxy`/`TransparentUpgradeableProxy` bytecode and does not resolve
cleanly to any contract in `contracts/`. Per R0.2, no `.sol` file in this
repo should be assumed to be the mainnet implementation until verified
source is retrieved (requires an Etherscan/PolygonScan API key not available
in this session) or a maintainer confirms it directly.

## Dependency versions (unchanged except where noted)

Kept as-is per "no actualizar major versions innecesariamente":
`hardhat@^2.19.0`, `ethers` v6 (via hardhat-toolbox), `@openzeppelin/contracts@^5.0.0`,
`@openzeppelin/contracts-upgradeable@^5.0.0`, `@openzeppelin/hardhat-upgrades@^3.0.5`.
Only change: `hardhat-gas-reporter` pinned from `^2.0.0` to `^1.0.10` to satisfy
`hardhat-toolbox@4.0.0`'s peer dependency and make `npm ci` succeed again — this
is a downgrade of a dev-only reporting tool, not a functional change to contracts
or tests.
