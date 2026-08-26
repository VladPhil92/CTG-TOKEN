# Findings — audit/ctg-token-remediation

Every finding below was independently verified against this repository's
code (or, for the mainnet section, against live on-chain state) before
being acted on — none are taken on faith from the source prompt that
triggered this pass. Status is one of: **FIXED** (changed in this pass,
verified by recompiling / re-running tests), **DOCUMENTED** (real,
verified, deliberately not touched this pass — too large/risky to do
safely under the available time, or requires a decision only a human can
make), or **NOT FIXED** (real, verified, out of scope this pass).

## CRITICAL

### C1. CI could deploy a second, unrelated proxy/token to Polygon Mainnet on every push to `main`
**Status: FIXED.** `.github/workflows/ci-cd.yml` had a `deploy-mainnet` job
gated only on `needs: [test, coverage, security]` and
`if: github.ref == 'refs/heads/main'` — no human approval step inside the
workflow itself (a GitHub "environment" protection rule may or may not
have existed and was not something this session could verify). Given CTG
One already has a live mainnet token with real holders, an accidental or
malicious push to `main` deploying `scripts/deploy-v3.js --network polygon`
could have created a second, unrelated token/proxy. Removed both
`deploy-testnet` and `deploy-mainnet` jobs; added
`.github/workflows/mainnet-release.yml`, `workflow_dispatch`-only,
validation-only (compile/test/Slither, no deploy/upgrade call).

### C2. `CTGAccounting.recordTransaction()` had no access control
**Status: FIXED.** Any wallet could call it directly and inject arbitrary
accounting entries — fabricated transaction volume, PnL, and tax records,
with no relationship to any real transfer. Added `RECORDER_ROLE`, gated the
public entry point on it.

### C3. `CTGAccounting.autoTrackTransfer()` fabricated a $1/CTG valuation when no oracle price was set
**Status: FIXED.** `if (rate == 0) rate = 100000000; // Default $1 if no oracle`
silently recorded every transfer as if 1 CTG == $1 USD whenever the price
oracle hadn't posted a rate, corrupting PnL/tax-report math with a made-up
number instead of surfacing "unknown". Replaced with fail-closed behavior:
skip auto-tracking (no fabricated entry) when the rate is missing, invalid,
or older than a new `maxOracleAge` (default 1h).

### C4. `CTGOneV3Optimized.unsafeBatchTransfer()` computed the wrong storage slot entirely
**Status: FIXED.** `keccak256(caller(), 0)` in Yul hashes a *memory range*
(offset, size); with size `0` it always returns the same constant
regardless of caller/recipient. The function did not correctly address
per-account balance slots at all — every call would have read/written
whatever happened to live at that one wrong slot, corrupting arbitrary
contract storage, on top of bypassing every ERC20 check/event. Confirmed
unreachable in current deployments (not called by any script or test).
Deleted; contract moved to `contracts/experimental/`.

## HIGH

### H1. `CTGBooking.createBookingWithSplits()` was completely unusable, and would have misattributed bookings if it weren't
**Status: FIXED.** Called `this.createBooking(...)` — an external self-call
— while both functions carry `nonReentrant`. This collided with the
already-held reentrancy lock, so every call reverted. Had the guard not
caught it, `msg.sender` inside the inner call would have become this
contract's own address instead of the real caller, so `booking.traveler`
and the `transferFrom` source would have been wrong. Extracted a private
`_createBooking(traveler, ...)` called directly from both entry points.

### H2. `CTGBooking.cancelBooking()` double-subtracted the refund from escrow
**Status: FIXED.** `_issueRefund()` already does
`booking.escrowAmount -= refundAmount`; the caller then computed
`providerAmount = booking.escrowAmount - refundAmount` using the
already-decremented value. On a full refund this underflowed (Solidity
panic 0x11) and reverted the cancellation. Confirmed via the repo's own
integration test, which previously failed with exactly this panic and now
passes. Fixed by snapshotting escrow before `_issueRefund()` runs.

