# Manual Certification Lane

GitHub Actions can be unavailable because of billing, quota, repository policy, or runner incidents. CTG One must be able to continue engineering work without weakening production controls.

This lane provides **local reproducible certification**. It is not a replacement for independent review and it never authorizes a Polygon transaction.

## Full certification

From a clean checkout:

```bash
npm ci
npm run certify:manual
```

The command forces mainnet signing off for every child process and removes `PRIVATE_KEY` from the spawned validation environment.

It executes:

- market registry validation;
- supply-policy validation;
- production dependency audit;
- lint;
- Hardhat 3 safety preflight;
- canonical Hardhat compilation;
- full Hardhat test suite;
- governance convergence tests;
- token upgrade-safety validation;
- Foundry property tests when Foundry is installed.

Evidence is written to:

```text
evidence/manual-certification/manual-certification-<timestamp>.json
```

The report includes:

- Git commit and branch;
- clean/dirty working-tree state;
- tool/runtime information;
- SHA-256 fingerprints of canonical deployment, market, supply, token, Accounting, and lockfile inputs;
- pass/fail result and tail output for every gate;
- explicit safety state;
- `releaseEligible`.

## Release-grade criteria

`releaseEligible: true` requires all of the following:

1. every required validation command passes;
2. the Git working tree is clean;
3. the run is not `--offline`;
4. the dependency audit runs successfully;
5. Foundry is installed and the property suite passes;
6. mainnet signing remains disabled.

A report with `passed: true` but `releaseEligible: false` is useful development evidence, but must not be treated as production-release authorization.

## Offline development mode

When registry/network access is unavailable:

```bash
npm run certify:manual:offline
```

This skips `npm audit`. The report is intentionally marked non-release-grade.

## Relationship to GitHub Actions

When Actions is restored, CI should remain an independent gate. Do not remove branch protection simply because local certification exists.

During an Actions billing outage:

- continue feature development in branches;
- generate manual certification evidence locally;
- review diffs and evidence normally;
- merge tooling/docs changes only when their risk profile permits;
- keep smart-contract production changes and protected web releases gated until the appropriate validation/review evidence is available.

## Production actions remain separate

Manual certification does not authorize:

- governance role migration;
- UUPS upgrades;
- DEX swaps;
- liquidity deposits or withdrawals;
- treasury transfers;
- exchange/listing submissions;
- enabling mainnet signing.

Those require their specific runbooks and human approval.
