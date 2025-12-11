# CTG One Token - Diagrama de Flujo de Tokens

## Flujo Principal de Tokens

### 1. Deployment y Distribución Inicial

```
┌─────────────────────────────────────────────────────────────────────┐
│                          DEPLOYMENT                                  │
│                                                                       │
│  Deploy CTGOne.sol                                                   │
│         │                                                             │
│         ▼                                                             │
│  Constructor mint                                                     │
│  15,980,000,000 CTG → Deployer EOA                                   │
│         │                                                             │
│         ▼                                                             │
│  transferOwnership(multisigAddress)                                  │
│         │                                                             │
│         ▼                                                             │
│  Multi-sig Wallet (3-of-5)                                           │
│  - Control admin                                                      │
│  - Tokens permanecen en deployer                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

### 2. Distribución Según Tokenomics

```
                    Multi-sig Wallet
                    15,980,000,000 CTG
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
        ▼                  ▼                  ▼
   35% Liquidez      20% Rewards        15% Preventa
   5,593,000,000     3,196,000,000      Privada
        CTG               CTG           2,397,000,000
        │                  │                  CTG
        │                  │                  │
        ▼                  ▼                  ▼
   QuickSwap          Staking         Vesting Contract
   Liquidity Pool     Contract        (con timelock)
        │                  │                  │
        │          ┌───────┴────────┐        │
        │          │                 │        │
        ▼          ▼                 ▼        ▼
   DEX Trading   Users Stake     Team Vest  Investor Vest
                  & Earn                      (con unlock)


        10% Preventa Pública      10% Partnerships     10% Team
        1,598,000,000 CTG         1,598,000,000 CTG    1,598,000,000 CTG
                │                         │                    │
                ▼                         ▼                    ▼
        Public Sale Wallets       Partner Wallets      Vesting (12mo cliff)
```

---

### 3. Flujo de Usuario Regular

```
┌─────────────────────────────────────────────────────────────────┐
│                    USUARIO COMPRA CTG                            │
└─────────────────────────────────────────────────────────────────┘

1. Usuario conecta Wallet (MetaMask)
         │
         ▼
2. approve(QuickSwapRouter, MATIC_AMOUNT)
         │
         ▼
3. swapExactTokensForTokens(MATIC → CTG)
         │
    ┌────┴────┐
    │         │
    ▼         ▼
MATIC  →  CTG Transfer
to Pool   to Usuario
    │
    ▼
Usuario ahora tiene CTG
    │
    ├─────────────┬─────────────┬─────────────┐
    │             │             │             │
    ▼             ▼             ▼             ▼
  HOLD      STAKE CTG    PROVIDE LIQ    USE en Ecosystem
            │             │             │
            ▼             ▼             ▼
       Earn Rewards   Earn Fees    Pay Services
                                   (CTG Suites)
                                        │
                                        ▼
                                   Recibe Cashback
                                   (tokens burned)
```

---

### 4. Flujo de Staking

```
┌─────────────────────────────────────────────────────────────────┐
│                    STAKING FLOW                                  │
└─────────────────────────────────────────────────────────────────┘

Usuario con CTG
      │
      ▼
1. approve(StakingContract, AMOUNT)
      │
      ▼
2. StakingContract.stake(AMOUNT)
      │
      ▼
3. transferFrom(Usuario, StakingContract, AMOUNT)
      │
      ├───────────────────────┐
      │                       │
      ▼                       ▼
Balance Usuario -=      StakingContract +=
    AMOUNT                   AMOUNT
      │                       │
      │                       ▼
      │            Registra stake en mapping
      │                       │
      │                       ▼
      │            Acumula rewards over time
      │                       │
      │                       ▼
      └────────────►  Usuario puede:
                      - Unstake
                      - Claim rewards
                      - Re-stake
```

---

### 5. Flujo de Burning (Deflación)

```
┌─────────────────────────────────────────────────────────────────┐
│                    BURN MECHANISM                                │
└─────────────────────────────────────────────────────────────────┘

                    Método 1: burn()
                          │
Usuario con CTG           │
      │                   │
      ▼                   ▼
burn(AMOUNT)      burnFrom(user, AMOUNT)
      │                   │
      │                   ├─ require: allowance >= AMOUNT
      │                   │
      ├───────────────────┘
      │
      ▼
balance(user) -= AMOUNT
      │
      ▼
totalSupply() -= AMOUNT
      │
      ▼
totalBurned() += AMOUNT
      │
      ▼
Transfer(user, address(0), AMOUNT) emitted
      │
      ▼
Tokens permanentemente eliminados
      │
      ▼
Supply más escaso → Potencial ↑ precio


    CASOS DE USO BURN:
    ┌─────────────────┬─────────────────┬─────────────────┐
    │                 │                 │                 │
    ▼                 ▼                 ▼                 ▼
