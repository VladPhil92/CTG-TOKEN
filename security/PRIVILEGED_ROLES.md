# Privileged Roles

> **⚠️ See `docs/security/URGENT-role-migration-required.md` first.** The
> table below shows a confirmed, currently-live gap on mainnet
> (`UPGRADER_ROLE`/`FEE_MANAGER_ROLE` still on the deployer EOA) that
> needs action from whoever holds that key.

All ecosystem contracts (`CTGOneV3`, `CTGAccounting`, `CTGBooking`,
`CTGRewards`, `CTGStaking`) use OpenZeppelin `AccessControlUpgradeable`.
Every role below can be granted/revoked by any account holding
`DEFAULT_ADMIN_ROLE` on that contract (the AccessControl root role,
implicitly held by whoever `initialize()` was called with).

**Current holders are now confirmed on-chain for the mainnet asset**, via
direct `hasRole(ROLE, address)` calls against all 5 live ecosystem proxies
(ground truth, not reconstructed from event logs — see
`deployments/polygon-mainnet.json`'s `governance` section for the raw
per-contract results). Testnet-address role holders were not re-verified
in this pass. Do not treat any address in `documentation/` as
authoritative for who currently holds these roles — check on-chain or the
registry.

**Confirmed mainnet role holders (as of 2026-08-26):**

| Role | Contract(s) | Deployer EOA `0x0c04...b534` | Timelock `0x716c...d336c` | `CTGEmergencyController` `0x4e27...c2215` |
|---|---|---|---|---|
| `DEFAULT_ADMIN_ROLE` | all 5 proxies | ❌ no | ✅ yes | — |
| `UPGRADER_ROLE` | all 5 proxies | ⚠️ **yes — not migrated** | ❌ no | — |
| `FEE_MANAGER_ROLE` | `CTGOneV3` only | ⚠️ **yes — not migrated** | ❌ no | — |
| `PAUSER_ROLE` | `CTGOneV3` only | ⚠️ yes (also still holds it) | ❌ no | ✅ yes (intentional) |
| `RECORDER_ROLE` | `CTGAccounting` only | ❌ no (never granted — deployed implementation predates this role) | ❌ no | — |

`DEFAULT_ADMIN_ROLE` is correctly on the timelock everywhere. **`UPGRADER_ROLE`
and (on the token) `FEE_MANAGER_ROLE` were never migrated off the deployer
EOA on any of the 5 proxies** — see `01-findings.md` H11 for the full
writeup and `04-mainnet-readiness-checklist.md`'s "Manual Actions
Required" for what needs to happen and who needs to do it (a human with
the deployer key — this cannot be fixed from this repo alone).

## CTGOneV3.sol (token)

| Role | Power | Risk if compromised |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Grant/revoke all other roles; set fee recipient, accounting contract | Total control of the token's privileged surface |
| `PAUSER_ROLE` | Pause/unpause all transfers | Can freeze the token (denial of service) or, more importantly, *fail* to pause during an incident |
| `UPGRADER_ROLE` | Authorize a UUPS upgrade (`_authorizeUpgrade`) | Can replace the entire contract's logic, including balances' semantics |
| `FEE_MANAGER_ROLE` | Set transfer fee rate/recipient, anti-whale limits, whitelist | Can redirect fee revenue or block specific accounts from receiving funds via wallet/whale limits |

## CTGAccounting.sol

| Role | Power | Risk if compromised |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Grant/revoke roles, set price oracle, toggle auto-tracking | Can point the price oracle at a malicious source |
| `RECORDER_ROLE` *(added this pass)* | Call `recordTransaction()` to write an accounting entry | Previously **unrestricted** — see `docs/audit/01-findings.md` finding C2. Now the only accounts that should hold this are the admin (bootstrap) and any ecosystem contract legitimately auto-recording on users' behalf. **Not deployed to mainnet yet**: the live `CTGAccounting` proxy (`0xfc65eacf3d1226bae2eef82eed3981061f332d1b`) runs the pre-fix implementation, which has no `RECORDER_ROLE` at all — `recordTransaction()` is still open to any wallet in production today. See `01-findings.md` H10. |
| `ORACLE_ROLE` | Push USD/other currency exchange rates | Can misprice every subsequent accounting entry and tax report |
| `ACCOUNTANT_ROLE` | Set taxable transaction types, tax reporting threshold | Can misclassify what's taxable |
| `AUDITOR_ROLE` | Finalize tax reports | Can lock in an incorrect tax report |
| `UPGRADER_ROLE` | Authorize a UUPS upgrade | Full logic replacement |

## CTGBooking.sol

| Role | Power | Risk if compromised |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Grant/revoke roles, register/deactivate service providers, set platform commission/wallet | Can redirect commission revenue, add fraudulent providers |
| `BOOKING_MANAGER_ROLE` | Configure cancellation-rule tables | Can change refund economics after the fact |
| `ARBITRATOR_ROLE` | Resolve disputes (`resolveDispute`), decide refund amounts | Direct control over escrowed user/provider funds in a dispute |
| `SERVICE_PROVIDER_ROLE` | (grant-only marker role for providers, not gate-checked broadly in this pass's read) | Low on its own |
| `UPGRADER_ROLE` | Authorize a UUPS upgrade | Full logic replacement, including escrow-handling logic |

## CTGStaking.sol

| Role | Power | Risk if compromised |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Grant/revoke roles, `setTreasury()` *(added this pass)* | Can redirect where early/emergency withdrawal penalties go |
| `STAKING_MANAGER_ROLE` | Configure reward interval, penalties, compounding interval | Can raise penalties or change reward timing |
| `POOL_MANAGER_ROLE` | Create/configure staking pools (APY, caps) | Can set an unsustainable APY or misconfigure a pool |
| `UPGRADER_ROLE` | Authorize a UUPS upgrade | Full logic replacement, including how principal vs. rewards are tracked |

## CTGRewards.sol

| Role | Power | Risk if compromised |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Grant/revoke roles | Total control |
| `REWARDS_MANAGER_ROLE` | Configure reward/cashback parameters | Can inflate cashback economics |
| `PARTNER_ROLE` | Report settlement amounts that drive cashback (see finding H in `docs/audit/01-findings.md` — **not fixed in this pass**) | A malicious or compromised partner can currently influence cashback issuance without independent verification against a real booking/settlement; this needs the idempotent, booking-linked redesign GPT's audit prompt describes before it should be trusted with real value |
| `UPGRADER_ROLE` | Authorize a UUPS upgrade | Full logic replacement |

## Target model (not yet implemented — see `GOVERNANCE_ARCHITECTURE.md`)

`DEFAULT_ADMIN_ROLE` and `UPGRADER_ROLE` on every contract above should end
up held by a Safe multisig behind a `TimelockController`, not a single EOA.
`PAUSER_ROLE` (emergency-only, no fund movement) is the one role reasonable
to keep on a faster-response hot-wallet/EOA separate from the timelocked
admin path, per `docs/security/GOVERNANCE_ARCHITECTURE.md`.
