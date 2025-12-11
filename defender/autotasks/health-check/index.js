/**
 * OpenZeppelin Defender Autotask: Daily Health Check
 * 
 * Runs daily to verify contract health and report metrics
 */

const { DefenderRelayProvider, DefenderRelaySigner } = require('@openzeppelin/defender-relay-client/lib/ethers');
const { ethers } = require('ethers');

const ABI = [
  'function totalSupply() view returns (uint256)',
  'function paused() view returns (bool)',
  'function feesEnabled() view returns (bool)',
  'function transferFeePercentage() view returns (uint96)',
  'function antiWhaleEnabled() view returns (bool)',
  'function maxWalletAmount() view returns (uint128)',
  'function getCurrentSnapshotId() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)'
];

exports.handler = async function(event) {
  console.log('🏥 Running Daily Health Check...\n');
  
  const provider = new DefenderRelayProvider(event);
  const signer = new DefenderRelaySigner(event, provider, { speed: 'fast' });
  
  const contractAddress = process.env.CTG_TOKEN_ADDRESS;
  const contract = new ethers.Contract(contractAddress, ABI, signer);
  
  const health = {
    timestamp: new Date().toISOString(),
    contract: contractAddress,
    checks: []
  };
  
  try {
    // Check 1: Contract is not paused
    const paused = await contract.paused();
    health.checks.push({
      name: 'Contract Status',
      status: !paused ? 'PASS' : 'WARN',
      value: paused ? 'PAUSED' : 'ACTIVE',
      severity: paused ? 'HIGH' : 'NONE'
    });
    
    // Check 2: Total supply is within expected range
    const totalSupply = await contract.totalSupply();
    const totalSupplyEth = ethers.formatEther(totalSupply);
    const expectedSupply = 15_980_000_000;
    const supplyDeviation = Math.abs(parseFloat(totalSupplyEth) - expectedSupply) / expectedSupply;
    
    health.checks.push({
      name: 'Total Supply',
      status: supplyDeviation < 0.5 ? 'PASS' : 'FAIL',
      value: `${parseFloat(totalSupplyEth).toLocaleString()} CTG`,
      expected: `${expectedSupply.toLocaleString()} CTG`,
      deviation: `${(supplyDeviation * 100).toFixed(2)}%`,
      severity: supplyDeviation > 0.5 ? 'CRITICAL' : 'NONE'
    });
    
    // Check 3: Fee configuration
    const feesEnabled = await contract.feesEnabled();
    const feePercentage = await contract.transferFeePercentage();
    
    health.checks.push({
      name: 'Fee Configuration',
      status: 'INFO',
      value: feesEnabled ? `Enabled (${feePercentage / 100}%)` : 'Disabled',
      severity: 'NONE'
    });
    
    // Check 4: Anti-whale protection
    const antiWhaleEnabled = await contract.antiWhaleEnabled();
    const maxWallet = await contract.maxWalletAmount();
    
    health.checks.push({
      name: 'Anti-Whale Protection',
      status: 'INFO',
      value: antiWhaleEnabled ? `Enabled (max: ${ethers.formatEther(maxWallet)} CTG)` : 'Disabled',
      severity: 'NONE'
    });
    
    // Check 5: Snapshot tracking
    const snapshotId = await contract.getCurrentSnapshotId();
    
    health.checks.push({
      name: 'Snapshot System',
      status: 'PASS',
      value: `${snapshotId} snapshots created`,
      severity: 'NONE'
    });
    
    // Check 6: Gas price monitoring
    const feeData = await provider.getFeeData();
    const gasPriceGwei = ethers.formatUnits(feeData.gasPrice, 'gwei');
    
    health.checks.push({
      name: 'Network Gas Price',
      status: parseFloat(gasPriceGwei) < 500 ? 'PASS' : 'WARN',
      value: `${parseFloat(gasPriceGwei).toFixed(2)} Gwei`,
      severity: parseFloat(gasPriceGwei) > 500 ? 'MEDIUM' : 'NONE'
    });
    
    // Calculate overall health score
    const passCount = health.checks.filter(c => c.status === 'PASS').length;
    const warnCount = health.checks.filter(c => c.status === 'WARN').length;
    const failCount = health.checks.filter(c => c.status === 'FAIL').length;
    
    health.summary = {
      total: health.checks.length,
      passed: passCount,
      warnings: warnCount,
      failed: failCount,
      score: ((passCount / health.checks.length) * 100).toFixed(1) + '%'
    };
    
    health.overall = failCount > 0 ? 'CRITICAL' : warnCount > 0 ? 'WARNING' : 'HEALTHY';
    
    // Log results
    console.log('\n📊 Health Check Results:');
    console.log('═══════════════════════════════════════════════════');
    console.log(`Overall Status: ${health.overall}`);
    console.log(`Health Score: ${health.summary.score}`);
    console.log(`Checks: ${passCount} passed, ${warnCount} warnings, ${failCount} failed`);
    console.log('');
    
    health.checks.forEach(check => {
      const icon = check.status === 'PASS' ? '✅' : check.status === 'WARN' ? '⚠️' : '❌';
      console.log(`${icon} ${check.name}: ${check.value}`);
    });
    
    console.log('═══════════════════════════════════════════════════\n');
    
    // Send report
    await sendHealthReport(health);
    
    return health;
    
  } catch (error) {
    console.error('❌ Health check failed:', error);
    
    health.overall = 'ERROR';
    health.error = error.message;
    
    await sendHealthReport(health);
    
    return health;
  }
};

async function sendHealthReport(health) {
  console.log('📧 Sending health report...');
  
  // In production, send to monitoring dashboard
  // Example: POST to webhook, send email, update dashboard
  
  if (health.overall === 'CRITICAL' || health.overall === 'ERROR') {
    console.log('🚨 ALERT: Critical issues detected!');
    // Trigger high-priority notifications
  }
}
