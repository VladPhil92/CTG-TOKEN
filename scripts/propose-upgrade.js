// Legacy entry point intentionally disabled.
//
// Earlier versions of this file connected to Polygon with a signer and could
// schedule or execute Timelock operations directly. Production governance is
// now evidence-first and transaction-free inside repository automation.
// Generate deterministic calldata with scripts/governance/*, review it, then
// submit the reviewed payload from the approved Safe/Timelock procedure.

console.error(
  [
    "Direct upgrade proposal submission from scripts/propose-upgrade.js is disabled.",
    "Use `npm run governance:plan -- --safe 0x...` for governance role convergence.",
    "Use `npm run governance:prepare-accounting -- --implementation 0x... --recorder 0x...` for CTGAccounting upgrade evidence.",
    "No repository script should schedule or execute Polygon mainnet governance transactions automatically.",
  ].join("\n")
);

process.exit(1);
