# Governance Production Convergence Runbook

## Objective

Move Polygon mainnet from the confirmed current model:

`single deployer EOA -> Timelock (48h) -> partial contract administration`

to the production target:

`Safe threshold wallet -> Timelock (48h) -> privileged contract roles`

without deploying a second CTG token, bypassing the Timelock, or allowing repository automation to sign or broadcast production transactions.

The canonical source of production addresses remains `deployments/polygon-mainnet.json`.

## What this repository now automates safely

The repository can prepare and verify the migration without holding a production key:

- `npm run governance:test` validates deterministic operation construction.
- `npm run governance:plan -- --safe 0xSAFE...` generates the exact two Timelock batches, salts, operation IDs, `scheduleBatch` calldata, and `executeBatch` calldata required for role convergence. It does **not** sign or broadcast anything.
- `npm run governance:verify` is a read-only Polygon check. Set `SAFE_ADDRESS` and run it after the manual migration to certify Safe threshold metadata, Timelock roles, proxy `UPGRADER_ROLE`, token `FEE_MANAGER_ROLE`, and the emergency pause posture.
- `npm run governance:prepare-accounting -- --implementation 0xIMPL... --recorder 0xRECORDER...` prepares deterministic CTGAccounting upgrade calldata after governance convergence. It does **not** deploy the implementation.
- `npm run governance:simulate-accounting` performs the CTGAccounting upgrade only on a disposable local Polygon fork and checks selected state invariants and migration postconditions.

`scripts/propose-upgrade.js` is intentionally disabled because the previous version could schedule or execute production Timelock operations directly.

## Phase 0 — create and certify the Safe (human action)

Create a production Safe on Polygon. Recommended baseline: **2-of-3 or stronger**, with genuinely independent signers and recovery paths. The signers should not be three copies of the same seed phrase or a single automation key.

Before using it for CTG governance:

1. Confirm the Safe is deployed on Polygon chain ID 137.
2. Confirm the owner list and threshold in the Safe UI.
3. Record the Safe address in the release evidence.
4. Generate the convergence plan:

   `npm run governance:plan -- --safe 0xSAFE_ADDRESS`

5. Review `governance-convergence-plan.json`. The file must state `transactionSubmission: false` and contain two different operation IDs.

No production transaction should be sent until this review is complete.

## Phase 1 — Safe takes control of the Timelock roles

This is the only convergence batch that must initially be scheduled and executed by the **current deployer EOA**, because the Safe does not yet have Timelock permissions.

The generated Phase 1 batch performs these six inner calls atomically on the Timelock itself:

1. grant Safe `PROPOSER_ROLE`;
2. grant Safe `EXECUTOR_ROLE`;
3. grant Safe `CANCELLER_ROLE`;
4. revoke deployer `PROPOSER_ROLE`;
5. revoke deployer `CANCELLER_ROLE`;
6. revoke deployer `EXECUTOR_ROLE` last.

Use the generated `phase1SafeToTimelock.schedule` payload to schedule the batch. Wait the full on-chain minimum delay (expected: 172800 seconds / 48 hours). Then use the matching `execute` payload.

Do not reconstruct the payload manually. Compare the target, salt, operation ID, and calldata against the generated evidence before signing.

### Phase 1 postconditions

After execution:

- Safe has Timelock proposer/executor/canceller roles.
- Deployer has none of those roles.
- Timelock delay remains exactly 48 hours.
- No ecosystem proxy role has changed yet.

## Phase 2 — privileged ecosystem roles move behind the Timelock

After Phase 1, the Safe is the actor that schedules and executes Timelock operations.

The generated Phase 2 batch performs these changes atomically:

- `UPGRADER_ROLE`: grant Timelock and revoke deployer on CTGOneV3, CTGAccounting, CTGRewards, CTGStaking, and CTGBooking.
- `FEE_MANAGER_ROLE`: grant Timelock and revoke deployer on CTGOneV3.
- `PAUSER_ROLE`: revoke deployer on CTGOneV3. `CTGEmergencyController` remains the fast emergency pauser; this role is deliberately not routed through a 48-hour delay.

Use `phase2PrivilegedRolesToTimelock.schedule`, wait 48 hours, then execute the matching payload from the Safe.

### Phase 2 postconditions

The production target is:

