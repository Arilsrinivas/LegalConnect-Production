/**
 * LegalConnect Backup Worker Healthcheck Prober
 * Validates worker heartbeat, timeout/freshness, consecutive failures, and process liveness.
 * Zero HTTP overhead; pure filesystem heartbeat inspection.
 */

const fs = require('fs');
const path = require('path');

const HEARTBEAT_FILE = process.env.BACKUP_HEARTBEAT_FILE || '/tmp/backup-worker-heartbeat.json';
const MAX_AGE_MS = parseInt(process.env.BACKUP_MAX_HEARTBEAT_AGE_MS || '60000', 10); // 60s timeout

function checkHealth() {
  if (!fs.existsSync(HEARTBEAT_FILE)) {
    console.error(`[HealthCheck FAIL] Heartbeat file does not exist at ${HEARTBEAT_FILE}`);
    process.exit(1);
  }

  let heartbeat;
  try {
    const raw = fs.readFileSync(HEARTBEAT_FILE, 'utf8');
    heartbeat = JSON.parse(raw);
  } catch (err) {
    console.error(`[HealthCheck FAIL] Cannot parse heartbeat JSON: ${err.message}`);
    process.exit(1);
  }

  const now = Date.now();
  const age = now - (heartbeat.lastHeartbeatTimestamp || 0);

  if (age > MAX_AGE_MS) {
    console.error(`[HealthCheck FAIL] Heartbeat timeout: last recorded ${age}ms ago (threshold: ${MAX_AGE_MS}ms)`);
    process.exit(1);
  }

  if (heartbeat.status === 'unhealthy') {
    console.error(`[HealthCheck FAIL] Worker status is unhealthy: consecutiveFailures=${heartbeat.consecutiveFailures}, error=${JSON.stringify(heartbeat.lastError)}`);
    process.exit(1);
  }

  if (heartbeat.status === 'shutting_down') {
    console.error('[HealthCheck FAIL] Worker is shutting down');
    process.exit(1);
  }

  if (heartbeat.consecutiveFailures >= 3) {
    console.error(`[HealthCheck FAIL] Exceeded consecutive failure threshold: ${heartbeat.consecutiveFailures}`);
    process.exit(1);
  }

  // Check process liveness if PID is recorded
  if (heartbeat.pid) {
    try {
      process.kill(heartbeat.pid, 0);
    } catch (err) {
      if (err.code === 'ESRCH') {
        console.error(`[HealthCheck FAIL] Worker process (PID ${heartbeat.pid}) is no longer running`);
        process.exit(1);
      }
      // EPERM is acceptable (process exists under another user)
    }
  }

  console.log(`[HealthCheck OK] Status=${heartbeat.status}, PID=${heartbeat.pid}, Uptime=${heartbeat.uptimeSeconds}s, LastBackup=${heartbeat.lastBackup ? heartbeat.lastBackup.status : 'pending'}`);
  process.exit(0);
}

if (require.main === module) {
  checkHealth();
}

module.exports = { checkHealth, HEARTBEAT_FILE, MAX_AGE_MS };
