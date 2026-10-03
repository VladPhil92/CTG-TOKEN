# CTG Supply Reconciliation

## Purpose

This phase establishes a reproducible distinction between:

1. the immutable/on-chain facts that can be measured; and
2. the treasury/governance judgement required to classify balances for circulating-supply reporting.

The repository must not infer that a balance is non-circulating merely because the address was deployed or is controlled by CTG One.

## Sources of truth

- Canonical token/deployment: `deployments/polygon-mainnet.json`
- Address classification policy: `deployments/polygon-supply-policy.json`
- Market policy: `docs/MARKET_HEALTH_POLICY.md`

## Capture

Run against Polygon in read-only mode:

```bash
npm run market:supply:capture -- --out evidence/market/ctg-supply-snapshot.json
```

The script pins all reads to one Polygon block and records:

- total supply;
- block number and timestamp;
- CTG balance of every tracked protocol/treasury-related address;
- each balance as a percentage of total supply;
- aggregate balances by approved treatment;
- whether classification is complete;
- circulating supply only when classification is complete.

It loads no signer and submits no transaction.

## Classification semantics

### unknown

Default. The balance is measured, but the project has not approved whether it belongs inside or outside reported circulating supply.

### circulating

The balance remains part of circulating supply for reporting purposes.

### non-circulating

The balance is excluded only when `classificationEvidence` documents the basis for that treatment. Examples could include a formally locked treasury reserve or a contractually restricted allocation, but the evidence must be reviewed rather than inferred.

## Fail-closed rule

If any tracked address remains `unknown`, the authoritative `circulatingSupplyCtg` in the generated snapshot is `null`.

This prevents a precise-looking but governance-unapproved circulating-supply number from being published to wallets, market-data providers, investors, or listing services.

## Approval workflow

1. Capture the read-only snapshot.
2. Review every non-zero tracked address.
3. Identify additional CTG-controlled wallets not yet in the manifest and add them.
4. Attach evidence for any proposed `non-circulating` classification.
5. Obtain treasury/governance approval.
6. Change treatments from `unknown` only after approval.
7. Set policy status to `reconciled` only when all tracked addresses are classified.
8. Re-run capture and archive the block-pinned evidence.
9. Only then propagate circulating supply to the market registry and public metadata.

## Important limitation

This manifest is not automatically a complete list of all CTG holders. It is a registry of addresses known to be relevant to project/treasury classification. Holder enumeration requires an indexer or explorer dataset and is a separate evidence source.
