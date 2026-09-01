# Hardhat 3 Production Tooling Cutover — Stage 1

## Status

**Implemented in `main`; runtime certification remains gated by the dedicated self-hosted runner.**

This stage begins moving real operational tooling from the canonical Hardhat 2 runtime to Hardhat 3 without changing any Polygon mainnet contract, proxy, role, storage value, or balance.

## Architecture

CTG-TOKEN now separates Hardhat 3 into two configurations:

1. `toolchains/hardhat3/hardhat.config.js` — simulation-only parity lane (`ctgSimulated`, chainId 31337).
2. `toolchains/hardhat3/hardhat.operational.config.js` — explicit remote operational lane.

The operational lane has two networks:

- `polygonReadOnly` — Polygon PoS chainId 137, HTTP provider, **no accounts field and no signing path**.
- `amoy` — Polygon Amoy chainId 80002, with an account only when `CTG_AMOY_SIGNING_ENABLED=true` and a private key exists.

No Hardhat 3 configuration contains a Polygon mainnet signing option.

## Amoy deployment cutover

`toolchains/hardhat3/scripts/deploy-amoy-v3.mjs` ports the CTGOneV3 UUPS testnet deployment to the Hardhat 3 / OpenZeppelin 4 connection model:

```text
hre.network.create("amoy")
        ↓
connection.ethers
        ↓
upgrades(hre, connection)
        ↓
deployProxy(..., kind: "uups")
```

The script refuses to deploy unless all of the following are true:

- `CTG_AMOY_SIGNING_ENABLED=true`;
- `CTG_ALLOW_TESTNET_DEPLOY=true`;
- `PRIVATE_KEY` is present;
- the connected chain is exactly 80002.

It has no Polygon mainnet network name or chainId and writes deployment evidence after a successful testnet deployment.

## Polygon provenance cutover

`toolchains/hardhat3/scripts/verify-mainnet-provenance.mjs` is a new Hardhat 3-native provenance verifier.

It:

- connects only to `polygonReadOnly`;
- rejects `CTG_MAINNET_SIGNING_ENABLED=true`;
- rejects a non-empty `PRIVATE_KEY` in its process environment;
- reads the canonical registry;
- reads proxy bytecode;
- reads the EIP-1967 implementation slot;
- reads implementation bytecode;
- optionally compares live runtime bytecode to Hardhat 3 artifacts;
- emits a machine-readable report;
- never requests signers or submits a transaction.

The implementation slot is fixed to:

`0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc`

The Hardhat 3 verifier is intentionally self-contained and does **not** import `scripts/audit/provenance-lib.js`, because that legacy helper imports the Hardhat 2 runtime. This removes a hidden cross-runtime dependency from the cutover path.

## Upgrade preparation cutover

`toolchains/hardhat3/scripts/prepare-token-remediation-upgrade.mjs` prepares deterministic Timelock calldata for a future CTGOneV3 remediation candidate.

It is not allowed to prepare the payload from an implementation address alone. It requires two independent evidence classes first:

1. Hardhat 2 ↔ Hardhat 3 storage parity proving `CTGOneV3` and `CTGOneV3Remediation` match across toolchains.
2. A successful Hardhat 3 read-only Polygon provenance report.

The script then validates the canonical proxy/current implementation and refuses:

- address zero;
- the proxy itself;
- the current implementation;
- the historical unreviewed CTGOneV4 address.

Its output is calldata/evidence only. It contains no signer and broadcasts no transaction.

## Commands

Root commands added for this stage:

```bash
npm run hardhat3:operational-preflight
npm run hardhat3:operational-build
npm run hardhat3:provenance
npm run hardhat3:deploy-amoy
npm run hardhat3:prepare-token-remediation -- --implementation 0x...
```

The canonical Hardhat 2 commands remain available during the transition.

## Self-hosted verification chain

The dedicated runner now supports:

```text
root
  ↓
hardhat3
  ↓
parity
  ↓
operational
```

`operational` is rejected unless `hardhat3` and `parity` are part of the same verification request. The runner forcibly disables mainnet signing, Amoy signing, testnet deployment authorization, private keys, RPC credentials and explorer credentials.

The operational phase may therefore perform public read-only Polygon provenance, but cannot deploy or upgrade anything.

Verification concurrency now uses `cancel-in-progress: true`, so the newest verification request supersedes stale queued work rather than executing obsolete assurance runs later.

## What this stage does not do

This stage does **not**:

- upgrade CTGOneV3 on Polygon;
- deploy CTGOneV3Remediation on Polygon;
- migrate governance roles;
- remove Hardhat 2;
- port governance verification yet;
- port Accounting simulation yet;
- execute an Amoy deployment automatically.

Amoy deployment remains an explicit operator-approved testnet action. Mainnet remains read-only.

## Cutover progression

Stage 1 establishes remote network safety and the first three operational tools:

- testnet deployment;
- production provenance;
- evidence-gated remediation calldata preparation.

Stage 2 should port governance verification and governed upgrade simulation to Hardhat 3, then prove parity against the existing Hardhat 2 outputs before the legacy scripts are deprecated.
