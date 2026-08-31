# Governance Architecture

> **⚠️ See `docs/security/URGENT-role-migration-required.md` first.** The
> "Current state" section below documents a confirmed, currently-live gap
> (`UPGRADER_ROLE`/`FEE_MANAGER_ROLE` still on the deployer EOA on all 5
> mainnet proxies) that needs action from whoever holds that key.

## Target model

```
Gnosis Safe (N-of-M independent signers)
        |
        v
TimelockController (CTGOneGovernance.sol, 48h delay)
        |
        v
DEFAULT_ADMIN_ROLE / UPGRADER_ROLE
  on CTGOneV3, CTGAccounting, CTGBooking, CTGRewards, CTGStaking
```

- **Safe** — the only entity that can propose/execute through the timelock.
  Must be a real deployed Gnosis Safe contract with multiple independent
  signers, not a single EOA and not a list containing the deployer's own
  key as its only member.
- **TimelockController** (`contracts/CTGOneGovernance.sol`, a thin wrapper
  around OpenZeppelin's `TimelockController`) — enforces a 48h delay
  between an admin action being proposed and being executable, giving
  holders/observers a window to notice and react to a proposed upgrade or
  privileged change.
- **`DEFAULT_ADMIN_ROLE` / `UPGRADER_ROLE`** on each ecosystem contract —
  held by the timelock, not by any EOA, once this model is live.

`PAUSER_ROLE` is deliberately kept separate from this chain: an emergency
pause needs to be fast (seconds/minutes), while the timelock is
deliberately slow (48h) for everything else. A reasonable target is a
smaller, dedicated multisig (or a single well-secured hot key with strict
monitoring) holding only `PAUSER_ROLE`, unable to upgrade, mint, or move
funds — its blast radius if compromised is "the token is frozen," not
"funds are gone."

## Current state (confirmed on-chain, 2026-08-26)

The target model above is **partially live** on mainnet — further along
than "roles held by EOA(s), unverified" (this section's prior status), but
one full layer short of the target, in a way that currently matters.

- **A real `TimelockController` is deployed and wired in.**
  `CTGOneGovernance` is live at `0x716c59fc3243085cb2cb44deb07772f2f9ed336c`
  (deployed by the same deployer EOA shortly after the 5 ecosystem
  proxies). `DEFAULT_ADMIN_ROLE` on all 5 ecosystem proxies (`CTGOneV3`,
  `CTGAccounting`, `CTGRewards`, `CTGStaking`, `CTGBooking`) has been
  correctly **migrated to this timelock and revoked from the deployer
  EOA** — confirmed via direct `hasRole()` calls against each proxy, not
  inferred.
- **There is no Safe yet — the timelock's own roles are a single EOA.**
  `PROPOSER_ROLE`, `EXECUTOR_ROLE`, and `CANCELLER_ROLE` on
  `CTGOneGovernance` are *all* held solely by the deployer EOA
  (`0x0c041d358f98c7059c1635d32a3e4b728cab6534`). TimelockController's
  roles are OR, not threshold (see M2 above), so this one key alone can
  propose and execute any timelocked action after the 48h delay — there
  is no independent second party who could contest or block a bad
  proposal in that window. This is "single EOA → Timelock → roles", not
  yet "Safe (N-of-M) → Timelock → roles".
- **`UPGRADER_ROLE` (and, on the token, `FEE_MANAGER_ROLE`) were never
  migrated at all** — on **all 5** ecosystem proxies, the deployer EOA
  alone still holds `UPGRADER_ROLE`, and the timelock holds none of it.
  Practically, this means the timelock's 48h delay is currently
  decorative for upgrades and fee changes: the same key that could
  propose through the timelock can instead act immediately via
  `UPGRADER_ROLE`/`FEE_MANAGER_ROLE`, bypassing it entirely. This is the
  most urgent open item in the whole audit — see
  `docs/audit/01-findings.md` H11 and
  `docs/audit/04-mainnet-readiness-checklist.md`'s "Manual Actions
  Required" section for exactly what needs to change and why it requires
  the deployer-key holder to act (not something fixable from this repo).
  `PAUSER_ROLE` on `CTGOneV3` is held by both the deployer EOA and
  `CTGEmergencyController` (a small, non-upgradeable, non-proxy contract
  at `0x4e27cfe6c68e1178f594c1bb641e28026ac22151` not present in this
  repo's source, whose `EMERGENCY_ROLE` holder can pause/unpause the
  token) — the `EmergencyController` grant is intentional and matches the
  design in this document; the deployer also retaining `PAUSER_ROLE` is a
  smaller, lower-severity leftover (pausing moves no funds and changes no
  logic).
- `scripts/deploy-with-governance.js`'s `SAFE_ADDRESS`-only requirement
  (see M2 in `01-findings.md`) remains correct and unchanged — it was not
  re-run against mainnet; the timelock currently live was deployed by
  some other process not captured in this repo's git history.
- Per R0.1, no on-chain action (role grant/revoke, Safe deployment, or
  otherwise) was taken by this repository's automated passes at any point,
  including this one. Everything above was read via `hasRole()` calls,
  not assumed or inferred from documentation.

## Why this matters before "mainnet ready"

CTG One already has a live mainnet token with real holders — this is no
longer a hypothetical (`contracts/CTGOneV3.sol` is a confirmed exact match
to the live implementation at `0xe4200d6beD0DB8E720Cbb840c572182676515132`;
see `deployments/polygon-mainnet.json`). `DEFAULT_ADMIN_ROLE` is already
behind the timelock on all 5 ecosystem proxies — real progress. But
`UPGRADER_ROLE`, and on the token also `FEE_MANAGER_ROLE`, are not, and
the timelock's own proposer/executor/canceller roles are a single EOA, not
a Safe. Until both of those close, that one deployer key remains a single
point of total failure *today*, not just in a future risk scenario:
upgrade, fee configuration, and pause are all reachable from it with no
delay, and the timelock's 48h window doesn't apply to any of them. This is
the top-priority item blocking "mainnet ready" — see
`docs/audit/01-findings.md` H11.