Cashback       Deflación         Fee Burning      Voluntary
Automático     Programática      (Future)         Burn
en CTG Suites  del Ecosystem                      por Holders
```

---

### 6. Flujo de Liquidez en DEX

```
┌─────────────────────────────────────────────────────────────────┐
│                LIQUIDITY POOL (QuickSwap)                        │
└─────────────────────────────────────────────────────────────────┘

Initial Liquidity Addition:
Multi-sig → 5,593,000,000 CTG + X MATIC → QuickSwap Pool
                                                │
                                                ▼
                                         LP Tokens Minted
                                                │
                                    ┌───────────┴───────────┐
                                    │                       │
                                    ▼                       ▼
                            Multi-sig holds LPs     Can stake LPs
                                                    for extra yield


User Swap Flow:

Usuario quiere comprar CTG
         │
         ▼
    Send MATIC to Pool
         │
         ▼
Pool calcula: k = x * y (constant product)
         │
         ▼
Pool determina CTG amount según ratio
         │
         ▼
    Pool: transfer(usuario, ctgAmount)
         │
         ▼
Usuario recibe CTG
Pool actualiza reserves
Fee (0.3%) retenido en pool


Usuario quiere vender CTG
         │
         ▼
    Send CTG to Pool
         │
         ▼
Pool calcula MATIC output
         │
         ▼
    Pool: transfer(usuario, maticAmount)
         │
         ▼
Usuario recibe MATIC
```

---

### 7. Flujo de Emergency Pause

```
┌─────────────────────────────────────────────────────────────────┐
│                    EMERGENCY PAUSE FLOW                          │
└─────────────────────────────────────────────────────────────────┘

                    NORMAL OPERATIONS
                            │
                            │ Threat detected
                            ▼
                    Multi-sig decision
                            │
                            │ 3 of 5 approve
                            ▼
                       pause()
                            │
                            ▼
        ┌───────────────────┴───────────────────┐
        │                                       │
        ▼                                       ▼
  BLOCKED FUNCTIONS              AVAILABLE FUNCTIONS
  - transfer()                   - balanceOf()
  - transferFrom()               - burn()
  - approve()                    - burnFrom()
  - batchTransfer()              - View functions
  - batchTransferEqual()         - totalSupply()
                                 - owner()
        │                                       
        │ Threat resolved                      
        ▼                                       
  3 of 5 approve                               
  unpause()                                    
        │                                       
        ▼                                       
  NORMAL OPERATIONS                            
  (all functions enabled)                      
```

---

### 8. Flujo de Batch Transfer (Airdrop)

```
┌─────────────────────────────────────────────────────────────────┐
│                    BATCH TRANSFER FLOW                           │
└─────────────────────────────────────────────────────────────────┘

Multi-sig quiere distribuir a múltiples addresses
         │
         ▼
Prepara arrays:
recipients = [addr1, addr2, addr3, ..., addrN]
amounts = [amt1, amt2, amt3, ..., amtN]
         │
         ▼
3 of 5 signers aprueban transacción
         │
         ▼
batchTransfer(recipients, amounts)
         │
         ├─ Validaciones:
         │  - arrays.length > 0
         │  - recipients.length == amounts.length
         │  - no address(0) in recipients
         │  - balance(sender) >= sum(amounts)
         │  - not paused
         │
         ▼
Loop: for each recipient
      transfer(recipient[i], amounts[i])
         │
         ├─ Transfer events emitted (N times)
         │
         ▼
BatchTransfer event emitted
         │
         ▼
Gas saved vs N individual transfers
(~30-40% gas savings)


ALTERNATIVE: batchTransferEqual()
         │
         ▼
Single amount para todos
recipients = [addr1, addr2, ..., addrN]
amount = X CTG
         │
         ▼
Cada recipient recibe X CTG
Total sent = N * X
```

---

### 9. Flujo de Vesting (Team/Investors)

```
┌─────────────────────────────────────────────────────────────────┐
│                    VESTING FLOW                                  │
└─────────────────────────────────────────────────────────────────┘

                    T=0 (Launch)
                         │
Multi-sig transfers:    
2,397,000,000 CTG → Private Sale Vesting
1,598,000,000 CTG → Team Vesting (12 mo cliff)
                         │
                         ▼
            ┌────────────┴────────────┐
            │                         │
            ▼                         ▼
    Private Investors              Team
    Vesting Contract          Vesting Contract
         │                         │
         │                         │ T=0 to T=12mo
         │                         │ (cliff period)
         │                         ▼
         │                    0 tokens claimable
         │                         │
         │                         │ T=12mo (cliff ends)
         │                         ▼
         │                    release(teamMember)
         │                         │
         │                         ▼
         │              Vested tokens → teamMember
         │                         │
         │                         │ T>12mo
         │                         ▼
         │              Linear vesting continues
         │              (monthly claims available)
         │
         ▼
   Investor vesting schedule
   (varies by tier)
         │
         ▼
   Monthly/Quarterly releases
         │
         ▼
   transfer(investor, vestedAmount)
```

---

### 10. Flujo de Emergency Token Recovery

```
┌─────────────────────────────────────────────────────────────────┐
│            EMERGENCY WITHDRAWAL FLOW                             │
└─────────────────────────────────────────────────────────────────┘