- Timelock retains `DEFAULT_ADMIN_ROLE` on all five proxies.
- Timelock holds `UPGRADER_ROLE` on all five proxies.
- Deployer holds no `UPGRADER_ROLE` on those proxies.
- Timelock holds token `FEE_MANAGER_ROLE`; deployer does not.
- Deployer no longer holds token `PAUSER_ROLE`.
- `CTGEmergencyController` still holds token `PAUSER_ROLE`.

Run the read-only verifier after execution. A failed postcondition means the migration is not complete and the next privileged change must not proceed.

## Phase 3 — operational roles, recipients and auxiliary contracts

Phases 1 and 2 do not move operational roles, payment recipients, the auxiliary contracts or asset custody. Run this phase only after the Phase 2 verifier passes.

1. Rehearse the complete cutover on a disposable fork (needs an RPC that serves forking):

   `POLYGON_RPC_URL=... SAFE_ADDRESS=0x... npm run governance:simulate-cutover`

2. Read `transferFeePercentage()` on the token, then generate the plan:

   `npm run governance:plan-operational -- --safe 0xSAFE --fee-bps <current fee>`

3. The Safe schedules `phase3OperationalRolesToSafe.schedule`, waits 48 hours and executes it.
4. The deployer sends the `auxiliaryDirectTransactions.grants` (CTGEmergencyController, CTGBuybackBurn). Confirm on-chain that the Safe holds them, then send the `revocations` in order. These are not delayed by the Timelock.
5. Move CTG and the QuickSwap LP tokens to the Safe (send a small amount first).
6. Verify: `SAFE_ADDRESS=0x... npm run governance:verify-operational`

The plan uses the live interfaces, which differ from `contracts/` for Staking (`updateTreasuryWallet`, `STAKING_MANAGER_ROLE`) and Booking (`updatePlatformWallet`). It does not change the CTGBuybackBurn treasury, which must be identified before that contract is used. The verifier checks the deployer and the Safe only; other role holders must be reviewed from on-chain events.

## Phase 4 — CTGAccounting security upgrade preparation

The live CTGAccounting implementation is the confirmed pre-fix implementation with the unauthenticated `recordTransaction()` path and synthetic $1 fallback. The repository implementation fixes those issues and adds `migrateRecorderRoleAndOracleAge(address)` as a one-time `reinitializer(2)` migration.

Do **not** perform this upgrade until Phases 1, 2 and 3 are complete.

Before mainnet execution:

1. Select the production `RECORDER_ROLE` address. This should be the controlled service or governance identity that is actually allowed to record accounting transactions; do not choose an arbitrary EOA for convenience.
2. Run the local Polygon fork simulation with `POLYGON_RPC_URL` and `RECORDER_ADDRESS` set.
3. Review `ctg-accounting-fork-simulation.json` and confirm legacy state fields were preserved, `maxOracleAge == 3600`, and `RECORDER_ROLE` was granted to the intended recorder.
4. Deploy the reviewed CTGAccounting implementation through the separately approved implementation-deployment procedure. Deploying an implementation alone does not change proxy state, but its bytecode/address must be recorded as release evidence.
5. Generate the Timelock upgrade evidence with the deployed implementation address:

   `npm run governance:prepare-accounting -- --implementation 0xIMPLEMENTATION --recorder 0xRECORDER`

6. Review the deterministic operation ID, `upgradeToAndCall` calldata, implementation address, migration calldata, and postconditions.
7. Schedule from the Safe, wait 48 hours, execute, then verify the implementation slot and migration state on-chain.

## Required evidence for every production governance change

Keep the following together in the release record:

- repository commit SHA;
- canonical proxy/Timelock/Safe addresses;
- Safe owner count and threshold at time of proposal;
- exact targets, values, calldata, predecessor, salt, and operation ID;
- schedule transaction hash and block;
- executable timestamp;
- execute transaction hash and block;
- pre-change and post-change role checks;
- implementation address and source verification for upgrades;
- fork-simulation report for upgradeable contract changes;
- updated `deployments/polygon-mainnet.json` after execution.

## Hard stop conditions

Do not sign or execute if any of the following is true:

- Safe address has no bytecode on Polygon.
- Safe threshold/owners differ from the reviewed configuration.
- Timelock delay is not 48 hours.
- generated operation ID differs from the UI/tool used to submit it;
- a target address differs from `deployments/polygon-mainnet.json`;
- Phase 1 is incomplete before Phase 2;
- Phase 2 is incomplete before the CTGAccounting upgrade;
- fork simulation or postcondition verification fails;
- a request attempts to redeploy a second canonical CTG token/proxy.

Repository automation remains validation-only for Polygon mainnet throughout this process.
