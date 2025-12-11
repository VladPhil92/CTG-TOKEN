# CTG One Foundry Tests

This directory contains advanced Foundry-based tests for the CTG One V3 token.

## Features

### 1. **Fuzz Testing**
Property-based testing that automatically generates random inputs to discover edge cases.

```solidity
function testFuzz_transfer(address to, uint256 amount) public {
    // Foundry will generate 256 random combinations
    // Testing edge cases automatically
}
```

### 2. **Invariant Testing**
Tests that verify critical properties always hold true regardless of state changes.

**Key Invariants:**
- Total supply = Initial supply - Burns
- Sum of all balances = Total supply
- Fee never exceeds configured percentage
- Released vesting never exceeds total vested
- Anti-whale limits are enforced
- Blacklisted addresses have zero balance

### 3. **Fork Testing**
Test against real blockchain state by forking Polygon mainnet/testnet.

## Installation

```bash
# Install Foundry
curl -L https://foundry.paradigm.xyz | bash
foundryup

# Install dependencies
forge install
```

## Running Tests

```bash
# Run all Foundry tests
forge test

# Run with verbosity (show logs)
forge test -vv

# Run specific test contract
forge test --match-contract CTGOneV3FuzzTest

# Run specific test function
forge test --match-test testFuzz_transfer

# Run with gas report
forge test --gas-report

# Run invariant tests
forge test --match-contract Invariants -vvv

# Run fuzz tests with more runs
forge test --fuzz-runs 10000

# Fork testing on Polygon
forge test --fork-url $POLYGON_RPC_URL

# Coverage
forge coverage
```

## Test Structure

```
test/foundry/
├── CTGOneV3.fuzz.t.sol          # Fuzz tests
├── CTGOneV3.invariant.t.sol     # Invariant tests
└── CTGOneV3.fork.t.sol           # Fork tests

contracts/test/
└── CTGOneV3Invariants.sol        # Invariant checker contract
```

## Fuzz Test Categories

1. **Transfer Tests**: Random addresses and amounts
2. **Batch Transfer Tests**: Variable recipient counts
3. **Fee Tests**: Random fee percentages and amounts
4. **Burn Tests**: Random burn amounts
5. **Anti-Whale Tests**: Random wallet limits
6. **Vesting Tests**: Random schedules and time warps
7. **Snapshot Tests**: Multiple snapshots with transfers
8. **Blacklist Tests**: Random account sets

## Invariants Checked

| Invariant | Description |
|-----------|-------------|
| `invariant_totalSupply` | Total supply consistency |
| `invariant_balanceSum` | Sum of balances = total supply |
| `invariant_feeNeverExceedsPercentage` | Fee calculation correctness |
| `invariant_antiWhaleEnforced` | Wallet limits enforced |
| `invariant_blacklistedHaveZeroBalance` | Blacklist enforcement |
| `invariant_vestingReleasedNeverExceedsTotal` | Vesting logic safety |
| `invariant_snapshotMonotonicity` | Snapshot ID ordering |

## Gas Optimization Testing

Foundry provides detailed gas reports:

```bash
forge test --gas-report

# Output example:
| Function           | Min  | Avg   | Max   |
|--------------------|------|-------|-------|
| transfer           | 2100 | 51000 | 75000 |
| batchTransfer      | 5000 | 85000 | 250000|
```

## Debugging Failed Tests

```bash
# Run with maximum verbosity
forge test --match-test testFuzz_transfer -vvvv

# This shows:
# - Call traces
# - State changes
# - Revert reasons
# - Gas usage per operation
```

## CI/CD Integration

Add to `.github/workflows/ci-cd.yml`:

```yaml
foundry-test:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - name: Install Foundry
      uses: foundry-rs/foundry-toolchain@v1
    - name: Run Foundry tests
      run: forge test
    - name: Run Foundry coverage
      run: forge coverage --report lcov
```

## Best Practices

1. **Use Assumptions**: Filter invalid inputs with `vm.assume()`
2. **Check Invariants**: Always verify invariants after operations
3. **Test Boundaries**: Focus on edge cases (0, max values)
4. **Gas Awareness**: Monitor gas usage in fuzz tests
5. **Deterministic Seeds**: Use fixed seeds for reproducibility

## Common Issues

### Issue: "Too many global rejects"
**Solution**: Add more `vm.assume()` constraints to filter invalid inputs

### Issue: "Stack too deep"
**Solution**: Break down complex tests into smaller functions

### Issue: "Invariant test failed"
**Solution**: Check ghost variables are properly updated

## Resources

- [Foundry Book](https://book.getfoundry.sh/)
- [Fuzz Testing Guide](https://book.getfoundry.sh/forge/fuzz-testing)
- [Invariant Testing](https://book.getfoundry.sh/forge/invariant-testing)
- [Cheatcodes Reference](https://book.getfoundry.sh/cheatcodes/)