Usuario envía USDC por error
a CTG contract address
         │
         ▼
balanceOf(USDC, CTGContract) > 0
         │
         ▼
Usuario reporta a team
         │
         ▼
Team valida:
- Tx hash en PolygonScan
- Usuario es sender
- Cantidad correcta
         │
         ▼
Multi-sig propone recovery
         │
         ▼
3 of 5 signers aprueban
         │
         ▼
emergencyWithdrawToken(
    USDC_ADDRESS,
    user_address,
    amount
)
         │
         ├─ Validaciones CRÍTICAS:
         │  - token != address(this)  ← NO puede sacar CTG
         │  - token != address(0)
         │  - to != address(0)
         │  - amount > 0
         │
         ▼
IERC20(USDC).transfer(user, amount)
         │
         ▼
Usuario recupera USDC
         │
         ▼
Caso cerrado


PROTECCIÓN CRÍTICA:
┌────────────────────────────────────────┐
│ SI token == address(this):             │
│ → Revert con CannotWithdrawCTGTokens() │
│                                         │
│ Owner NO puede robar CTG del contrato  │
└────────────────────────────────────────┘
```

---

## Resumen de Invariantes

### Invariante 1: Supply Conservation
```
∀ t: circulatingSupply(t) + totalBurned(t) = INITIAL_SUPPLY

Donde:
- INITIAL_SUPPLY = 15,980,000,000 CTG
- circulatingSupply(t) = totalSupply() en tiempo t
- totalBurned(t) = tokens quemados acumulados
```

### Invariante 2: Balance Sum
```
∀ t: Σ balance(address_i) + totalBurned(t) = INITIAL_SUPPLY

La suma de todos los balances más los tokens quemados
siempre igual al supply inicial
```

### Invariante 3: Non-Negative Balances
```
∀ address: balance(address) >= 0

Ningún balance puede ser negativo
(protegido por Solidity ^0.8.0)
```

### Invariante 4: Monotonic Burn
```
∀ t2 > t1: totalBurned(t2) >= totalBurned(t1)

totalBurned solo puede incrementar (nunca decrece)
```

### Invariante 5: Owner Control
```
∀ t: ∃! owner: owner(t) == address

Solo un owner en cualquier tiempo
```

---

## Estados del Contrato

```
     ┌──────────────┐
     │   DEPLOYED   │
     │  (unpaused)  │
     └──────┬───────┘
            │
    ┌───────┴────────┐
    │                │
    ▼                ▼
┌────────┐      ┌────────┐
│ PAUSED │◄────►│ ACTIVE │
└────────┘      └────────┘
    │                │
    │                ▼
    │         Normal Operations:
    │         - Transfers ✅
    │         - Burns ✅
    │         - Batch ✅
    │
    ▼
Emergency Mode:
- Transfers ❌
- Burns ✅
- Batch ❌
- Views ✅
```

---

## Métricas de Flujo

### Volumen Esperado (Post-Launch)

| Métrica | Valor Estimado |
|---------|----------------|
| Daily Transfers | 10,000 - 50,000 |
| Daily Burn Volume | 1M - 5M CTG |
| DEX Daily Volume | $50K - $500K |
| Staking Participation | 30% - 50% |
| Average Hold Time | 6 - 12 meses |

### Gas Costs por Operación

| Operación | Gas | Cost* |
|-----------|-----|-------|
| Transfer | 36,738 | $0.0006 |
| Batch (10x) | ~120,000 | $0.0018 |
| Burn | 36,114 | $0.0005 |
| Stake | ~80,000 | $0.0012 |
| Swap | ~150,000 | $0.0023 |

*Polygon mainnet, MATIC @ $0.50

---

## Diagramas ASCII - Resumen Visual

### Ciclo de Vida Completo

```
DEPLOY → DISTRIBUTE → TRADE → STAKE/USE → BURN
   │         │          │          │         │
   │         │          │          │         ▼
   │         │          │          │     Supply ↓
   │         │          │          │     Price ↑ (teoría)
   │         │          │          │
   │         │          │          └─→ Rewards
   │         │          │
   │         │          └─→ Liquidez ↑
   │         │
   │         └─→ Ecosystem Growth
   │
   └─→ Ownership → Multi-sig → Security ✅
```

### Red de Valor

```
         Holders
            │
      ┌─────┼─────┐
      │     │     │
      ▼     ▼     ▼
   Trade  Stake  Use
      │     │     │
      └─────┼─────┘
            │
            ▼
        Burn ← Cashback
            │
            ▼
        Supply ↓
            │
            ▼
       Price ↑ (potencial)
            │
            └──→ Holders Benefited
```

---

**Documentación preparada para auditoría profesional**

---

**Preparado por**: CTG One Development Team  
**Fecha**: Noviembre 2025  
**Versión**: 1.0  
**Para**: Auditoría de Seguridad Pre-Mainnet
