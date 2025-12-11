/**
 * OpenZeppelin Defender Autotask: Emergency Pause Handler
 * 
 * This autotask monitors for suspicious activity and can automatically
 * pause the contract if threats are detected.
 */

const { DefenderRelayProvider, DefenderRelaySigner } = require('@openzeppelin/defender-relay-client/lib/ethers');
const { ethers } = require('ethers');

// CTG One V3 ABI (minimal)
const ABI = [
  'function pause() external',
  'function paused() view returns (bool)',
  'function hasRole(bytes32 role, address account) view returns (bool)'
];

// Define threat thresholds
const THREAT_THRESHOLDS = {
  LARGE_TRANSFER_COUNT: 10,        // 10+ large transfers in window
  FAILED_TX_RATE: 0.5,             // 50%+ failed transactions
  UNUSUAL_GAS_SPIKE: 2.0,          // 2x normal gas price
  BLACKLIST_ADDITIONS: 5           // 5+ accounts blacklisted in window
};

/**
 * Main handler function
 */
exports.handler = async function(event) {
  const provider = new DefenderRelayProvider(event);
  const signer = new DefenderRelaySigner(event, provider, { speed: 'fast' });
  
  const contractAddress = event.request.body.contractAddress;
  const threatType = event.request.body.threatType;
  const threatData = event.request.body.data;
  
  console.log('🚨 Emergency Pause Handler triggered');
  console.log('Threat Type:', threatType);
  console.log('Contract:', contractAddress);
  
  const contract = new ethers.Contract(contractAddress, ABI, signer);
  
  // Check if already paused
  const isPaused = await contract.paused();
  if (isPaused) {
    console.log('⚠️  Contract is already paused');
    return { status: 'already_paused' };
  }
  
  // Analyze threat
  let shouldPause = false;
  let reason = '';
  
  switch (threatType) {
    case 'LARGE_TRANSFERS':
      if (threatData.count >= THREAT_THRESHOLDS.LARGE_TRANSFER_COUNT) {
        shouldPause = true;
        reason = `${threatData.count} large transfers detected in ${threatData.windowMinutes} minutes`;
      }
      break;
      
    case 'FAILED_TRANSACTIONS':
      if (threatData.failureRate >= THREAT_THRESHOLDS.FAILED_TX_RATE) {
        shouldPause = true;
        reason = `${(threatData.failureRate * 100).toFixed(1)}% transaction failure rate`;
      }
      break;
      
    case 'SUSPICIOUS_PATTERN':
      shouldPause = true;
      reason = threatData.description || 'Suspicious activity pattern detected';
      break;
      
    case 'MANUAL_TRIGGER':
      shouldPause = true;
      reason = 'Manual emergency pause triggered';
      break;
      
    default:
      console.log('⚠️  Unknown threat type:', threatType);
      return { status: 'unknown_threat' };
  }
  
  if (!shouldPause) {
    console.log('✅ Threat level below threshold, no action taken');
    return { status: 'no_action', reason: 'Below threshold' };
  }
  
  // Execute emergency pause
  console.log('🛑 Executing emergency pause...');
  console.log('Reason:', reason);
  
  try {
    const tx = await contract.pause();
    console.log('Transaction hash:', tx.hash);
    
    const receipt = await tx.wait();
    console.log('✅ Contract paused successfully!');
    console.log('Block:', receipt.blockNumber);
    
    // Send notifications
    await sendNotifications({
      type: 'EMERGENCY_PAUSE',
      reason,
      txHash: tx.hash,
      blockNumber: receipt.blockNumber,
      threatData
    });
    
    return {
      status: 'paused',
      reason,
      txHash: tx.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (error) {
    console.error('❌ Failed to pause contract:', error);
    
    // Send failure notification
    await sendNotifications({
      type: 'PAUSE_FAILED',
      error: error.message,
      threatData
    });
    
    return {
      status: 'error',
      error: error.message
    };
  }
};

/**
 * Send notifications to configured channels
 */
async function sendNotifications(data) {
  // In production, integrate with your notification system
  // (Slack, PagerDuty, email, etc.)
  console.log('📧 Sending notifications:', JSON.stringify(data, null, 2));
  
  // Example: POST to webhook
  // await fetch(process.env.NOTIFICATION_WEBHOOK, {
  //   method: 'POST',
  //   body: JSON.stringify(data),
  //   headers: { 'Content-Type': 'application/json' }
  // });
}
