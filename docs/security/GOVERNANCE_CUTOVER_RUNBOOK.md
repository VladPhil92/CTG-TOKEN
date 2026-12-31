# CTG One Governance Cutover Runbook

## Objective

Converge Polygon mainnet from the current single-EOA privileged topology to the target production topology:

```text
Production Safe (N-of-M independent signers)
        |
        v
CTGOneGovernance TimelockController (48h)
        |
        v
DEFAULT_ADMIN_ROLE / UPGRADER_ROLE / FEE_MANAGER_ROLE
        |
        v
CTGOneV3 + CTGAccounting + CTGRewards + CTGStaking + CTGBooking
```

This repository may generate calldata, simulate, verify, and archive evidence. It must not automatically sign or broadcast Polygon mainnet transactions.

## Current blocker

The canonical registry documents that the deployer EOA still holds `UPGRADER_ROLE` on all five ecosystem proxies and `FEE_MANAGER_ROLE` on CTGOneV3. The same EOA also controls the timelock's proposer/executor/canceller roles. Until those privileges are migrated, the 48-hour timelock does not fully protect upgrades or fee changes.

Source of truth: `deployments/polygon-mainnet.json`.

## Gate 0 — Production Safe

Before scheduling any role migration:

1. Deploy or designate a real Safe on Polygon mainnet.
2. Use at least 3 independent owners and a threshold of at least 2.
3. Do not use the deployer EOA as the only effective signer.
4. Record the Safe address in the change ticket/release evidence.
5. Verify the Safe read-only:

```bash
SAFE_ADDRESS=0x... GOVERNANCE_VERIFY_MODE=safe npm run governance:verify
```

No role migration should be scheduled until this gate passes.

## Gate 1 — Generate deterministic convergence calldata

Generate the two canonical batches:

```bash
SAFE_ADDRESS=0x... npm run governance:plan -- --safe "$SAFE_ADDRESS" --out governance-convergence-plan.json
```

The generated plan contains:

- Phase 1: grant Safe `PROPOSER_ROLE`, `EXECUTOR_ROLE`, and `CANCELLER_ROLE` on the timelock and revoke those roles from the deployer EOA.
- Phase 2: grant the timelock `UPGRADER_ROLE` on all five proxies, grant the timelock `FEE_MANAGER_ROLE` on CTGOneV3, and revoke the corresponding deployer roles. It also revokes the deployer's residual `PAUSER_ROLE` while preserving the EmergencyController path.

Review the targets, role hashes, operation IDs, salts, calldata, and 48-hour delay before any signature.

## Gate 2 — Schedule Phase 1 through the existing timelock

The current authorized proposer schedules `phase1SafeToTimelock.schedule` from the generated plan.

Required evidence:

- Safe address.
- Timelock address.
- Operation ID.
- Schedule transaction hash.
- Scheduled timestamp.
- Earliest executable timestamp.

Do not execute before the full timelock delay has elapsed.

## Gate 3 — Execute Phase 1 and verify Safe control

After the delay, execute the exact pre-reviewed batch.

Then verify:

```bash
SAFE_ADDRESS=0x... GOVERNANCE_VERIFY_MODE=safe npm run governance:verify
```

The deployer EOA must no longer be the effective proposer/executor/canceller authority before Phase 2 proceeds.

## Gate 4 — Schedule and execute Phase 2

The Safe, acting through the timelock, schedules `phase2PrivilegedRolesToTimelock.schedule` from the same reviewed plan.

After the full delay, execute the exact scheduled batch.

This batch must produce the following target state:

- Timelock holds `UPGRADER_ROLE` on CTGOneV3, CTGAccounting, CTGRewards, CTGStaking, and CTGBooking.
- Deployer EOA holds `UPGRADER_ROLE` on none of them.
- Timelock holds `FEE_MANAGER_ROLE` on CTGOneV3.
- Deployer EOA does not hold `FEE_MANAGER_ROLE` on CTGOneV3.
- Deployer EOA no longer holds the residual token `PAUSER_ROLE`.
- CTGEmergencyController retains its intended token `PAUSER_ROLE`.

## Gate 5 — Production verification

Run the target-state verifier:

```bash
SAFE_ADDRESS=0x... GOVERNANCE_VERIFY_MODE=target GOVERNANCE_REPORT_PATH=governance-target-report.json npm run governance:verify
```

A failed check blocks the governance cutover from being declared complete.

Then run GitHub Actions workflow `Mainnet Readiness (validation only)` using the same Safe address. A successful run provides the release-grade evidence bundle and confirms that the target topology exists read-only on Polygon.

## Gate 6 — Repository controls

After this PR is merged, repository administration should protect `main` with at least:

- pull requests required;
- one independent approval minimum;
- `Governance Policy` required for governance-sensitive changes;
- full assurance/mainnet readiness required before production upgrade procedures;
- force pushes disabled;
- branch deletion disabled.

GitHub repository administration is intentionally separate from smart-contract governance and cannot be replaced by CI configuration alone.

## After cutover

Only after the governance target is verified should the project proceed to the next production remediation: upgrading `CTGAccounting` to the repository's fixed implementation and executing its one-time role/oracle migration initializer through the governed upgrade path.

## Non-negotiable safety constraints

- Never store a production private key in the repository or Actions variables.
- Never set `CTG_MAINNET_SIGNING_ENABLED=true` in CI.
- Never introduce automatic mainnet deployment or upgrade on `push` or `pull_request`.
- Never regenerate calldata after it has been reviewed without repeating review and operation-ID verification.
- Never declare the cutover complete from documentation alone; confirm it with read-only on-chain checks.

## Phase 1 signing page

`frontend/governance/` rebuilds the Phase 1 batch in the browser, checks its operation id against the Timelock and lets the deployer schedule, cancel or execute it. `test/GovernancePhase1Page.test.js` keeps it identical to `governance:plan`. It is bound to one Safe address; change the Safe and both must be reviewed again. Execute stays locked until the Safe nonce shows a transaction after the move to 2-of-3, and the operator confirms the signing test.

## Safe files for Phases 2 and 3

`npm run governance:safe-files -- --safe 0x... --fee-bps <current fee>` writes one Safe Transaction Builder file to schedule and one to execute each phase, with the same calldata as the reviewed plans. Read the fee from `transferFeePercentage()` right before generating Phase 3. Load a phase only after the previous one has executed.
