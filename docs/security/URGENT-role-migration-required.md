# URGENT: Finish the role migration off the deployer key

**For: whoever holds the deployer private key
(`0x0c041d358f98c7059c1635d32a3e4b728cab6534`) for the CTG One mainnet
deployment.**

**Written: 2026-08-26, based on live on-chain checks against Polygon
mainnet (chain ID 137) via the PolygonScan/Etherscan API and direct
`hasRole()` calls — not assumptions.** Full raw data is in
`deployments/polygon-mainnet.json`; the audit write-up is
`docs/audit/01-findings.md` finding H11.

## The one-sentence version

The 48-hour timelock protecting CTG One's admin actions can currently be
**bypassed entirely** by the same deployer key it's supposed to check,
because `UPGRADER_ROLE` (and, on the token, `FEE_MANAGER_ROLE`) were never
moved off that key when `DEFAULT_ADMIN_ROLE` was.

## What's actually confirmed on-chain

Direct `hasRole(role, address)` calls (ground truth — not reconstructed
from logs) against all 5 live ecosystem proxies:

| Contract | Address | `DEFAULT_ADMIN_ROLE` on deployer? | `UPGRADER_ROLE` on deployer? |
|---|---|---|---|
| CTGOneV3 (token) | `0xe4200d6beD0DB8E720Cbb840c572182676515132` | ❌ no (correctly on timelock) | ⚠️ **yes** |
| CTGAccounting | `0xfc65eacf3d1226bae2eef82eed3981061f332d1b` | ❌ no | ⚠️ **yes** |
| CTGRewards | `0x2a44d82c3c6cda9859039498669a803e544f0148` | ❌ no | ⚠️ **yes** |
| CTGStaking | `0x53c6549cc822cfbd1dc7e31119f78fce13bd75b8` | ❌ no | ⚠️ **yes** |
| CTGBooking | `0x8a1190f69b2b232881bf94500b6d12023faded4f` | ❌ no | ⚠️ **yes** |

Additionally, on the token only: `FEE_MANAGER_ROLE` is also still solely
on the deployer EOA (can change transfer fees / anti-whale limits / fee
recipient with zero delay), and `PAUSER_ROLE` is held by both the deployer
EOA and `CTGEmergencyController` (`0x4e27cfe6c68e1178f594c1bb641e28026ac22151`)
— the latter is intentional, the former is a smaller, lower-severity
leftover.

And the timelock itself (`CTGOneGovernance`,
`0x716c59fc3243085cb2cb44deb07772f2f9ed336c`) has **no Safe/multisig
behind it yet** — `PROPOSER_ROLE`, `EXECUTOR_ROLE`, and `CANCELLER_ROLE`
on it are all held solely by the same deployer EOA. So even the "48h
delay" path is, today, one key acting alone with a clock attached — not
a second independent party who could contest a bad proposal.

**Net effect:** the deployer key can, right now, with no delay and no
second signer:
- Push a UUPS upgrade to any of the 5 ecosystem contracts (replace the
  entire logic, including how balances/escrow/staking are computed).
- Change the token's transfer fee, fee recipient, or anti-whale limits.
- (Also propose+execute through the timelock alone, but that's the
  smaller issue next to the above.)

This is not a hypothetical risk model — it's the actual current state of
a token with real holders and real value on Polygon mainnet.

## What needs to happen (someone with the deployer key must do this — not this repo, not this session)

