/**
 * OpenZeppelin Defender Integration for CTG One V3
 * 
 * This configuration sets up automated monitoring and alerts using Defender Sentinel
 * 
 * Features:
 * - Real-time transaction monitoring
 * - Automated alerts for critical events
 * - Incident response workflows
 * - Gas optimization tracking
 */

const { Defender } = require('@openzeppelin/defender-sdk');

// Initialize Defender client
const client = new Defender({
  apiKey: process.env.DEFENDER_API_KEY,
  apiSecret: process.env.DEFENDER_API_SECRET,
});

// CTG One V3 Contract Address (update after deployment)
const CTG_TOKEN_ADDRESS = process.env.CTG_TOKEN_ADDRESS || '0x...';
const NETWORK = process.env.NETWORK || 'polygon';

/**
 * Configure Sentinels for Monitoring
 */
async function setupSentinels() {
  console.log('🛡️  Setting up OpenZeppelin Defender Sentinels...\n');

  // Sentinel 1: Large Transfers (> $100k equivalent)
  const largeTransferSentinel = await client.sentinel.create({
    name: 'CTG - Large Transfers',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event Transfer(address indexed from, address indexed to, uint256 value)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'Transfer(address,address,uint256)',
        expression: 'value > 1000000000000000000000000' // 1M CTG tokens
      }
    ],
    autotaskCondition: undefined,
    autotaskTrigger: undefined,
    alertThreshold: {
      amount: 1,
      windowSeconds: 60
    },
    notificationChannels: ['email', 'slack', 'telegram']
  });

  console.log('✅ Large Transfer Sentinel created:', largeTransferSentinel.sentinelId);

  // Sentinel 2: Admin Role Changes
  const roleChangeSentinel = await client.sentinel.create({
    name: 'CTG - Role Changes',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender)',
      'event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'RoleGranted(bytes32,address,address)',
      },
      {
        eventSignature: 'RoleRevoked(bytes32,address,address)',
      }
    ],
    alertThreshold: {
      amount: 1,
      windowSeconds: 0
    },
    notificationChannels: ['email', 'slack', 'pagerduty']
  });

  console.log('✅ Role Change Sentinel created:', roleChangeSentinel.sentinelId);

  // Sentinel 3: Contract Paused/Unpaused
  const pauseSentinel = await client.sentinel.create({
    name: 'CTG - Pause Events',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event Paused(address account)',
      'event Unpaused(address account)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'Paused(address)',
      },
      {
        eventSignature: 'Unpaused(address)',
      }
    ],
    alertThreshold: {
      amount: 1,
      windowSeconds: 0
    },
    notificationChannels: ['email', 'slack', 'pagerduty', 'telegram']
  });

  console.log('✅ Pause Event Sentinel created:', pauseSentinel.sentinelId);

  // Sentinel 4: Blacklist/Whitelist Changes
  const listChangeSentinel = await client.sentinel.create({
    name: 'CTG - Blacklist/Whitelist Changes',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event AccountBlacklisted(address indexed account, bool status)',
      'event AccountWhitelisted(address indexed account, bool status)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'AccountBlacklisted(address,bool)',
      },
      {
        eventSignature: 'AccountWhitelisted(address,bool)',
      }
    ],
    alertThreshold: {
      amount: 1,
      windowSeconds: 0
    },
    notificationChannels: ['email', 'slack']
  });

  console.log('✅ List Change Sentinel created:', listChangeSentinel.sentinelId);

  // Sentinel 5: Upgrade Events
  const upgradeSentinel = await client.sentinel.create({
    name: 'CTG - Contract Upgrades',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event Upgraded(address indexed implementation)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'Upgraded(address)',
      }
    ],
    alertThreshold: {
      amount: 1,
      windowSeconds: 0
    },
    notificationChannels: ['email', 'slack', 'pagerduty', 'telegram']
  });

  console.log('✅ Upgrade Sentinel created:', upgradeSentinel.sentinelId);

  // Sentinel 6: Fee Collection Monitoring
  const feeSentinel = await client.sentinel.create({
    name: 'CTG - High Fee Collection',
    type: 'BLOCK',
    network: NETWORK,
    addresses: [CTG_TOKEN_ADDRESS],
    abi: [
      'event FeesCollected(address indexed from, address indexed to, uint256 fee)'
    ],
    paused: false,
    eventConditions: [
      {
        eventSignature: 'FeesCollected(address,address,uint256)',
        expression: 'fee > 100000000000000000000' // 100 CTG
      }
    ],
    alertThreshold: {
      amount: 10,
      windowSeconds: 3600 // Alert if 10+ high fees in 1 hour
    },
    notificationChannels: ['email', 'slack']
  });

  console.log('✅ Fee Collection Sentinel created:', feeSentinel.sentinelId);

  console.log('\n🎉 All Sentinels configured successfully!\n');
}