### H3. `CTGStaking.emergencyUnstake()` sent the early-withdrawal penalty back to the same user
**Status: FIXED.** `ctgToken.transfer(_msgSender(), penalty)` — the code
comment said "Send penalty to admin", but `_msgSender()` inside this
function is the withdrawing user, so `withdrawAmount + penalty == amount`:
the "penalty" was deducted and then handed straight back, making it a
no-op. Added a `treasury` address + `setTreasury()`; penalty now goes
there. An already-initialized deployment has `treasury == address(0)`
until an admin calls `setTreasury()` once — `emergencyUnstake()` reverts
with `TreasuryNotSet()` rather than silently misdirecting funds in that
window.

### H4. `CTGAccounting.batchUpdateRates()` was unusable (same self-call pattern as H1)
**Status: FIXED (found during this pass, not in the source prompt).**
Called `this.updateExchangeRate(...)`, itself `onlyRole(ORACLE_ROLE)`; the
self-call's `msg.sender` becomes this contract's own address, which does
not hold `ORACLE_ROLE`, so every call reverted. Extracted
`_updateExchangeRate()`, called directly from both entry points.

### H5. Mainnet canonical contract does not obviously match any `.sol` in this repo
**Status: DOCUMENTED, not resolved.** Read-only on-chain verification
(two independent public RPCs) shows `0xe4200d6beD0DB8E720Cbb840c572182676515132`
on Polygon mainnet has `name/symbol/decimals/totalSupply/paused` matching
CTG One's documented figures, but its bytecode is a small (~90 byte)
custom proxy that does not match OpenZeppelin's `ERC1967Proxy`/
`TransparentUpgradeableProxy`, and the address in its raw storage slot 0
carries only ~170 bytes of code — too small to be a full ERC-20
implementation, and inconsistent with the standard EIP-1967 implementation
slot (which reads zero on both RPCs queried). Source verification via
PolygonScan/Etherscan API requires a key not available in this session;
the web UI blocks scripted requests (Cloudflare 403). See
`deployments/polygon-mainnet.json` for the full record and how to resolve
this. **No `.sol` file in this repo should be treated as "the" production
implementation until this is resolved.**

### H6. `CTGRewards`: partner-reported settlement amounts drive cashback with no independent verification
**Status: NOT FIXED — deferred.** `PARTNER_ROLE` holders can influence
cashback issuance based on self-reported amounts, without the idempotent,
booking-ID-linked settlement flow (booking exists → completed → amount
known → not yet processed → cashback calculated → marked processed)
described in the source audit prompt's section H. This is a real design
gap, but implementing it safely means touching the settlement/cashback
state machine in a contract this pass did not have time to review as
thoroughly as `CTGBooking`/`CTGStaking`/`CTGAccounting`. Left as a
follow-up rather than rushed. See `docs/security/PRIVILEGED_ROLES.md`.

### H7. `CTGStaking`: no separation between staked principal and a funded reward reserve
**Status: NOT FIXED — deferred.** There is currently no `rewardReserve`
concept, `fundRewards()`, or solvency getters
(`getPrincipalLiability()`/`isSolvent()`/etc.) — APY payouts are not
provably backed by anything other than the pool's own token balance, which
also holds other users' principal. This is a real design gap (raised in
the source audit prompt's section F) but is a larger architectural change
than the confirmed penalty-routing bug (H3), and this pass did not have
enough confidence in the full reward-accrual model to redesign it safely
under time pressure. Left as a follow-up.

## MEDIUM

### M1. `npm ci` was broken on a clean checkout
**Status: FIXED.** `hardhat-gas-reporter@^2.0.0` conflicted with
`@nomicfoundation/hardhat-toolbox@4.0.0`'s peer dependency on
`hardhat-gas-reporter@^1.0.8`. Every CI job failed at "Install
dependencies". Pinned to `^1.0.10` (dev-only tool; existing
`hardhat.config.js` `gasReporter` block is v1-API-compatible).

