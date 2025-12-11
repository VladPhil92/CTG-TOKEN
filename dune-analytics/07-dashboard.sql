-- CTG One Token - Comprehensive Dashboard Query
-- All key metrics in one query

WITH metrics AS (
    SELECT
        -- Current Supply
        (SELECT SUM(balance) FROM (
            SELECT 
                "to" AS address,
                SUM(value) AS balance
            FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
            GROUP BY "to"
            UNION ALL
            SELECT 
                "from" AS address,
                -SUM(value) AS balance
            FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
            GROUP BY "from"
        ) t) / 1e18 AS current_supply,
        
        -- Total Burned
        (SELECT SUM(value) / 1e18
         FROM polygon.erc20_"Transfer"
         WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
           AND "to" = 0x0000000000000000000000000000000000000000) AS total_burned,
        
        -- Total Transfers
        (SELECT COUNT(*)
         FROM polygon.erc20_"Transfer"
         WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB) AS total_transfers,
        
        -- Unique Holders
        (SELECT COUNT(DISTINCT address) FROM (
            SELECT "from" AS address FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
            UNION
            SELECT "to" AS address FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
        ) t) AS unique_holders,
        
        -- 24h Volume
        (SELECT SUM(value) / 1e18
         FROM polygon.erc20_"Transfer"
         WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
           AND evt_block_time >= NOW() - INTERVAL '1' DAY) AS volume_24h,
        
        -- 24h Transfers
        (SELECT COUNT(*)
         FROM polygon.erc20_"Transfer"
         WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
           AND evt_block_time >= NOW() - INTERVAL '1' DAY) AS transfers_24h,
        
        -- 24h Active Users
        (SELECT COUNT(DISTINCT address) FROM (
            SELECT "from" AS address FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
              AND evt_block_time >= NOW() - INTERVAL '1' DAY
            UNION
            SELECT "to" AS address FROM polygon.erc20_"Transfer"
            WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
              AND evt_block_time >= NOW() - INTERVAL '1' DAY
        ) t) AS active_users_24h
)

SELECT * FROM metrics
