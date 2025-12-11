# OpenZeppelin Defender Setup

Complete monitoring and automated response system for CTG One V3.

## Features

### 🛡️ Sentinels (Monitoring)
Real-time event monitoring with automated alerts:

1. **Large Transfers** - Alert on transfers > 1M CTG
2. **Role Changes** - Monitor admin role grants/revokes
3. **Pause Events** - Track contract pause/unpause
4. **Blacklist/Whitelist** - Monitor access control changes
5. **Upgrades** - Alert on contract upgrades
6. **Fee Collection** - Track high fee collection

### 🤖 Autotasks (Automation)
Automated response workflows:

1. **Emergency Pause** - Auto-pause on threat detection
2. **Daily Health Check** - Monitor contract health metrics

### 📧 Notifications
Multi-channel alerting:
- Email
- Slack
- Telegram
- PagerDuty (for critical alerts)

## Setup

### 1. Install Dependencies

```bash
npm install @openzeppelin/defender-sdk --save-dev
```

### 2. Configure Environment

Create `.env` file:

```bash
# Defender API Credentials
DEFENDER_API_KEY=your_api_key_here
DEFENDER_API_SECRET=your_api_secret_here
DEFENDER_RELAYER_ID=your_relayer_id_here

# Contract Details
CTG_TOKEN_ADDRESS=0x...
NETWORK=polygon

# Notification Channels
ALERT_EMAIL=security@ctg.com
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
TELEGRAM_CHAT_ID=@ctg_alerts
```

### 3. Run Setup Script

```bash
node defender/setup-defender.js
```

This will:
- Create 6 monitoring sentinels
- Deploy 2 autotasks
- Configure notification channels

## Usage

### Monitor Dashboard

Access your monitoring dashboard:
```
https://defender.openzeppelin.com/
```

### Manual Pause Trigger

```bash
curl -X POST https://api.defender.openzeppelin.com/autotasks/YOUR_AUTOTASK_ID/runs/webhook/YOUR_WEBHOOK_KEY \
  -H "Content-Type: application/json" \
  -d '{
    "contractAddress": "0x...",
    "threatType": "MANUAL_TRIGGER",
    "data": {
      "description": "Security incident detected"
    }
  }'
```

### Health Check Report

View daily health reports in Defender dashboard or configure webhook:

```json
{
  "timestamp": "2025-11-25T08:00:00Z",
  "overall": "HEALTHY",
  "summary": {
    "total": 6,
    "passed": 5,
    "warnings": 1,
    "failed": 0,
    "score": "83.3%"
  },
  "checks": [...]
}
```

## Alert Thresholds

### Large Transfer Sentinel
- Trigger: Transfer > 1M CTG tokens
- Cooldown: 60 seconds
- Channels: Email, Slack, Telegram

### Role Change Sentinel
- Trigger: Any role grant/revoke
- Cooldown: None (instant)
- Channels: Email, Slack, PagerDuty

### Emergency Pause
- Auto-pause conditions:
  - 10+ large transfers in 5 minutes
  - 50%+ transaction failure rate
  - Suspicious pattern detection
  - Manual trigger

## Incident Response

### When Alert Received

1. **Check Defender Dashboard** - View transaction details
2. **Verify Threat** - Confirm if legitimate or malicious
3. **Take Action**:
   - If malicious: Trigger emergency pause
   - If legitimate: Whitelist addresses
4. **Document** - Log incident in runbook

### Emergency Pause Procedure

```javascript
// Option 1: Via Defender Dashboard
// Navigate to Autotasks > Emergency Pause > Trigger

// Option 2: Via API
const response = await fetch(WEBHOOK_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contractAddress: CTG_TOKEN_ADDRESS,
    threatType: 'MANUAL_TRIGGER',
    data: { description: 'Security incident' }
  })
});
```

### Unpause Procedure

Requires Timelock governance (48-hour delay):

```bash
# 1. Propose unpause operation
node scripts/propose-upgrade.js

# 2. Wait 48 hours

# 3. Execute unpause
# (Run script again after delay)
```

## Metrics Tracked

### Health Check Metrics
- Contract Status (paused/active)
- Total Supply (deviation from expected)
- Fee Configuration
- Anti-Whale Protection status
- Snapshot System status
- Network Gas Price

### Performance Metrics
- Average transaction gas cost
- Transaction success rate
- Transfer volume (24h/7d/30d)
- Fee collection rate
- Active user count

## Cost Estimation

### Monthly Costs (Polygon)
- Sentinels: ~$10/month per sentinel
- Autotasks: ~$5/month per autotask
- Relayer: ~$20/month base
- **Total: ~$95/month**

### Transaction Costs
- Emergency pause: ~50,000 gas (~$0.10 at 100 gwei)
- Health check: Read-only (free)

## Troubleshooting

### Sentinel Not Triggering
- Verify event signature matches contract ABI
- Check condition expression syntax
- Ensure contract address is correct

### Autotask Failing
- Check relayer has sufficient funds
- Verify API credentials in environment
- Review logs in Defender dashboard

### Notifications Not Received
- Verify webhook URLs are correct
- Check notification channel configuration
- Test with manual trigger

## Best Practices

1. **Test on Testnet First** - Deploy and test all alerts on Amoy
2. **Set Appropriate Thresholds** - Avoid alert fatigue
3. **Document Procedures** - Maintain incident response runbook
4. **Review Regularly** - Check alerts weekly for false positives
5. **Backup Monitoring** - Use multiple notification channels

## Resources

- [Defender Documentation](https://docs.openzeppelin.com/defender/)
- [Sentinel Reference](https://docs.openzeppelin.com/defender/sentinel)
- [Autotask Guide](https://docs.openzeppelin.com/defender/autotasks)
- [Relay Documentation](https://docs.openzeppelin.com/defender/relay)
