# Hardhat 3 Runtime Parity & UUPS Upgrade Validation

## Phase status

**Repository implementation deployed. Runtime verification is requested through the dedicated self-hosted runner.**

This phase advances the existing Hardhat 3 compatibility lane from a basic UUPS smoke check to explicit behavioral, upgrade and storage-layout parity gates.

## Scope

The production root remains on the validated Hardhat 2 / OpenZeppelin Upgrades 3 toolchain. No Polygon Mainnet transaction path is added or enabled by this phase.

The Hardhat 3 lane remains simulation-only on `ctgSimulated` / chain ID 31337 and continues to use the explicit Hardhat 3 connection model:

```text
hre.network.create("ctgSimulated")
        ↓
connection.ethers
        ↓
upgrades(hre, connection)
```

## Behavioral parity suite

`toolchains/hardhat3/test/CTGOneV3.hh3.parity.js` validates representative canonical behaviors under Hardhat 3:

- token metadata, decimals and total supply;
- packed default values;
- AccessControl roles;
- batch transfers and allowances;
- transfer fees and whitelist exemptions;
- anti-whale enforcement;
- blacklist enforcement;
- vesting schedule state semantics.

This suite supplements, rather than replaces, the original Hardhat 2 comprehensive suite.

## Remediation upgrade parity

`toolchains/hardhat3/test/CTGOneV3Remediation.hh3.upgrade.js` validates the remediation candidate with the current OpenZeppelin Hardhat 3 API.

The suite requires:

1. `validateUpgrade()` to accept CTGOneV3 -> CTGOneV3Remediation as UUPS compatible;
2. a simulated `upgradeProxy()` to change the implementation while preserving the proxy address;
3. existing token state, roles, fee configuration, limits, blacklist/whitelist state and accounting address to survive the upgrade;
4. remediation-specific atomic blacklist validation to remain active;
5. the remediation burn recovery for the legacy `address(0)` blacklist case to remain active.

No production proxy address is referenced by the Hardhat 3 upgrade suite.

## Compiler storage-layout output

Both the canonical Hardhat 2 config and Hardhat 3 compatibility config now explicitly request Solidity `storageLayout` output together with ABI and bytecode artifacts.

This output setting does not change contract source, storage or runtime behavior. It creates machine-readable compiler evidence for cross-toolchain comparison.

## Cross-toolchain storage parity

`scripts/tooling/compare-storage-layouts.js` reads compiler build-info from:

- `artifacts/build-info` (canonical Hardhat 2); and
- `toolchains/hardhat3/artifacts/build-info` (Hardhat 3).

It compares:

- `CTGOneV3`; and
- `CTGOneV3Remediation`.

Compiler-internal type IDs and AST IDs are not compared directly. The comparator recursively normalizes storage entries by:

- variable label;
- slot;
- offset;
- Solidity type label;
- encoding;
- byte width;
- mapping key/value structure;
- array base type; and
- struct members.

The normalized layouts are SHA-256 fingerprinted. A mismatch fails the parity phase and writes evidence to:

`artifacts/toolchain-storage-parity.json`

## Three-stage verification contract

The dedicated runner now exposes three allowlisted phases:

### `root`

Runs the canonical baseline:

- `npm ci`;
- production dependency audit;
- lint;
- Hardhat 2 compile;
- Hardhat 2 tests;
- OpenZeppelin token upgrade-safety validation;
- optional Foundry/Slither assurance when requested.

### `hardhat3`

Runs:

- static migration preflight;
- isolated Hardhat 3 dependency resolution;
- source SHA-256 synchronization;
- Hardhat 3 build;
- UUPS smoke test;
- behavioral parity suite;
- remediation `validateUpgrade` / `upgradeProxy` suite.

### `parity`

Runs the semantic Hardhat 2 <-> Hardhat 3 storage-layout comparison.

The runner rejects a `parity` request unless both `root` and `hardhat3` are present in the same verification request. This prevents a stale artifact from being mistaken for current cross-toolchain evidence.

## Root commands

The root package now exposes:

```bash
npm run hardhat3:storage-parity
npm run hardhat3:runtime-parity
```

`hardhat3:runtime-parity` performs root compilation, Hardhat 3 checks and the storage comparison when both dependency trees are already installed.

## Security properties

The self-hosted verification executor forcibly clears signing and production connectivity variables during verification, including:

- `PRIVATE_KEY`;
- `MNEMONIC`;
- `POLYGON_RPC_URL`;
- `AMOY_RPC_URL`;
- explorer API keys; and
- Defender credentials.

It also forces `CTG_MAINNET_SIGNING_ENABLED=false`.

Therefore runtime migration assurance has internet access for npm dependency resolution but no automated blockchain signing authority.

## Cutover criteria after this phase

Hardhat 3 must not replace the root production toolchain until runtime evidence confirms all of the following:

1. Hardhat 3 dependencies resolve reproducibly and generate a committed lane lockfile;
2. the complete Hardhat 3 lane compiles;
3. UUPS smoke assurance passes;
4. behavioral parity tests pass;
5. remediation `validateUpgrade()` and simulated `upgradeProxy()` pass;
6. Hardhat 2 and Hardhat 3 storage-layout fingerprints match for both canonical upgrade targets;
7. Foundry remains green where available;
8. governance/provenance safeguards remain independent from the compatibility lane.

Only after those gates are green should script-by-script production-tooling cutover begin.
