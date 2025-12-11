-- CTG One Token - Vesting Release Timeline
-- Tracks vesting releases over time

SELECT
    DATE_TRUNC('week', evt_block_time) AS week,
    COUNT(*) AS release_events,
    COUNT(DISTINCT beneficiary) AS unique_beneficiaries,
    SUM(amount / 1e18) AS total_released,
    AVG(amount / 1e18) AS avg_release_amount
FROM polygon_amoy.erc20_events
WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
    AND event_name = 'TokensReleased'
    AND evt_block_time >= NOW() - INTERVAL '365' DAY
GROUP BY 1
ORDER BY 1 DESC
