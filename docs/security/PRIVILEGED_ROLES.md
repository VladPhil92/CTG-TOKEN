# Privileged Roles

All ecosystem contracts (`CTGOneV3`, `CTGAccounting`, `CTGBooking`,
`CTGRewards`, `CTGStaking`) use OpenZeppelin `AccessControlUpgradeable`.
Every role below can be granted/revoked by any account holding
`DEFAULT_ADMIN_ROLE` on that contract (the AccessControl root role,
implicitly held by whoever `initialize()` was called with).

**Current holder for every role on every contract is `unverified`** for the
mainnet asset (see `deployments/polygon-mainnet.json`) and was not
re-verified on-chain for the testnet addresses in this pass. Do not
treat any address in `documentation/` as authoritative for who currently
holds these roles — check on-chain (`hasRole(ROLE, address)`) or the
registry once it is filled in.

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
| `RECORDER_ROLE` *(added this pass)* | Call `recordTransaction()` to write an accounting entry | Previously **unrestricted** — see `docs/audit/01-findings.md` finding E. Now the only accounts that should hold this are the admin (bootstrap) and any ecosystem contract legitimately auto-recording on users' behalf |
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
