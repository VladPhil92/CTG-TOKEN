# CTG Public-Market Readiness Gate

## Command

```bash
npm run market:readiness
```

The command emits a machine-readable JSON report and exits with code `2` while any required evidence gate is incomplete.

A non-zero result is the expected state during consolidation. It must not be bypassed by hard-coding a price, marking a pool as canonical without verification, or changing `publicMarketPromotion` manually.

## Required gates

1. **Canonical deployment** — the production CTG proxy and implementation remain verified.
2. **Supply reconciliation** — address inventory is approved, all tracked balances are classified, and treasury/governance approval is recorded.
3. **Governance readiness** — the production governance posture has explicit evidence.
4. **Critical Accounting remediation** — the canonical registry must no longer describe the live CTGAccounting implementation as the unresolved pre-fix critical version.
5. **Security review** — review evidence appropriate to the intended market phase is approved.
6. **Canonical market** — a live-verified CTG pair and quote asset are registered.
7. **Market-data authority** — live pricing comes from a documented market source, not a fixed project price.
8. **Compliance review** — current legal/compliance evidence covers the intended distribution and promotion model.

## Meaning of PASS

Even if every automated gate passes, the report returns:

`eligible-for-human-approval`

It does **not** authorize:

- moving treasury funds;
- adding or withdrawing liquidity;
- executing swaps;
- market making;
- exchange listing submissions;
- public investment claims;
- changing governance roles.

Those actions remain separate, explicitly approved production operations.

## Current expected state

During this phase, `publicMarketPromotion` remains `blocked`. The purpose of the gate is to make the missing evidence explicit and prevent premature promotion.
