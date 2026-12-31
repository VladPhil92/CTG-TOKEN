# Staking as membership (no yield)

`contracts/CTGStakingMembership.sol` is a prepared, **not deployed** upgrade of the live
CTGStaking proxy (`0x53c6549cc822cfbd1dc7e31119f78fce13bd75b8`). Locking CTG grants a
benefit tier and the member gets back exactly what was locked.

| Behaviour | Live contract | Membership version |
| --- | --- | --- |
| APY, seasonal and tier bonuses, compounding | Yes | Removed |
| Early and emergency withdrawal penalties | 10% / 25% | None |
| Lock period | Enforced by `unstake` | Enforced by both exits |
| Benefit tiers and discounts | Yes | Unchanged |
| Admin token withdrawal | Any amount | Never members' locked CTG |

The two live pools are closed (`isActive = false`) until this upgrade is in place.

## Verification

```bash
npm run governance:assert-ecosystem-ready -- --contract CTGStaking
npm run validate:staking-membership
npm run test:staking-membership
```

The first command needs `evidence/mainnet-provenance/ctgstaking.verified-source.json`
(git-ignored). `contracts/baseline/CTGStakingDeployed.sol` is the verified live source and
must never be deployed.

## Before executing on mainnet

1. Independent review of the contract.
2. Legal review of the benefit terms.
3. Signed redemption agreements for every advertised discount.
4. Deploy the implementation and call `upgradeToAndCall(implementation, initializeMembership())`
   from the holder of `UPGRADER_ROLE`, in one transaction.
5. Verify the source on PolygonScan, then reopen pools with `updatePoolStatus(id, true)`.

A flexible pool lets a member withdraw right after using a discount, so check the locked
balance at the time of each redemption, or offer discounts only on locked pools.
