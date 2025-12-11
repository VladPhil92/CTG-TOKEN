-- CTG One Token - Daily Transfer Volume
-- Shows daily transfer volume, transaction count, and unique users

SELECT
    DATE_TRUNC('day', evt_block_time) AS date,
    COUNT(*) AS transfer_count,
    COUNT(DISTINCT "from") AS unique_senders,
    COUNT(DISTINCT "to") AS unique_receivers,
    SUM(value / 1e18) AS volume_ctg,
    AVG(value / 1e18) AS avg_transfer_amount
FROM polygon.erc20_"Transfer"
WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB -- Update with actual address
    AND evt_block_time >= NOW() - INTERVAL '90' DAY
GROUP BY 1
ORDER BY 1 DESC
