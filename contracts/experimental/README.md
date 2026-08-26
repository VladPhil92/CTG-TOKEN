# contracts/experimental/

Prototypes and design experiments that are **not** part of any deployment
path. Nothing here is referenced by `scripts/deploy*.js`,
`.github/workflows/mainnet-release.yml`, or the test suite's actual
deployment fixtures.

Rule: if a contract in this directory is ever promoted out of here, it must
go through the same review this remediation pass gave the rest of
`contracts/` first (access control audit, no unchecked inline assembly
touching balances/storage, upgrade-storage-layout review if upgradeable).
Don't wire a deploy script to a contract still living in this directory.

## CTGOneV3Optimized.sol

Gas-optimization prototype. Moved here during `audit/ctg-token-remediation`
because it contained two inline-assembly blocks flagged as unsafe:

- `unsafeBatchTransfer()` computed ERC-20 balance storage slots as
  `keccak256(caller(), 0)` / `keccak256(recipient, 0)`. In Yul,
  `keccak256(offset, size)` hashes a memory range, not scalar arguments --
  with `size == 0` this always hashes zero bytes and returns the same
  constant regardless of which account was involved. The function did not
  address the intended per-account balance slots at all; calling it would
  have read and written whatever happened to live at that one wrong slot,
  silently corrupting contract storage, on top of bypassing every ERC20
  check/event. It has been deleted outright (a safe equivalent,
  `batchTransferOptimized()`, already exists in the same contract).
- `calculateFee()` used `sload(config.slot)` to read
  `config.transferFeeRate`, relying on it being the struct's first field
  with no compiler-enforced guarantee. Replaced with a plain, type-checked
  field read.

Neither issue was reachable in production: this file was not called from
any deploy script or test. It is kept here as a prototype in case its
batch-transfer gas-optimization ideas are useful later, now with the unsafe
assembly removed.