### M2. `scripts/deploy-with-governance.js` called a single EOA a "multisig"
**Status: FIXED.** `MULTISIG_OWNERS` defaulted to `[deployerAddress]`.
Script now requires `SAFE_ADDRESS` or a genuine multi-address
`MULTISIG_OWNERS`, and throws rather than silently deploying
single-key "governance". No governance deployment was run.

### M3. `SNAPSHOT_ROLE` referenced in deploy scripts for a feature `CTGOneV3` doesn't have
**Status: FIXED.** `scripts/deploy-v3.js` and `scripts/deploy-with-governance.js`
checked `hasRole(SNAPSHOT_ROLE, ...)` and `deploy-v3.js` recorded
`snapshot: true` in saved deployment metadata; `CTGOneV3.sol` defines no
such role or feature. Removed both. Also fixed a malformed
`DEFAULT_ADMIN_ROLE` hex literal (66 hex chars instead of 64) in both
scripts, replaced with `ethers.ZeroHash`.

### M4. Address/source-of-truth inconsistency across the repo
**Status: FIXED (structurally).** README, `documentation/`,
`documentation-archive/`, `frontend/`, and `scripts/` variously referenced
3 different historical testnet addresses for what they each called "the"
CTG contract, and none of them mentioned the real mainnet address at all.
Introduced `deployments/polygon-mainnet.json` + `polygon-amoy.json` as the
canonical registry and rewrote the root README around it. **Not done**:
sweeping every individual reference in `frontend/`, `sdk/`,
`documentation-archive/` (historical) to point at the registry — see
`docs/audit/04-mainnet-readiness-checklist.md` for what's outstanding.

### M5. `test/CTGEcosystem.test.js` used ethers v5 syntax against an ethers v6 project
**Status: FIXED.** `.sub()`/`.mul()` calls on values that are native
`BigInt` in ethers v6 threw `TypeError` before the underlying contract
logic was ever exercised, masking H2/H3's real bugs behind a JS error.
Rewrote as plain BigInt arithmetic. This is what let H2/H3's fixes
actually get verified by the existing test suite (2 previously-panicking
integration tests now pass).

### M6. Two test failures surfaced a real numeric mismatch instead of a syntax error
**Status: FIXED.** After M5's fix, "Should apply fees when enabled" and
"Should issue cashback correctly" in `test/CTGEcosystem.test.js` failed on
assertion value mismatches (not crashes) -- both confirmed to be incorrect
expected values in the test itself, not contract bugs:
- The fee test's expected fee-recipient balance only subtracted the two
  100,000 CTG transfers to `user1`/`user2` in the shared `beforeEach`, not
  the additional 1,000,000 CTG sent to `ctgStaking` for reward funding in
  that same `beforeEach` -- off by exactly that 1,000,000.
- The cashback test expected 1% ("Bronze tier" rate) but
  `CTGRewards.issueCashback()` uses
  `max(tierCashbackRates[tier], partner.cashbackPercentage)`, and the
  test's own `beforeEach` registers the partner with a 2% rate, which
  wins. Actual output (20 CTG on a 1000 CTG booking) was exactly 2% --
  correct contract behavior, wrong test expectation.

### M7. Two more pre-existing test failures, unrelated to any finding above
**Status: FIXED.** Both confirmed to be test setup bugs, not contract bugs:
- "Should provide travel benefits based on tier": the shared pool in this
  describe block's `beforeEach` had `maxStake = 10,000 CTG`, but the test
  tried to stake 50,000 CTG in one call to reach Gold tier, exceeding the
  pool's own per-stake cap (`CTGStaking.stake` correctly reverted
  `InvalidAmount()`). Raised the shared pool's `maxStake` to 100,000.
