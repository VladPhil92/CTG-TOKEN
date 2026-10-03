# CTGAccounting Local Release Certification

This lane allows CTGAccounting remediation engineering to continue while GitHub Actions is unavailable.

It certifies the **candidate source/artifact**, not the Polygon mainnet upgrade.

## Candidate certification

```bash
npm ci
npm run accounting:certify:local
```

The certification:

1. compiles the canonical Hardhat 2 project;
2. runs the dedicated CTGAccounting remediation tests;
3. validates CTGAccounting as a UUPS implementation using OpenZeppelin Upgrades;
4. fingerprints the Solidity source;
5. fingerprints compiled runtime bytecode;
6. normalizes and fingerprints the compiler storage layout;
7. verifies the remediation invariants:
   - RECORDER_ROLE exists;
   - `recordTransaction()` is role-gated;
   - the one-time `reinitializer(2)` migration exists;
   - the historical synthetic $1/CTG fallback is absent;
   - oracle-age protection exists.

No implementation is deployed and no transaction is signed.

## Fork certification

When a Polygon RPC and the intended production recorder address are available:

```bash
POLYGON_RPC_URL=... \
RECORDER_ADDRESS=0x... \
npm run accounting:certify:fork
```

This additionally executes the existing disposable Polygon-fork simulation. It impersonates the Timelock only inside Hardhat, reproduces governance convergence for Accounting on the fork, deploys the candidate only on the local fork, performs `upgradeToAndCall`, checks legacy-state preservation, validates RECORDER_ROLE and oracle-age migration, and verifies replay/unauthorized-call rejection.

## Evidence

Generated files are written under:

```text
evidence/accounting/
```

The local fingerprint and certification reports are evidence inputs for the eventual production change record.

## Important boundary

Even a fully passing fork certification does **not** authorize mainnet execution.

Production remains blocked until:

1. issue #36 governance cutover is complete;
2. the production Safe/Timelock topology is verified;
3. a production RECORDER_ROLE identity is approved;
4. the implementation-only deployment is separately approved;
5. deployed candidate bytecode is verified against the certified local artifact;
6. immutable Timelock upgrade calldata is generated and reviewed;
7. the 48-hour Timelock delay is respected;
8. the exact scheduled operation is executed manually;
9. target-state verification passes.

GitHub Actions restoration adds an independent hosted gate but is not required to continue candidate engineering.