/**
 * Configure Autotasks for Automated Responses
 */
async function setupAutotasks() {
  console.log('🤖 Setting up Defender Autotasks...\n');

  // Autotask 1: Emergency Pause Handler
  const pauseAutotask = await client.autotask.create({
    name: 'CTG - Emergency Pause Handler',
    encodedZippedCode: await client.autotask.getEncodedZippedCodeFromFolder('./defender/autotasks/emergency-pause'),
    trigger: {
      type: 'webhook'
    },
    paused: false,
    relayerId: process.env.DEFENDER_RELAYER_ID
  });

  console.log('✅ Emergency Pause Autotask created:', pauseAutotask.autotaskId);

  // Autotask 2: Daily Health Check
  const healthCheckAutotask = await client.autotask.create({
    name: 'CTG - Daily Health Check',
    encodedZippedCode: await client.autotask.getEncodedZippedCodeFromFolder('./defender/autotasks/health-check'),
    trigger: {
      type: 'schedule',
      cron: '0 8 * * *' // Daily at 8 AM UTC
    },
    paused: false,
    relayerId: process.env.DEFENDER_RELAYER_ID
  });

  console.log('✅ Health Check Autotask created:', healthCheckAutotask.autotaskId);

  console.log('\n🎉 All Autotasks configured successfully!\n');
}

/**
 * Configure Notification Channels
 */
async function setupNotifications() {
  console.log('📧 Setting up notification channels...\n');

  // Email notifications
  if (process.env.ALERT_EMAIL) {
    await client.notification.create({
      type: 'email',
      name: 'CTG Team Email',
      config: {
        emails: [process.env.ALERT_EMAIL]
      },
      paused: false
    });
    console.log('✅ Email notifications configured');
  }

  // Slack notifications
  if (process.env.SLACK_WEBHOOK_URL) {
    await client.notification.create({
      type: 'slack',
      name: 'CTG Team Slack',
      config: {
        url: process.env.SLACK_WEBHOOK_URL
      },
      paused: false
    });
    console.log('✅ Slack notifications configured');
  }

  // Telegram notifications
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    await client.notification.create({
      type: 'telegram',
      name: 'CTG Team Telegram',
      config: {
        botToken: process.env.TELEGRAM_BOT_TOKEN,
        chatId: process.env.TELEGRAM_CHAT_ID
      },
      paused: false
    });
    console.log('✅ Telegram notifications configured');
  }

  console.log('\n🎉 Notification channels configured!\n');
}

/**
 * Main setup function
 */
async function main() {
  try {
    console.log('🚀 Configuring OpenZeppelin Defender for CTG One V3\n');
    console.log('Network:', NETWORK);
    console.log('Contract:', CTG_TOKEN_ADDRESS);
    console.log('');

    await setupNotifications();
    await setupSentinels();
    await setupAutotasks();

    console.log('✅ Defender setup complete!\n');
    console.log('📊 Monitor your contract at: https://defender.openzeppelin.com/');
    console.log('');
  } catch (error) {
    console.error('❌ Error setting up Defender:', error);
    process.exit(1);
  }
}

// Run setup
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = {
  setupSentinels,
  setupAutotasks,
  setupNotifications
};
