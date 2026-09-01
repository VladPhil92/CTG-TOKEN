# Hardhat 3 Compatibility Lane — Phase Record

## Status

**Implemented in repository; runtime installation/execution pending a Node >=22.10 environment with npm registry access.**

This phase intentionally does not replace the root Hardhat 2 production toolchain. CTG-TOKEN controls an existing UUPS ecosystem on Polygon and the runtime migration must be proven independently before any production cutover.

## Why a parallel lane

Hardhat 3 changes several assumptions used by the current repository:

- ESM is the normal project model;
- plugins are registered explicitly through `plugins`;
- ethers is attached to a network connection rather than assumed globally on `hre`;
- OpenZeppelin Hardhat Upgrades 4.x no longer exposes implicit `hre.upgrades`;
- upgrade operations are created from `upgrades(hre, connection)`;
- the Hardhat 3 execution environment requires a modern Node.js runtime.

Replacing the root stack in one commit would combine runtime migration, test migration, deployment-script migration and UUPS validation risk. The compatibility lane separates those concerns.

## Implemented architecture

`toolchains/hardhat3/` contains a private ESM project with exact-version dependencies:

- Hardhat 3.15.0;
- Hardhat Mocha/Ethers toolbox 3.0.7;
- Hardhat Ethers 4.0.15;
- OpenZeppelin Hardhat Upgrades 4.1.0;
- OpenZeppelin Contracts / Upgradeable 5.4.0;
- ethers 6.17.0;
- Chai 6.2.2;
- Mocha 11.8.0.

The root project deliberately retains the validated Hardhat 2 and OpenZeppelin Upgrades 3 generations.

## Source integrity

The Hardhat 3 lane does not maintain a second editable copy of the smart contracts.

`scripts/sync-contracts.mjs`:

1. deletes the generated lane mirror;
2. copies the root `contracts/` tree;
3. computes SHA-256 for every Solidity file in the root and mirror;
4. fails on any mismatch;
5. emits `.source-manifest.json` as local evidence.

The generated mirror and its artifacts are ignored by Git.

## Network isolation

The lane exposes one network only:

- `ctgSimulated`;
- `type: edr-simulated`;
- chain ID 31337.

The configuration is forbidden from containing an HTTP network, Polygon chain ID 137, `POLYGON_RPC_URL`, or `PRIVATE_KEY`. The root preflight gate verifies those restrictions statically.

## UUPS smoke assurance

`test/CTGOneV3.hh3.smoke.js` uses the Hardhat 3/OpenZeppelin connection model:

```text
hre.network.create("ctgSimulated")
        ↓
connection.ethers
        ↓
upgrades(hre, connection)
        ↓
local deployProxy(..., kind: "uups")
```

The smoke suite is designed to verify:

- CTGOneV3 can be deployed through a fresh local UUPS proxy;
- initializer output remains CTG One / CTG;
- total supply remains 15,980,000,000 CTG;
- proxy and implementation addresses are distinct;
- the initializer owner receives `UPGRADER_ROLE`;
- an unrelated account does not receive `UPGRADER_ROLE`.

No production address is referenced by the test.

## Root gates

The root repository now provides:

- `npm run hardhat3:preflight`;
- `npm run hardhat3:install`;
- `npm run hardhat3:build`;
- `npm run hardhat3:test`;
- `npm run hardhat3:check`.

`npm run assurance:local` also executes the Hardhat 3 static migration preflight while retaining the canonical Hardhat 2 compile/test/upgrade-safety suite.

## Evidence status

### Established

- repository structure and isolation boundary;
- exact dependency intent;
- modern OpenZeppelin Hardhat 3 API usage;
- simulation-only network policy;
- generated-source SHA-256 integrity contract;
- root regression tests preventing accidental production cutover;
- no GitHub Actions run required by this phase.

### Not yet claimed

The following are **not** marked complete until an environment with npm registry access executes them:

- Hardhat 3 lane dependency resolution and committed lane lockfile;
- Hardhat 3 compile result;
- Hardhat 3 UUPS smoke-test result;
- behavioral parity with the full root CTGOneV3 test suite;
- storage-layout validation parity between the Hardhat 2 and Hardhat 3 lanes.

This distinction is intentional: repository implementation is complete for this phase, but runtime evidence must not be invented.

## Cutover gate

Do not replace root Hardhat 2 until all of the following have evidence:

1. committed reproducible `toolchains/hardhat3/package-lock.json`;
2. successful `hardhat3:check` on Node >=22.10;
3. CTGOneV3 behavioral test parity;
4. CTGOneV3Remediation parity;
5. OpenZeppelin storage-layout / `validateUpgrade` parity;
6. governance preparation scripts migrated to the explicit Hardhat 3 connection model;
7. provenance gates continue to identify the canonical live implementation;
8. no signer, private key or mainnet execution path enters automated assurance.

## Next phase

The next technology phase is **Hardhat 3 Runtime Parity & Upgrade Validation**: produce the lane lockfile, execute the lane, port the V3/remediation tests, and add cross-toolchain storage-layout/upgrade validation. This remains separate from H6/H7 live-contract remediation.