This session has no access to the deployer private key, and would not
execute on-chain transactions even if it did (a hard rule for this
repository's automated work). The following needs a human, using that
key, likely via a script or a tool like Etherscan's "Write Contract" UI
(once each contract's proxy is verified — implementations already are) or
`ethers.js`/`cast`:

1. **Grant `UPGRADER_ROLE` to the timelock, then revoke it from the
   deployer EOA, on all 5 proxies:**
   - Role hash: `UPGRADER_ROLE = keccak256("UPGRADER_ROLE")` =
     `0x189ab7a9244df0848122154315af71fe140f3db0fe014031783b0946b8c9d2e3`
   - Timelock address: `0x716c59fc3243085cb2cb44deb07772f2f9ed336c`
   - On each of: `0xe4200d6beD0DB8E720Cbb840c572182676515132` (token),
     `0xfc65eacf3d1226bae2eef82eed3981061f332d1b` (Accounting),
     `0x2a44d82c3c6cda9859039498669a803e544f0148` (Rewards),
     `0x53c6549cc822cfbd1dc7e31119f78fce13bd75b8` (Staking),
     `0x8a1190f69b2b232881bf94500b6d12023faded4f` (Booking):
     call `grantRole(UPGRADER_ROLE, timelock)` then
     `revokeRole(UPGRADER_ROLE, deployer)`.
   - Since `DEFAULT_ADMIN_ROLE` on each of these is now the timelock, not
     the deployer, **this grant/revoke pair itself has to go through the
     timelock** (`schedule(...)` now, `execute(...)` after the 48h
     delay) — the deployer EOA can no longer call `grantRole` directly on
     these contracts. Plan for the 48h window.

2. **Grant `FEE_MANAGER_ROLE` to the timelock, then revoke it from the
   deployer EOA, on the token:**
   - Role hash: `FEE_MANAGER_ROLE = keccak256("FEE_MANAGER_ROLE")` =
     `0x6c0757dc3e6b28b2580c03fd9e96c274acf4f99d91fbec9b418fa1d70604ff1c`
   - Same contract (token) and same timelock-scheduling requirement as
     above.

3. **Revoke `PAUSER_ROLE` from the deployer EOA on the token** (leaving
   only `CTGEmergencyController` able to pause) — lower urgency than 1/2,
   but worth doing in the same batch of timelock proposals:
   - Role hash: `PAUSER_ROLE = keccak256("PAUSER_ROLE")` =
     `0x65d7a28e3265b37a6474929f336521b332c1681b933f6cb9f3376673440d862a`

4. **Establish a real Safe as the timelock's proposer/executor/canceller,
   replacing the single deployer EOA.** This is the deeper fix —
   `scripts/deploy-with-governance.js` in this repo already refuses to
   accept anything but a real deployed Safe address for exactly this
   reason (see `docs/audit/01-findings.md` finding M2). Until this is
   done, item 1's "protection" is still ultimately one key with a delay
   attached, not real multi-party oversight.

5. **Separately, once (1) is done safely: upgrade `CTGAccounting`**
   (`0xfc65eacf3d1226bae2eef82eed3981061f332d1b`) to this repo's fixed
   implementation. The live contract today has no access control on
   `recordTransaction()` and still fabricates a $1/CTG valuation when no
   oracle price is set (see `docs/audit/01-findings.md` C2/C3/H10) — real,
   currently-exploitable issues, independent of the role-migration gap
   above. After upgrading, call `migrateRecorderRoleAndOracleAge()` per
   finding H9's migration note (it's a one-time, `reinitializer(2)`-guarded
   function specifically added for this situation).

## Not urgent, but worth deciding

`CTGOneV4` (`0xc8fd1ce724a3ca801df4a68e0066a8eed68cb500`) and
`CTGBuybackBurn` (`0x587b41cb32d4ca5a01cd9ac5ad1415275a7d5ef1`) are two
verified, deployed contracts that don't exist anywhere in this GitHub
repository. `CTGOneV4` in particular looks like a prepared (but not
currently active) upgrade target for the token. Whoever deployed them
should let this repo's maintainers know what they're for, so the registry
and this repo's contract set stay in sync with what's actually live.

## Confidence in this data

Every address and role result above was checked via a direct
`hasRole(bytes32,address)` call through the PolygonScan/Etherscan API
against the live Polygon mainnet contracts, and cross-checked (for the
token's implementation) against a second, independent public RPC. None of
it is inferred from documentation, event logs alone, or assumption. The
full raw verification record, including the exact API calls used, is in
`deployments/polygon-mainnet.json`.
