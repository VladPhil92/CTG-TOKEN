# Hardhat 3 Governance Cutover — Stage 2

## Status

Stage 2 ports governance verification and governed-upgrade assurance to Hardhat 3 while keeping Polygon mainnet non-broadcasting.

The repository-root Hardhat 2 toolchain remains canonical for production until Stage 2 parity is certified and subsequent cutover criteria are completed.

## Scope

This stage adds four independent assurance layers:

1. a Hardhat 3-native governance convergence model;
2. exact Hardhat 2 ↔ Hardhat 3 convergence-plan parity;
3. a Hardhat 3-native read-only Polygon governance verifier;
4. a Timelock-governed UUPS upgrade simulation executed on the isolated Hardhat 3 EDR network.

No Stage 2 workflow can sign or broadcast a Polygon transaction.

## Deterministic governance parity

`toolchains/hardhat3/scripts/governance-model.mjs` reproduces the canonical convergence model used by `scripts/governance/convergence-plan.js`.

The CI gate generates the same convergence request under both toolchains using the same canonical registry and a non-production Safe fixture. The two JSON plans are normalized only for `generatedAt` and then hashed.

Certification requires byte-for-byte semantic equality for:

- governance actors;
- Phase 1 Safe → Timelock role actions;
- Phase 2 privileged-role migration actions;
- role hashes;
- targets;
- calldata;
- salt domains;
- Timelock operation IDs;
- `scheduleBatch` calldata;
- `executeBatch` calldata;
- 48-hour delay.

Any divergence fails the Stage 2 workflow.

## Hardhat 3 governance verification

`toolchains/hardhat3/scripts/verify-mainnet-governance.mjs` ports the existing Polygon verifier to the Hardhat 3 connection model.

It connects only through `polygonReadOnly` and supports the same operational modes:

- `current`;
- `safe`;
- `target`.

The verifier refuses:

- `CTG_MAINNET_SIGNING_ENABLED=true`;
- a non-empty `PRIVATE_KEY`;
- any non-Polygon chain ID.

It never calls `getSigners()`, never invokes `sendTransaction()`, and never contains an upgrade execution path.

## Governed upgrade simulation

`CTGOneV3GovernedUpgrade.hh3.js` performs a full local UUPS governance simulation:

1. deploy a fresh CTGOneV3 UUPS proxy;
2. deploy a 48-hour CTGOneGovernance Timelock;
3. give the Timelock token admin authority for the simulation;
4. schedule the UPGRADER_ROLE migration;
5. advance the simulated chain by the configured delay;
6. execute the exact Timelock calldata;
7. prove the deployer can no longer upgrade directly;
8. deploy a CTGOneV3Remediation implementation locally;
9. validate the upgrade with OpenZeppelin Upgrades;
10. compute and compare the Timelock operation ID;
11. schedule the upgrade;
12. advance the 48-hour delay;
13. execute through Timelock;
14. verify implementation change and state preservation.

The test does not use Polygon RPC, a private key, or any live contract.

## Remediation calldata domain

Stage 1 had a Hardhat 3-specific token-remediation salt domain. Stage 2 intentionally removes that divergence.

Hardhat 3 now uses the canonical production domain:

`CTG_TOKEN_REMEDIATION_V1:137:<proxy>:<implementation>`

and the canonical action label:

`CTGOne: upgrade canonical proxy to CTGOneV3Remediation`

This ensures the Hardhat 3 planner does not silently produce a different Timelock operation ID from the established Hardhat 2 production procedure.

## CI evidence

`.github/workflows/hardhat3-governance-cutover.yml` produces:

- `governance-plan-hh2.json`;
- `governance-plan-hh3.json`;
- `hardhat3-governance-cutover-stage2.json`.

A successful report records:

- `status: CERTIFIED`;
- exact governance-plan parity;
- successful governed-upgrade simulation;
- read-only Polygon verification policy;
- no signing;
- no transaction broadcast;
- deterministic plan fingerprint;
- Phase 1 and Phase 2 operation IDs.

## Safety boundary

Stage 2 does **not**:

- deploy a mainnet implementation;
- schedule a Polygon Timelock operation;
- execute a Polygon Timelock operation;
- grant or revoke any live role;
- change a live proxy implementation;
- replace the root Hardhat 2 toolchain.

## Cutover decision

Hardhat 3 may advance toward becoming the canonical root toolchain only after this Stage 2 gate and the existing production certification gate both pass on the same final revision.

After that, the remaining migration work is to port the remaining operational scripts—particularly Accounting-specific fork/remediation tooling—and perform a final dual-toolchain release rehearsal before deprecating the Hardhat 2 production path.
