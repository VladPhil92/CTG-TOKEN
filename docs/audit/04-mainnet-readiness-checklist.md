# Mainnet Readiness Checklist

Status as of this remediation pass (`audit/ctg-token-remediation` work,
committed to branch `claude/ctg-one-token-analysis-zlqaiq`). Checked items
were verified in this pass, not assumed.

- [x] `npm ci` works on a clean checkout
- [x] `npx hardhat compile` works (58 Solidity files, no errors)
- [x] Unit/integration tests run: **111/111 passing** (up from 104/111 at
      baseline; the remaining 7 were fixed across this pass -- 3 ethers
      v5-vs-v6 syntax bugs (M5), 2 incorrect expected values (M6), 2 test
      setup gaps in staking/booking fixtures (M7) -- see `01-findings.md`)
- [x] Slither: run locally (`pip install slither-analyzer && slither .
      --config-file slither.config.json`) -- 0 High severity findings in
      `contracts/` (excluding `contracts/experimental/`, `contracts/test/`,
      and `node_modules`). Found and fixed a real ~19-site unchecked-ERC20-
      transfer pattern in the process (H8). 28 Medium findings remain,
      documented as a follow-up in `01-findings.md` H8, not blocking.
- [ ] `npm audit` / `npm run test:coverage` (beyond the ad-hoc `npx hardhat
      coverage` run recorded in `01-findings.md` M7's verification) — not
      formally run as part of this checklist. **Run before treating
      anything as mainnet-ready.**
- [x] CI passes end-to-end on GitHub Actions — confirmed on this PR's head
      commit (`5e51d00`): all 6 jobs green (Lint Code, Compile Contracts,
      Run Tests, Code Coverage, Security Audit, Generate Documentation).
      Getting there took several rounds of real, pre-existing gaps this
      pass found and fixed: no solhint/ESLint config existed at all; 7 of
      the 111 tests were failing for reasons unrelated to this PR's other
      changes (`01-findings.md` M5-M7); `npm ci` wasn't in sync for npm 11
      (used inside the Slither action's container); the "Generate gas
      report" step used a `--report-gas` flag Hardhat never recognized;
      `hardhat-docgen` was never `require()`'d so the `docgen` task didn't
      exist; Slither's `fail-on` defaulted to `all` (failing on
      informational notes inside unmodified OpenZeppelin code); and the
      SARIF-upload step needed `security-events`/`actions` permissions
      this workflow never granted, plus GitHub code scanning turned out to
      not be enabled for this repo at all (a repo-admin setting, now
      `continue-on-error: true` rather than blocking on it -- see H8 and
      the "Manual Actions Required" section below).
- [x] No automatic Mainnet deployment exists in CI (`C1`, fixed)
- [x] Mainnet contract is fully registered in a source of truth — **done**:
      with a working PolygonScan/Etherscan API key, `deployments/polygon-mainnet.json`
      now records the confirmed deployer, deployment block/tx, and an
      implementation address for `CTGOneV3` that is a byte-for-byte source
      match to `contracts/CTGOneV3.sol` in this repo, plus the full 5-proxy
      ecosystem map (Accounting/Rewards/Staking/Booking) and 3 additional
      mainnet-only contracts not present in this repo at all
      (`CTGEmergencyController`, `CTGOneV4`, `CTGBuybackBurn`). See that
      file's `ecosystem`/`otherMainnetContracts`/`governance` sections.
      Still `unverified`: the QuickSwap V2 pair/LP data (`dex` section).
- [ ] Frontend does not use a placeholder/testnet address for production —
      **not done**: `frontend/App.jsx` and the widget components were not
      touched this pass (Phase 9 of the source prompt was not reached).
      Still points at testnet addresses; needs the network-config
      centralization work before it's safe to call "production-ready".
- [ ] Frontend has no hardcoded test-transfer buttons — not audited this
      pass.
- [x] No `$1` fallback for CTG valuation (`C3`, fixed in this repo) — **not
      yet live on mainnet**: the deployed `CTGAccounting`
      (`0xfc65eacf3d1226bae2eef82eed3981061f332d1b`) still runs the pre-fix
      implementation with this exact bug. See `01-findings.md` H10.
- [x] `recordTransaction` is not open to any wallet (`C2`, fixed in this
      repo) — **not yet live on mainnet**, same deployed implementation as
      C3 above. See `01-findings.md` H10.
- [x] Staking penalty goes to a treasury, not back to the user (`H3`, fixed
      in this repo) — **not applicable to the live mainnet `CTGStaking`**:
      it runs a different implementation that already routes penalties to
      a `treasuryWallet` and never had this bug. See `01-findings.md` H10.
- [ ] Reward reserve separated from principal (`H7`) — **not done**, see
      `01-findings.md`
- [x] `createBookingWithSplits` no longer calls `this.createBooking` (`H1`,
      fixed in this repo) — **not applicable to the live mainnet
      `CTGBooking`**: it runs a different implementation that already
      avoids this bug. See `01-findings.md` H10.
- [ ] `UPGRADER_ROLE`/`FEE_MANAGER_ROLE` migrated off the deployer EOA to
      the timelock on all 5 live mainnet proxies (`H11`) — **URGENT, not
      done.** `DEFAULT_ADMIN_ROLE` was correctly moved to
      `CTGOneGovernance` (`0x716c59fc3243085cb2cb44deb07772f2f9ed336c`) on
      all 5 proxies, but `UPGRADER_ROLE` (and, on the token, also
      `FEE_MANAGER_ROLE`) is still held solely by the deployer EOA
      (`0x0c041d358f98c7059c1635d32a3e4b728cab6534`) on every one of them —
      the timelock's 48h delay is currently bypassable. The timelock's own
      `PROPOSER_ROLE`/`EXECUTOR_ROLE`/`CANCELLER_ROLE` are also all held by
      that same single EOA, not a Safe. See `01-findings.md` H11 and
      `docs/security/GOVERNANCE_ARCHITECTURE.md`. **Requires the
      deployer-key holder to act — see "Manual Actions Required" below.**
- [ ] Cashback/rewards are idempotent and booking-linked (`H6`) — **not
      done**, see `01-findings.md`
- [x] `CTGOneV3Optimized` cannot be deployed accidentally — moved to
      `contracts/experimental/`, not referenced by any deploy script, its
      unsafe assembly removed regardless
- [x] Snapshot doesn't appear as a feature where it doesn't exist (`M3`,
      fixed)
- [x] Governance script no longer calls a single EOA a "multisig" (`M2`,
      fixed)
- [ ] Subgraph matches the real ABI — **not audited this pass** (Phase 10
      of the source prompt was not reached; `subgraph/` still targets
      Amoy only and was not cross-checked against current contract events)
- [x] README separates production/testnet/experimental
- [x] Privileged roles documented (`docs/security/PRIVILEGED_ROLES.md`)
- [x] No secrets found committed in the repository (checked `.env`
      patterns, hardcoded private keys, `.openzeppelin/` manifest files —
      the only long hex strings found there are bytecode-hash map keys,
      not credentials; `hardhat.config.js` sources its key only from
      `process.env.PRIVATE_KEY`)
- [x] No Mainnet transaction was executed in this pass (all on-chain reads
      were `eth_call`/`eth_getCode`/`eth_getStorageAt`/`getsourcecode`/
      `txlist` against public RPCs and the PolygonScan/Etherscan API; no
      `deployProxy`, `upgradeProxy`, `upgradeToAndCall`, `grantRole`,
      `revokeRole`, or any other state-changing call was made)

## Not attempted this pass — explicitly out of scope, not silently skipped

- GitHub branch protection on `main` (Phase 17 of the source prompt) — this
  session has no GitHub admin API access to configure it. **Manual action
  required**: a repo admin should enable "require pull request",
  "require status checks", "no force push", "no branch deletion", "require
  review before merge" on `main`.
- GitHub code scanning (Settings -> Security -> Code security and
  analysis) is not enabled for this repository — confirmed via CI logs
  (`github/codeql-action/upload-sarif` fails with "Code scanning is not
  enabled for this repository"). This is a repo-admin setting, not
  something a workflow can turn on. **Manual action required**: a repo
  admin should enable it so Slither's SARIF results actually show up
  under the repo's Security tab. Not blocking in the meantime: the
  "Upload SARIF file" step in both `ci-cd.yml` and `mainnet-release.yml`
  is `continue-on-error: true` -- the real security gate is the "Run
  Slither" step itself (`fail-on: high`), which doesn't depend on this
  setting.
- QuickSwap V2 pair/reserves/LP read-only audit (Phase 18) — not run;
  `deployments/polygon-mainnet.json`'s `dex` section is entirely
  `unverified`.
- Documentation sweep for "production ready"/"guaranteed APY"/etc. claims
  across `documentation/` and `documentation-archive/` (Phase 14/16 of the
  source prompt) — not run; see `01-findings.md` L3.

## Manual Actions Required (on-chain, human-signed — cannot be done by this session)

- **URGENT — `01-findings.md` H11**: on all 5 live mainnet proxies
  (`CTGOneV3`, `CTGAccounting`, `CTGRewards`, `CTGStaking`, `CTGBooking`),
  `UPGRADER_ROLE` is still held solely by the deployer EOA
  (`0x0c041d358f98c7059c1635d32a3e4b728cab6534`) and was never granted to
  the timelock (`0x716c59fc3243085cb2cb44deb07772f2f9ed336c`); on the
  token, `FEE_MANAGER_ROLE` has the same gap. The deployer key can
  currently authorize an upgrade or a fee change on the live token with no
  delay and no second party. Whoever holds that key needs to grant
  `UPGRADER_ROLE`/`FEE_MANAGER_ROLE` to the timelock (routed through the
  timelock's own `schedule`/`execute`, or directly if the timelock isn't
  the intended long-term holder of every role) and then revoke them from
  the deployer EOA, and separately establish a real Safe/multisig as the
  timelock's proposer/executor/canceller instead of that same one EOA.
  This session has no private key access and would not execute this even
  if it did (R0.1) — it requires a human with the deployer key.
- **Deploy the `CTGAccounting` fix (`01-findings.md` C2/C3/H9/H10)**: once
  `UPGRADER_ROLE` is safely behind the timelock, upgrade the live
  `CTGAccounting` proxy (`0xfc65eacf3d1226bae2eef82eed3981061f332d1b`) to
  this repo's fixed implementation and call
  `migrateRecorderRoleAndOracleAge()` per H9's migration note — the
  deployed contract is running the pre-fix code today (open
  `recordTransaction()`, `$1` oracle fallback).
- **Explain `CTGOneV4` (`0xc8fd1ce724a3ca801df4a68e0066a8eed68cb500`)**:
  this repo's maintainers should ask whoever deployed it what it is and
  whether it's intended to eventually replace `CTGOneV3` as the token's
  implementation — it isn't in this repo, and it isn't currently wired in
  (the proxy's implementation slot still points at `CTGOneV3`), but it
  exists and holds no privileged roles today, so it deserves an
  explanation rather than being left undocumented.

## Recommendation

**MAINNET HARDENING REQUIRED — and one item is time-sensitive.**

H5 is now resolved: `contracts/CTGOneV3.sol` is confirmed to be the real,
live mainnet token implementation (exact source match), and the mainnet
ecosystem is now fully mapped in `deployments/polygon-mainnet.json`. That
closes one major source of uncertainty this checklist previously carried.

It does not, however, move the overall status to `MAINNET READY FOR
CONTROLLED UPGRADE`. Two things now block that, and one of them (H11) is
not "more work to schedule" — it's a live gap on a token with real
holders:

1. **H11 (urgent):** `UPGRADER_ROLE`/`FEE_MANAGER_ROLE` on all 5 live
   proxies, and the timelock's own proposer/executor/canceller roles, are
   all still held by a single deployer EOA. The 48h timelock currently
   protects nothing, because the same key can act around it. This needs a
   human with the deployer key to act — see "Manual Actions Required"
   above — independent of any further code changes in this repo.
2. **H10:** the live `CTGAccounting` implementation is confirmed pre-fix
   (C2/C3 are exploitable today); `CTGRewards` still has H6's unresolved
   design gap; `H7` (staking reward-reserve separation) is unresolved in
   this repo entirely, regardless of what's deployed. Actually running
   Slither/coverage as a project-standard step (beyond the ad-hoc runs
   already recorded) is still outstanding too.

Once H11 is closed and C2/C3 are actually deployed to `CTGAccounting`,
this checklist's mainnet-specific blockers are essentially resolved; H6/H7
and the frontend/subgraph items remain separate, non-emergency follow-up
work.
