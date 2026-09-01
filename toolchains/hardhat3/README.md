# CTG-TOKEN Hardhat 3 Compatibility Lane

This directory is an isolated migration lane for Hardhat 3. It is **not** the production deployment toolchain and it is intentionally unable to connect to Polygon mainnet.

## Purpose

The root project remains the canonical Hardhat 2 / OpenZeppelin UUPS baseline while CTG has live Polygon proxies. This lane proves that the same Solidity sources can be built and exercised with the current Hardhat 3 runtime and OpenZeppelin Hardhat Upgrades API before any root-toolchain cutover.

## Pinned stack

- Hardhat `3.15.0`
- `@nomicfoundation/hardhat-toolbox-mocha-ethers` `3.0.7`
- `@nomicfoundation/hardhat-ethers` `4.0.15`
- OpenZeppelin Hardhat Upgrades `4.1.0`
- OpenZeppelin Contracts / Contracts Upgradeable `5.4.0`
- ethers `6.17.0`
- Node.js `>=22.10.0 <25`

OpenZeppelin Contracts are deliberately held at the repository's current 5.4 generation in this lane. Hardhat runtime migration and contract-library migration are separate risk domains.

## Source integrity

`npm run sync` deletes the generated local `contracts/` mirror and copies the repository root `../../contracts` directory byte-for-byte. It then writes SHA-256 fingerprints to `.source-manifest.json` and fails if any mirrored Solidity file differs from the root source.

The generated mirror, artifacts, cache, OpenZeppelin network files and node_modules are ignored by Git.

## Commands

From `toolchains/hardhat3`:

```bash
npm install
npm run build
npm run test
npm run check
```

From the repository root, use the wrapper commands documented in the root `package.json` after this phase.

## Safety boundary

This Hardhat 3 config contains only an in-memory EDR simulated network. It must not contain:

- Polygon RPC endpoints;
- `PRIVATE_KEY` or signer configuration;
- Defender relayers;
- Safe/Timelock execution code;
- deployment or upgrade commands targeting chain 137.

The smoke suite deploys a fresh local UUPS proxy only. It validates initialization, supply and UPGRADER_ROLE behavior without touching any deployed CTG contract.

## Cutover criteria

The root Hardhat 2 toolchain can be considered for replacement only after all of the following are true:

1. this lane installs reproducibly with a committed lockfile;
2. `npm run check` passes locally;
3. the existing CTGOneV3 and remediation suites are ported or behaviorally mirrored;
4. storage-layout and upgrade validation parity is proven;
5. governance preparation scripts use the Hardhat 3 connection/factory model;
6. live-source provenance gates remain unchanged;
7. no production signer is introduced into automated tooling.

Until then, Hardhat 3 is an assurance lane, not a production deployment path.
