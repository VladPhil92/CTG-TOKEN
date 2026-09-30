# CTG-TOKEN Hardhat 3 Compatibility and Certification Lane

This directory is the isolated Hardhat 3 migration lane for CTG-TOKEN. It is an **assurance and operational read-only toolchain**, not an autonomous Polygon mainnet deployment path.

## Purpose

The repository root remains the canonical Hardhat 2 / OpenZeppelin UUPS baseline while CTG has live Polygon proxies. This lane proves that the same Solidity sources can be built, tested and storage-validated with Hardhat 3 before any root-toolchain cutover.

A separate operational config permits **read-only Polygon provenance** and explicit opt-in Amoy testnet operations. It contains no Polygon mainnet accounts or signing path.

## Pinned stack

- Hardhat `3.15.0`
- `@nomicfoundation/hardhat-toolbox-mocha-ethers` `3.0.7`
- `@nomicfoundation/hardhat-ethers` `4.0.15`
- OpenZeppelin Hardhat Upgrades `4.1.0`
- OpenZeppelin Contracts / Contracts Upgradeable `5.4.0`
- ethers `6.17.0`
- Node.js `>=22.10.0 <25`
- Production certification runtime: Node `22.16.0`

OpenZeppelin Contracts are deliberately held at the repository's current 5.4 generation in this lane. Hardhat runtime migration and contract-library migration are separate risk domains.

## Dependency reproducibility

`dependency-lock.sha256` commits the SHA-256 fingerprint of the exact `package-lock.json` dependency graph certified by CI.

`npm run install:attested` performs the following sequence:

1. regenerates `package-lock.json` from the exact pinned direct dependencies;
2. hashes the generated lockfile;
3. refuses to proceed unless the hash matches `dependency-lock.sha256`;
4. removes any existing `node_modules`;
5. performs a clean `npm ci --ignore-scripts` install.

This makes dependency drift a hard failure while keeping the generated lockfile as certification evidence. Both GitHub-hosted and self-hosted verification use the same installer.

## Source integrity

`npm run sync` deletes the generated local `contracts/` mirror and copies the repository root `../../contracts` directory byte-for-byte. It then writes SHA-256 fingerprints to `.source-manifest.json` and fails if any mirrored Solidity file differs from the root source.

The generated mirror, artifacts, cache, OpenZeppelin network files and node_modules are ignored by Git. The source manifest is retained as a CI certification artifact.

## Commands

From `toolchains/hardhat3`:

```bash
npm run install:attested
npm run build
npm run test
npm run check
npm run operational:preflight
```

The GitHub-hosted production certification additionally compiles the canonical Hardhat 2 baseline, compares normalized storage layouts across both toolchains and emits `artifacts/hardhat3-production-certification.json`.

## Safety boundary

The simulation config contains only an in-memory EDR network. The operational config adds:

- `polygonReadOnly` — chainId 137, HTTP provider, **no accounts field**;
- `amoy` — chainId 80002, signing available only with explicit testnet opt-in.

Production certification forcibly disables:

- `CTG_MAINNET_SIGNING_ENABLED`;
- `CTG_AMOY_SIGNING_ENABLED`;
- `CTG_ALLOW_TESTNET_DEPLOY`;
- `PRIVATE_KEY` and mnemonic material;
- explorer and Defender credentials.

The certification workflow does not deploy, upgrade, schedule, execute or broadcast transactions.

## Certification criteria

The Hardhat 3 assurance lane is considered runtime-certified only when all of the following pass on the same revision:

1. canonical Hardhat 2 compilation;
2. Hardhat 3 static safety preflight;
3. exact dependency-graph attestation and clean `npm ci`;
4. Hardhat 3 build and behavioral/UUPS tests;
5. Hardhat 2 ↔ Hardhat 3 storage-layout parity;
6. operational network safety checks;
7. machine-readable certification evidence generation;
8. explicit no-signing/no-deployment assertions.

Self-hosted verification remains available for additional operational/read-only provenance, but it is no longer the sole source of Hardhat 3 runtime certification.

## Root cutover boundary

A green Hardhat 3 certification does **not** automatically replace the root Hardhat 2 toolchain. Root cutover requires the remaining production governance and upgrade-simulation tooling to be ported and parity-certified before legacy tooling is deprecated.
