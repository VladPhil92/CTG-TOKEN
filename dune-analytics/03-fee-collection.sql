-- CTG One Token - Fee Collection Stats
-- Tracks fees collected over time

SELECT
    DATE_TRUNC('day', evt_block_time) AS date,
    COUNT(*) AS fee_events,
    SUM(fee / 1e18) AS total_fees_collected,
    AVG(fee / 1e18) AS avg_fee_per_tx,
    COUNT(DISTINCT "from") AS unique_fee_payers
FROM polygon_amoy.erc20_events
WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
    AND event_name = 'FeesCollected'
    AND evt_block_time >= NOW() - INTERVAL '90' DAY
GROUP BY 1
ORDER BY 1 DESC
