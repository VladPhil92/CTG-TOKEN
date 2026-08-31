# Polygon Mainnet Change Policy

CTG One already has a canonical production token and ecosystem on Polygon (chain ID 137). Mainnet is therefore an existing production environment, not a deployment target for ordinary development scripts.

## Source of truth

`deployments/polygon-mainnet.json` is the canonical registry for production addresses, implementations, deployment provenance, and verified role state. Documentation, scripts, frontends, subgraphs, and upgrade procedures must consume or agree with this registry rather than introducing independent hard-coded production addresses.

## Default signing posture

`hardhat.config.js` keeps Polygon RPC access available for read-only verification, but does not load `PRIVATE_KEY` into the Polygon network unless `CTG_MAINNET_SIGNING_ENABLED=true` is explicitly set. This prevents a developer shell that happens to contain `PRIVATE_KEY` from becoming a production-capable signer merely by selecting `--network polygon`.

This opt-in is only a local safety interlock. It is not authorization to execute a production change.

## Prohibited production operation

Direct deployment of a second CTGOneV3 token/proxy to Polygon mainnet is prohibited. The `npm run deploy:polygon` command intentionally fails for this reason. Existing testnet deployment scripts remain available for Amoy.

Legacy `scripts/propose-upgrade.js` is also disabled. Repository automation may generate deterministic targets, calldata, salts, operation IDs, fork simulations, and postcondition reports, but it may not sign, schedule, execute, or broadcast Polygon mainnet governance transactions.

## Required path for production changes

A production state change must be handled as a controlled procedure:

1. Identify the existing canonical proxy/contract in `deployments/polygon-mainnet.json`.
2. Make and review the code change in Git.
3. Run clean install, lint, compile, tests, coverage, governance-plan tests, and Slither.
4. For upgradeable contracts, validate the candidate implementation and simulate the exact operation against a Polygon mainnet fork before signing anything.
5. Record the intended target, calldata, implementation hash/address, salt/operation ID, and expected postconditions as immutable evidence.
6. Route privileged changes through the approved governance architecture: **Safe -> Timelock -> contract roles**. Follow `docs/security/GOVERNANCE_PRODUCTION_CONVERGENCE.md` for the production migration sequence.
7. Compare the payload shown by the signing tool against the generated evidence before every signature.
8. Verify the resulting implementation, privileged roles, and contract state on-chain after execution.
9. Update `deployments/polygon-mainnet.json` in the same release record.

## Current known blocker

The production role migration is not yet complete. `UPGRADER_ROLE` remains on the original deployer EOA for the five live ecosystem proxies, and `FEE_MANAGER_ROLE` remains on that EOA for the token. The timelock's proposer/executor/canceller roles are also not yet behind a real Safe. See `URGENT-role-migration-required.md` and `GOVERNANCE_PRODUCTION_CONVERGENCE.md`.

Until that migration is completed and independently verified, repository automation must remain validation-only for mainnet. No CI workflow may deploy, upgrade, transfer funds, grant/revoke roles, schedule, or execute a Polygon mainnet transaction.
