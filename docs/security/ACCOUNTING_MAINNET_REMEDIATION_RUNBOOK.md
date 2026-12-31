# CTGAccounting Mainnet Remediation Runbook

## Purpose

This runbook governs remediation of the canonical Polygon mainnet `CTGAccounting` proxy. The live implementation recorded in `deployments/polygon-mainnet.json` predates the repository fixes for unrestricted `recordTransaction()` and the synthetic `$1/CTG` fallback used by `autoTrackTransfer()` when no valid USD oracle rate existed.

The repository must never treat deployment of a new implementation as authorization to upgrade the proxy. Implementation deployment, governance scheduling, Timelock execution, and post-upgrade verification are separate checkpoints.

## Canonical production target

- Network: Polygon PoS (`chainId 137`)
- Proxy: read from `deployments/polygon-mainnet.json -> ecosystem.CTGAccounting.proxy`
- Existing implementation: read from the same canonical registry
- Upgrade authority after Governance Cutover: `CTGOneGovernance` Timelock only
- Migration call: `migrateRecorderRoleAndOracleAge(address recorder)` through `upgradeToAndCall`
- Expected `maxOracleAge`: `3600` seconds

Never substitute a second proxy or a new Accounting deployment for the canonical proxy.

## Stage A — Repository regression certification

Every Accounting remediation change must pass:

```bash
npm ci
npm run compile
npm run test:accounting-remediation
npm run governance:test
```

The regression suite proves at minimum:

1. arbitrary callers cannot invoke `recordTransaction()`;
2. missing/stale USD oracle data produces no accounting record instead of a synthetic `$1` valuation;
3. `migrateRecorderRoleAndOracleAge()` grants the intended recorder and is replay-protected by `reinitializer(2)`;
4. UUPS upgrades remain protected by `UPGRADER_ROLE`.

## Stage B — Polygon fork certification

Run the manual `CTG Accounting Remediation` GitHub Actions workflow with the intended production recorder address. The fork simulation must:

1. reset a disposable Hardhat network from Polygon mainnet state;
2. confirm the Timelock owns `DEFAULT_ADMIN_ROLE`;
3. reproduce Governance Cutover by granting the Timelock `UPGRADER_ROLE` and revoking that role from the legacy deployer on the fork;
4. validate the new implementation as UUPS;
5. deploy the repository implementation only inside the disposable fork;
6. verify its runtime bytecode exactly matches the compiled artifact;
7. execute `upgradeToAndCall(newImplementation, migrateRecorderRoleAndOracleAge(recorder))` on the fork;
8. prove selected legacy state survives unchanged;
9. prove `maxOracleAge == 3600` and the configured recorder owns `RECORDER_ROLE`;
10. prove unauthorized `recordTransaction()` calls fail;
11. prove migration replay fails;
12. write `ctg-accounting-fork-simulation.json` as evidence.

A failed fork certification blocks production remediation.

## Stage C — Deploy implementation only

After fork certification, deploy the implementation contract to Polygon without touching the proxy. This step creates code but changes no user-facing state.

The deployment transaction must be reviewed separately and the resulting implementation address recorded as the candidate. Do not execute `upgradeToAndCall` in the same transaction or deployment script.

## Stage D — Candidate bytecode certification

Run:

```bash
ACCOUNTING_VERIFY_MODE=candidate ACCOUNTING_IMPLEMENTATION=<candidate> \
ACCOUNTING_VERIFY_REPORT_PATH=ctg-accounting-candidate.json npm run governance:verify-accounting
```

The verifier is read-only and must prove:

- the candidate has deployed code on Polygon;
- it is neither the proxy nor the registered pre-remediation implementation;
- `keccak256(eth_getCode(candidate))` exactly equals the runtime bytecode hash of the repository's compiled `CTGAccounting` artifact;
- the canonical proxy still has the Timelock as `DEFAULT_ADMIN_ROLE`.

If runtime bytecode differs, do not generate or approve an upgrade proposal.

## Stage E — Generate immutable Timelock proposal evidence

Once the candidate passes Stage D:

```bash
npm run governance:prepare-accounting -- \
  --implementation <candidate> \
  --recorder <production-recorder> \
  --out ctg-accounting-upgrade-plan.json
```

The output contains deterministic `scheduleBatch` and `executeBatch` calldata for the canonical Timelock. The plan must be reviewed against the certified candidate address and recorder address before scheduling.

Prerequisites before scheduling:

- Governance Cutover has completed on-chain;
- the production Safe controls Timelock proposer/executor/canceller roles;
- the Timelock holds `UPGRADER_ROLE` on `CTGAccounting`;
- the legacy deployer no longer holds `UPGRADER_ROLE`;
- fork certification passed;
- candidate bytecode certification passed.

## Stage F — Timelock schedule and delay

The production Safe submits the `scheduleBatch` calldata to the Timelock. Record:

- Safe transaction identifier;
- Timelock operation ID;
- scheduling transaction hash;
- earliest executable timestamp;
- candidate implementation address;
- recorder address.

No execution may occur before the configured Timelock delay has elapsed.

## Stage G — Execute governed upgrade

After the delay, execute the exact previously scheduled batch. The target is the canonical `CTGAccounting` proxy and the call is `upgradeToAndCall(candidate, migrationData)`.

Do not alter candidate address, recorder address, salt, predecessor, or calldata between schedule and execute.

## Stage H — Post-upgrade production verification

Run:

```bash
ACCOUNTING_VERIFY_MODE=target ACCOUNTING_IMPLEMENTATION=<candidate> RECORDER_ADDRESS=<production-recorder> \
ACCOUNTING_VERIFY_REPORT_PATH=ctg-accounting-target.json npm run governance:verify-accounting
```

The target verification must prove:

- the proxy now points to the certified candidate;
- candidate runtime bytecode still matches the repository artifact;
- Timelock holds `DEFAULT_ADMIN_ROLE` and `UPGRADER_ROLE`;
- the legacy deployer holds neither role;
- the intended recorder holds `RECORDER_ROLE`;
- `maxOracleAge == 3600`.

Only after this report passes may the Accounting remediation be marked complete.

## Evidence bundle

Retain together:

1. commit SHA and merged PR;
2. successful Accounting remediation workflow run;
3. `ctg-accounting-fork-simulation.json`;
4. implementation deployment transaction hash;
5. `ctg-accounting-candidate.json`;
6. `ctg-accounting-upgrade-plan.json`;
7. Safe proposal/schedule evidence;
8. Timelock execution transaction hash;
9. `ctg-accounting-target.json`.

## Explicitly prohibited shortcuts

- deploying a new Accounting proxy instead of upgrading the canonical proxy;
- loading a production private key into CI;
- letting GitHub Actions broadcast the mainnet upgrade;
- upgrading before Governance Cutover is complete;
- accepting a candidate whose runtime bytecode differs from the compiled repository artifact;
- calling the migration function separately before the upgrade;
- bypassing the Timelock delay;
- marking remediation complete from a successful transaction alone without post-upgrade verification.
