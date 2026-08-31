# Security & Assurance Hardening

## Scope

This phase strengthens the repository's ability to prove changes safe without modifying the canonical `contracts/CTGOneV3.sol` implementation that currently matches Polygon mainnet. It also records protocol behaviors that require a future governed upgrade instead of silently changing V3 in place.

No Polygon mainnet transaction is performed by this phase.

## Dependency-update failures resolved

Three automated dependency PRs were rejected as incompatible migrations rather than forced green:

1. **Hardhat 3 toolchain:** the proposed dependency graph conflicts with the current TypeChain/Hardhat 2 plugin line. A Hardhat 3 migration requires an explicit ESM/toolchain project.
2. **ESLint/Husky/TypeScript majors:** ESLint 10 requires the flat `eslint.config.*` model, while the current repository uses `.eslintrc.json`; the grouped PR also combined Husky and TypeScript major migrations.
3. **OpenZeppelin 5.6.x:** the proposed contracts-upgradeable package no longer exposes the `utils/ReentrancyGuardUpgradeable.sol` path used by current ecosystem contracts. Because CTG has live UUPS proxies, OpenZeppelin base-contract changes require storage/runtime compatibility analysis rather than automatic adoption.

`dependabot.yml` now permits routine updates only inside the currently supported compatibility envelope. Major toolchain migrations and OpenZeppelin minor/major migrations must be deliberately reviewed.

## Foundry assurance repaired

The previous Foundry material was documentation-shaped but not executable from the repository root:

- the only `foundry.toml` lived under `documentation/`;
- the fuzz suite imported an uncommitted `forge-std` dependency;
- Solidity import paths were incorrect;
- the suite called an obsolete three-argument `updateFees` API;
- it asserted Snapshot APIs that do not exist in CTGOneV3;
- the invariant helper contained placeholder `return true` checks and an incorrect property that blacklisting must erase balances.

The production-aligned assurance layer now has:

- one authoritative root `foundry.toml`;
- deterministic fuzz configuration;
- direct OpenZeppelin remappings to lockfile-installed packages;
- proxy-based V3 fixtures that respect `_disableInitializers()`;
- executable properties for transfer conservation, fee accounting, burn accounting, batch transfers, whitelist behavior, initializer locking, roles, and UUPS state preservation;
- a sound invariant helper with no placebo invariants;
- CI and Mainnet Readiness gates that run Foundry independently from Hardhat.

## Production dependency gate

CI and Mainnet Readiness now execute:

`npm audit --omit=dev --audit-level=high`

A high/critical advisory reachable from production dependencies is therefore a release blocker. Development-only advisories remain visible and must be triaged, but are not allowed to force unsafe upgrades of compiler/audit tooling merely to reduce the raw advisory count.

## Upgrade-required protocol findings

### A-01 — Vesting interacts unsafely with transfer fees

**Severity:** High for any production use of vesting while fees are enabled.

`createVestingSchedule()` stores the nominal `amount` and then funds the vesting escrow through `_transfer(msg.sender, address(this), amount)`. The generic `_update()` fee logic can deduct a transfer fee from that funding transfer unless an endpoint is whitelisted, so the contract may receive less than the schedule records.

Later, `releaseVestedTokens()` increments `releasedAmount` by the nominal releasable amount and transfers from the token contract to the beneficiary. The same fee logic may apply a second time. Depending on configuration, this can underfund the schedule, make a later release revert, and/or cause a beneficiary to receive less than the nominal vested amount while `releasedAmount` records the full amount.

**Remediation target:** the next implementation candidate must define an explicit vesting escrow policy. Internal vesting funding/releases should not be subject to ordinary transfer fees, and escrow solvency must be tested as an invariant.

### A-02 — `batchBlacklist` can blacklist the zero address

**Severity:** Medium operational footgun.

`setBlacklist()` rejects `address(0)`, but `batchBlacklist()` currently does not. `_update()` applies blacklist checks before its mint/burn-specific logic. If an administrator batch-blacklists the zero address and enables blacklist enforcement, burns can be blocked because `to == address(0)` is then considered blacklisted.

**Remediation target:** reject zero-address entries in `batchBlacklist()` and ensure mint/burn semantics are explicitly tested under blacklist mode.

## Why these findings are not patched directly in V3

The repository has evidence that `contracts/CTGOneV3.sol` is the exact source of the live mainnet implementation. Editing that file in place would destroy the clean provenance statement while making Git look as though mainnet already contained a fix it does not contain.

Behavioral fixes therefore belong in a clearly named upgrade candidate, with:

1. storage-layout compatibility validation;
2. Hardhat regression tests;
3. Foundry property/invariant tests;
4. Polygon fork simulation;
5. Slither;
6. deterministic Safe -> Timelock upgrade evidence;
7. human-approved 48-hour Timelock execution;
8. post-upgrade on-chain verification and registry update.

## Next protocol phase

After this assurance phase is green, the next repository-side development target is **CTGOne Production Logic Remediation Candidate**. It should fix A-01 and A-02 without changing existing storage order, then prove compatibility against the current proxy before any mainnet proposal is created.
