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
- [ ] Mainnet contract is fully registered in a source of truth — partially
      done: `deployments/polygon-mainnet.json` records everything that
      could be verified read-only; deployer, deployment block/tx,
      implementation address, admin, and source-verification status remain
      `unverified` (needs an Etherscan/PolygonScan API key — see that
      file's `deployment`/`proxy`/`verification` sections for exact curl
      commands)
- [ ] Frontend does not use a placeholder/testnet address for production —
      **not done**: `frontend/App.jsx` and the widget components were not
      touched this pass (Phase 9 of the source prompt was not reached).
      Still points at testnet addresses; needs the network-config
      centralization work before it's safe to call "production-ready".
- [ ] Frontend has no hardcoded test-transfer buttons — not audited this
      pass.
- [x] No `$1` fallback for CTG valuation (`C3`, fixed)
- [x] `recordTransaction` is not open to any wallet (`C2`, fixed)
- [x] Staking penalty goes to a treasury, not back to the user (`H3`, fixed)
- [ ] Reward reserve separated from principal (`H7`) — **not done**, see
      `01-findings.md`
- [x] `createBookingWithSplits` no longer calls `this.createBooking` (`H1`,
      fixed)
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
      were `eth_call`/`eth_getCode`/`eth_getStorageAt` against public RPCs;
      no `deployProxy`, `upgradeProxy`, `upgradeToAndCall`, or any
      state-changing call was made)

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

## Recommendation

**MAINNET HARDENING REQUIRED.**

Not `NOT READY` — real, confirmed bugs were fixed and CI's accidental-deploy
risk is closed. Not `TESTNET READY` either — that undersells the mainnet
work done. Not `MAINNET READY FOR CONTROLLED UPGRADE` — that would require,
at minimum: (a) resolving H5 (confirming what contract, if any in this
repo, the mainnet proxy actually runs), (b) actually running Slither/
coverage, (c) closing H6/H7, and (d) getting `DEFAULT_ADMIN_ROLE`/
`UPGRADER_ROLE` behind the Safe+Timelock model in
`docs/security/GOVERNANCE_ARCHITECTURE.md` instead of an EOA — none of
which happened in this pass, per its own scope limits and R0.1's
prohibition on any on-chain action.
