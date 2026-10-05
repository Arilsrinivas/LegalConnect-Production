/**
 * LegalConnect Automated Backup Runner & Rotation Service
 * Executes scheduled snapshots and retains the last N backups (default: 30 days).
 * Includes robust worker heartbeat mechanism with failure tracking and timeouts for Docker healthcheck.
 */

const fs = require('fs');
const path = require('path');
const { createBackup } = require('../database/backup');
const logger = require('../backend/src/logger');

const BACKUP_DIR = path.join(__dirname, '..', 'database', 'backups');
const MAX_BACKUPS_RETAINED = parseInt(process.env.MAX_BACKUPS_RETAINED || '30', 10);
const HEARTBEAT_FILE = process.env.BACKUP_HEARTBEAT_FILE || '/tmp/backup-worker-heartbeat.json';
const BACKUP_INTERVAL_MS = parseInt(process.env.BACKUP_INTERVAL_MS || String(24 * 60 * 60 * 1000), 10);
const HEARTBEAT_INTERVAL_MS = parseInt(process.env.BACKUP_HEARTBEAT_INTERVAL_MS || '10000', 10);

const workerState = {
  pid: process.pid,
  status: 'starting',
  startedAt: new Date().toISOString(),
  lastHeartbeat: new Date().toISOString(),
  lastHeartbeatTimestamp: Date.now(),
  uptimeSeconds: 0,
  consecutiveFailures: 0,
  lastBackup: null,
  lastError: null
};

function writeHeartbeat(status = null, extra = {}) {
  if (status) workerState.status = status;
  workerState.pid = process.pid;
  workerState.lastHeartbeat = new Date().toISOString();
  workerState.lastHeartbeatTimestamp = Date.now();
  workerState.uptimeSeconds = Math.floor((Date.now() - new Date(workerState.startedAt).getTime()) / 1000);
  Object.assign(workerState, extra);

  try {
    const dir = path.dirname(HEARTBEAT_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${HEARTBEAT_FILE}.tmp.${process.pid}`;
    fs.writeFileSync(tmpFile, JSON.stringify(workerState, null, 2), 'utf8');
    fs.renameSync(tmpFile, HEARTBEAT_FILE);
  } catch (err) {
    try {
      fs.writeFileSync(HEARTBEAT_FILE, JSON.stringify(workerState, null, 2), 'utf8');
    } catch (wErr) {
      logger.warn(`[Backup Worker] Failed to write heartbeat: ${wErr.message}`);
    }
  }
}

async function runScheduledBackup() {
  logger.info('[Scheduled Backup] Commencing scheduled database snapshot...');
  writeHeartbeat(workerState.status === 'starting' ? 'healthy' : workerState.status);

  try {
    const result = await createBackup();
    logger.audit('DATABASE_BACKUP_COMPLETED', {
      filePath: result.filePath,
      sha256: result.sha256,
      tableCount: result.tableCount
    });

    // Prune older backups
    if (fs.existsSync(BACKUP_DIR)) {
      const files = fs.readdirSync(BACKUP_DIR)
        .filter(f => f.startsWith('legalconnect-backup-') && f.endsWith('.json'))
        .sort();

      if (files.length > MAX_BACKUPS_RETAINED) {
        const toDelete = files.slice(0, files.length - MAX_BACKUPS_RETAINED);
        for (const file of toDelete) {
          const filePath = path.join(BACKUP_DIR, file);
          fs.unlinkSync(filePath);
          logger.info(`[Scheduled Backup] Pruned expired snapshot: ${file}`);
        }
      }
    }

    workerState.consecutiveFailures = 0;
    workerState.lastError = null;
    writeHeartbeat('healthy', {
      lastBackup: {
        timestamp: new Date().toISOString(),
        status: 'success',
        sha256: result.sha256,
        tableCount: result.tableCount,
        filePath: result.filePath
      }
    });

    return result;
  } catch (err) {
    logger.error(`[Scheduled Backup] Backup execution failed: ${err.message}`, { error: err.stack });
    workerState.consecutiveFailures++;
    workerState.lastError = {
      message: err.message,
      timestamp: new Date().toISOString()
    };
    const newStatus = workerState.consecutiveFailures >= 3 ? 'unhealthy' : 'degraded';
    writeHeartbeat(newStatus, {
      lastBackup: {
        timestamp: new Date().toISOString(),
        status: 'failed',
        error: err.message
      }
    });
    throw err;
  }
}

function startBackupDaemon(options = {}) {
  const intervalMs = options.intervalMs || BACKUP_INTERVAL_MS;
  const heartbeatMs = options.heartbeatIntervalMs || HEARTBEAT_INTERVAL_MS;

  logger.info(`[Backup Daemon] Starting LegalConnect backup worker daemon (PID: ${process.pid})`);
  logger.info(`[Backup Daemon] Heartbeat file: ${HEARTBEAT_FILE}, interval: ${heartbeatMs}ms`);
  logger.info(`[Backup Daemon] Backup interval: ${intervalMs}ms, retention: ${MAX_BACKUPS_RETAINED} snapshots`);

  writeHeartbeat('healthy');

  // Maintain periodic heartbeat
  const hbTimer = setInterval(() => {
    writeHeartbeat(workerState.status);
  }, heartbeatMs);

  // Run initial scheduled backup
  runScheduledBackup().catch(err => {
    logger.error(`[Backup Daemon] Initial backup attempt encountered error: ${err.message}`);
  });

  // Schedule recurring backup
  const backupTimer = setInterval(() => {
    runScheduledBackup().catch(err => {
      logger.error(`[Backup Daemon] Recurring backup attempt failed: ${err.message}`);
    });
  }, intervalMs);

  // Graceful shutdown
  const handleShutdown = (signal) => {
    logger.info(`[Backup Daemon] Received ${signal}. Shutting down worker...`);
    clearInterval(hbTimer);
    clearInterval(backupTimer);
    writeHeartbeat('shutting_down');
    process.exit(0);
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));

  return { hbTimer, backupTimer };
}

if (require.main === module) {
  if (process.argv.includes('--daemon')) {
    startBackupDaemon();
  } else {
    runScheduledBackup()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  }
}

module.exports = {
  runScheduledBackup,
  startBackupDaemon,
  writeHeartbeat,
  workerState,
  HEARTBEAT_FILE
};
