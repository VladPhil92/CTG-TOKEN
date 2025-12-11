-- CTG One Token - Top Holders
-- Shows top token holders with their balance and percentage of supply

WITH holder_balances AS (
    SELECT
        address,
        SUM(CASE 
            WHEN to_address = address THEN amount
            WHEN from_address = address THEN -amount
            ELSE 0
        END) / 1e18 AS balance
    FROM (
        SELECT 
            "to" AS to_address,
            "from" AS from_address,
            value AS amount
        FROM polygon.erc20_"Transfer"
        WHERE contract_address = 0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB
    ) transfers
    CROSS JOIN UNNEST(ARRAY[to_address, from_address]) AS address
    GROUP BY address
    HAVING SUM(CASE 
        WHEN to_address = address THEN amount
        WHEN from_address = address THEN -amount
        ELSE 0
    END) > 0
)

SELECT
    address,
    balance AS balance_ctg,
    balance / (SELECT SUM(balance) FROM holder_balances) * 100 AS percentage_of_supply,
    ROW_NUMBER() OVER (ORDER BY balance DESC) AS rank
FROM holder_balances
ORDER BY balance DESC
LIMIT 100
