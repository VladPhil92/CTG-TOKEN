# Governance Architecture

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

## Current state (as of this remediation pass)

- `contracts/CTGOneGovernance.sol` exists and is a correct, minimal
  `TimelockController` wrapper.
- `scripts/deploy-with-governance.js` wires a timelock in front of
  `CTGOneV3`, but its `MULTISIG_OWNERS` previously defaulted to
  `[deployerAddress]` — a single EOA — while every log line and the saved
  deployment JSON called it a "multi-sig". That is not a multisig; a
  compromised or simply lost deployer key would have been a single point
  of failure for the entire governance chain. **Fixed in this pass**, in
  two rounds: the first fix still accepted a comma-separated list of
  independent EOAs as an alternative to a Safe address, but an automated
  review on this PR correctly pointed out that TimelockController's
  proposer/executor roles are OR, not threshold — giving several EOAs
  that role means any *one* of them alone can propose and execute, so a
  list of EOAs is several independent single points of failure, not a
  multisig, even though it looks like one from the config. The script now
  requires `SAFE_ADDRESS` (a real deployed Safe/threshold-wallet address)
  as the *only* accepted input, and throws before deploying anything if
  it's unset or equals the deployer's own address.
- **Not done in this pass, and out of scope for it**: actually deploying a
  Safe, actually running `deploy-with-governance.js`, or transferring any
  existing role on the live mainnet or testnet contracts to a timelock.
  Per R0.1, no on-chain action was taken. This is a manual, human-approved
  procedure for later.
- `CTGOneV3`/`CTGAccounting`/`CTGBooking`/`CTGStaking`/`CTGRewards` roles
  today are, as far as this pass could determine, held by EOA(s) (see
  `docs/security/PRIVILEGED_ROLES.md` — exact current holders are
  `unverified` for the mainnet contract).

## Why this matters before "mainnet ready"

CTG One already has a live mainnet token with real holders. Until
`DEFAULT_ADMIN_ROLE`/`UPGRADER_ROLE` (on whichever contract turns out to
actually be the mainnet implementation, once that's confirmed — see
`deployments/polygon-mainnet.json`) sit behind a real Safe + timelock, a
single compromised or lost key is a single point of total failure:
pause/unpause, upgrade, fee configuration, and (on the ecosystem contracts)
escrowed booking funds and staking penalties/treasury routing are all
reachable from that one key today.