- "Should complete full travel booking flow with rewards" had three
  independent bugs, found one at a time as each was fixed and the next
  became visible: (1) `serviceDate` was computed from real wall-clock
  `Date.now()` rather than the Hardhat chain's own clock, and this describe
  block doesn't reset chain state between tests, so by the time this test
  ran the chain's `block.timestamp` (advanced by earlier tests'
  `time.increase()` calls) could already be past a `Date.now()`-based
  `serviceDate` -- switched to `(await time.latest()) + 7 * ONE_DAY`;
  (2) `completeBooking()`'s provider-triggered auto-complete path requires
  `block.timestamp >= serviceDate + 1 days`, but the test only advanced
  time by exactly 7 days (== `serviceDate`, not `serviceDate + 1 day`) --
  advanced by 8 days instead; (3) the booking's cashback payout
  (`completeBooking` -> `_processRewards` -> `CTGRewards.issueCashback`)
  reverted with `ERC20InsufficientBalance` because this test, unlike the
  standalone cashback test, never funded `CTGRewards` with any CTG --
  added the same funding transfer the other test already uses.

### M8. CI's "Generate Documentation" job was broken; its GitHub Pages step publishes the wrong directory
**Status: PARTIALLY FIXED.** `hardhat.config.js` never called
`require("hardhat-docgen")` even though the plugin is a listed
devDependency and `package.json`'s `docs:generate` script calls
`hardhat docgen` -- without the require, Hardhat never registers the
`docgen` task at all (`HH303: Unrecognized task 'docgen'`), so this job
failed on every run. Fixed by adding the require; verified locally
(`npx hardhat docgen` now exits 0 and writes to `docgen/`, and
`hardhat compile`/`hardhat test` are unaffected by the added plugin).
**Not fixed**: the same job's "Deploy to GitHub Pages" step (gated
`if: github.ref == 'refs/heads/main'`, so it never runs on a PR and
doesn't block this PR's CI) sets `publish_dir: ./docs` -- but
`hardhat-docgen`'s actual output directory is `docgen/`, not `docs/`.
As written, merging to `main` would publish this repository's markdown
documentation (`docs/audit/`, `docs/security/`, etc.) to GitHub Pages
instead of the generated Solidity API docs. Left for a maintainer to
decide the intended behavior (point `publish_dir` at `docgen/`, or
configure `hardhat-docgen`'s own `outputDir` to `docs/api` or similar)
rather than guessed at, since it's dormant on every branch but `main`
and doesn't affect this PR's mergeability.

## LOW / INFO

### L1. `CTGOneV3Optimized.calculateFee()` used unnecessary raw-storage assembly
**Status: FIXED** as part of C4's cleanup — replaced
`sload(config.slot)` with a plain `config.transferFeeRate` read. The
assembly bought no measurable benefit (a plain read of the same field
already happens two lines above) for the risk of silently reading the
wrong slot if the struct is ever reordered.

### L2. Misleading "assembly optimized" docstrings on functions that don't use assembly
**Status: FIXED.** `batchTransferOptimized()`'s docstring claimed assembly
usage; it only uses `unchecked` arithmetic with normal checked `_transfer`
calls. Corrected the comments.

### L3. Marketing/commercial claims not separated from implementation status
**Status: NOT FIXED — deferred.** The source audit prompt's section M/16
asks for a sweep of `documentation/` and `documentation-archive/` for
claims like "production ready", "100% sustainable", "guaranteed APY" and
tagging them FACT/ASSUMPTION/PROJECTION/TARGET or archiving with a
historical-status header. Not attempted in this pass — it's a large,
low-risk-but-high-volume documentation task (30+ files) that would have
crowded out the code/CI/contract fixes above; the root README rewrite at
least stops pointing readers at those documents as if they were current
status. Left as a clearly-scoped follow-up.

## Explicitly not attempted this pass (see checklist for full list)

Subgraph alignment (Phase 10 of the source prompt), frontend network-config
centralization (Phase 9), GitHub branch-protection configuration (Phase
17 — no admin API available to this session), QuickSwap pair/liquidity
read-only audit (Phase 18), and the CTGRewards/CTGStaking design changes
in H6/H7 above. None of these were silently skipped without a reason
recorded here or in `04-mainnet-readiness-checklist.md`.
