# Mainnet Ecosystem Provenance Gate

## Purpose

CTG TOKEN must not prepare or execute UUPS upgrades against an ecosystem proxy unless the repository can prove which implementation is live at the time the upgrade candidate is built.

The canonical Polygon registry already records that provenance is contract-specific:

- `CTGOneV3` is an exact source match to the repository.
- `CTGAccounting` is a confirmed pre-fix implementation.
- `CTGRewards` has not yet been diffed line-by-line against the current repository source.
- `CTGStaking` and `CTGBooking` are known to differ from the repository history.

For that reason, unresolved economic findings such as Rewards settlement idempotency and Staking reserve separation must not be treated as routine source edits followed by an upgrade.

## Read-only verification

Run:

```bash
npm run mainnet:provenance
```

The command connects to Polygon in read-only mode and checks every canonical ecosystem proxy in `deployments/polygon-mainnet.json`.

For each proxy it:

1. verifies deployed proxy bytecode exists;
2. reads the standard EIP-1967 implementation slot;
3. verifies the live implementation address equals the canonical registry;
4. verifies deployed implementation bytecode exists;
5. fingerprints the live implementation runtime bytecode;
6. fingerprints the current local artifact, when one is available;
7. reports whether the live runtime and current local artifact match.

No signer is loaded and no transaction is submitted by this verifier.

## Strict local-runtime mode

A contract can be required to match the current local artifact:

```bash
npm run mainnet:provenance -- --require-local-match CTGOneV3
```

Multiple contracts may be supplied as a comma-separated list. This mode fails if any required contract does not have an exact runtime-bytecode match.

Do not use strict local-runtime matching as a substitute for storage-layout validation. It is a provenance signal and precondition, not an upgrade authorization.

## Upgrade sequencing rule

Before developing a UUPS upgrade for `CTGRewards`, `CTGStaking`, `CTGBooking`, or `CTGAccounting`:

1. run the provenance gate and capture the report with `--out`;
2. obtain or reconstruct the exact verified source/compiler settings for the live implementation if the current local artifact does not match;
3. establish the live storage layout as the upgrade baseline;
4. validate the candidate implementation against that baseline;
5. run unit, fuzz/property, security and upgrade-safety checks;
6. prepare the governed Timelock/Safe upgrade payload;
7. only then consider an on-chain execution.

## Current roadmap consequence

The next safe work on H6 (`CTGRewards` settlement idempotency) and H7 (`CTGStaking` reward-reserve separation) is therefore **live implementation canonicalization and storage-layout capture**, not an immediate contract mutation.
