/**
 * LegalConnect Automated Backup Runner & Rotation Service
 * Executes scheduled snapshots and retains the last N backups (default: 30 days).
 */

const fs = require('fs');
const path = require('path');
const { createBackup } = require('../database/backup');
const logger = require('../backend/src/logger');

const BACKUP_DIR = path.join(__dirname, '..', 'database', 'backups');
const MAX_BACKUPS_RETAINED = parseInt(process.env.MAX_BACKUPS_RETAINED || '30', 10);

async function runScheduledBackup() {
  logger.info('[Scheduled Backup] Commencing scheduled database snapshot...');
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

    return result;
  } catch (err) {
    logger.error(`[Scheduled Backup] Backup execution failed: ${err.message}`, { error: err.stack });
    throw err;
  }
}

if (require.main === module) {
  runScheduledBackup()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { runScheduledBackup };
