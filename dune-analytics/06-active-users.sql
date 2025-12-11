-- CTG One Token - Active Users Trend
-- Shows daily and monthly active users

WITH daily_users AS (
    SELECT
        DATE_TRUNC('day', evt_block_time) AS date,
        COUNT(DISTINCT "from") + COUNT(DISTINCT "to") AS daily_active_users
    FROM polygon.erc20_"Transfer"
    WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
        AND evt_block_time >= NOW() - INTERVAL '90' DAY
    GROUP BY 1
),
monthly_users AS (
    SELECT
        DATE_TRUNC('month', evt_block_time) AS month,
        COUNT(DISTINCT "from") + COUNT(DISTINCT "to") AS monthly_active_users
    FROM polygon.erc20_"Transfer"
    WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
        AND evt_block_time >= NOW() - INTERVAL '12' MONTH
    GROUP BY 1
)

SELECT
    COALESCE(d.date, DATE_TRUNC('day', m.month)) AS date,
    d.daily_active_users,
    m.monthly_active_users
FROM daily_users d
FULL OUTER JOIN monthly_users m ON DATE_TRUNC('month', d.date) = m.month
ORDER BY date DESC
