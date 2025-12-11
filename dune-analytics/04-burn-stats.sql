-- CTG One Token - Burn Statistics
-- Shows tokens burned over time

SELECT
    DATE_TRUNC('day', evt_block_time) AS date,
    COUNT(*) AS burn_count,
    SUM(value / 1e18) AS tokens_burned,
    COUNT(DISTINCT "from") AS unique_burners
FROM polygon.erc20_"Transfer"
WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
    AND "to" = 0x0000000000000000000000000000000000000000
    AND evt_block_time >= NOW() - INTERVAL '90' DAY
GROUP BY 1
ORDER BY 1 DESC
