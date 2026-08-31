# CTG One Foundry Assurance

Foundry is the second, independent test plane for CTG One V3. The authoritative configuration is the repository-root `foundry.toml`; do not create a second configuration under `documentation/`.

The current suite is intentionally dependency-light: it uses OpenZeppelin from `node_modules` and does not require a `forge-std` git submodule. Run `npm ci` before `forge test` so the Solidity imports resolve exactly to the dependency versions pinned by `package-lock.json`.

## Current executable coverage

`test/foundry/CTGOneV3.fuzz.t.sol` deploys the real `CTGOneV3` implementation behind an `ERC1967Proxy` and verifies properties against the current V3 ABI:

- canonical token identity, supply, and initial privileged roles;
- implementation initializer lock;
- 9.6% fee cap enforcement;
- transfer supply conservation;
- exact fee calculation and fee-transfer accounting;
- burn supply accounting;
- batch-transfer conservation;
- whitelist fee bypass;
- UUPS upgrade authorization while preserving core proxy state.

`contracts/test/CTGOneV3Invariants.sol` contains only sound read-only properties. Placeholder invariants and historical assumptions that did not describe V3 behavior were removed. In particular, blacklisting prevents future transfers but does not confiscate an existing balance, and a partial actor list cannot prove equality between tracked balances and total supply.

## Run locally

```bash
npm ci
forge --version
forge test
forge test --fuzz-runs 256
forge test --match-contract CTGOneV3FuzzTest -vv
forge test --gas-report
```

The CI workflow runs the same property suite. The fixed seed and run count in `foundry.toml` keep failures reproducible while still exercising generated inputs.

## Mainnet fork assurance

Polygon fork simulation for the upcoming CTGAccounting upgrade is implemented separately in `scripts/governance/simulate-accounting-upgrade.js` because that path uses Hardhat's upgrade plugin and the canonical deployment registry. It impersonates the Timelock only inside a disposable local fork and never signs or broadcasts a Polygon transaction.

A future protocol-remediation phase may add stateful Foundry handlers/invariant campaigns and direct fork tests for new upgrade candidates. They must be added as executable files before documentation claims they exist.

## Safety rules

1. Never edit a test until it passes merely by weakening a protocol property.
2. Never use `--force` dependency installation to make the assurance environment green.
3. Keep `contracts/CTGOneV3.sol` unchanged while it is the exact canonical Mainnet implementation; behavior changes belong in an explicitly reviewed upgrade candidate.
4. Any upgradeable-contract assertion must exercise a proxy, not call `initialize()` directly on the implementation.
5. Mainnet-fork tests may impersonate privileged addresses locally; they must never contain production private keys or broadcast transactions.
