/**
 * LegalConnect Database Backup Utility
 * Standard: PostgreSQL 16 (PGlite & External PostgreSQL)
 * Generates structured, SHA-256 verified data snapshots for disaster recovery.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDatabaseConnection } = require('./migrate');

const BACKUP_DIR = path.join(__dirname, 'backups');

async function createBackup(outputPath = null) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetFile = outputPath || path.join(BACKUP_DIR, `legalconnect-backup-${timestamp}.json`);
  
  console.log('[Backup] Starting LegalConnect database backup...');
  const db = await getDatabaseConnection();

  // Get all user tables in public schema
  const tablesRes = await db.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"
  );
  const tables = tablesRes.rows.map(r => r.table_name);
  console.log(`[Backup] Discovered ${tables.length} tables to archive.`);

  const snapshot = {
    metadata: {
      platform: 'LegalConnect Production',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      tableCount: tables.length,
      tables: {}
    },
    data: {}
  };

  for (const table of tables) {
    try {
      const rowsRes = await db.query(`SELECT * FROM "${table}";`);
      snapshot.data[table] = rowsRes.rows;
      snapshot.metadata.tables[table] = rowsRes.rows.length;
      console.log(`  [Table Archive] ${table}: ${rowsRes.rows.length} rows`);
    } catch (tblErr) {
      console.warn(`  [Table Warning] Failed to dump ${table}: ${tblErr.message}`);
      snapshot.data[table] = [];
      snapshot.metadata.tables[table] = 0;
    }
  }

  const jsonContent = JSON.stringify(snapshot, null, 2);
  const sha256Digest = crypto.createHash('sha256').update(jsonContent).digest('hex');
  snapshot.metadata.sha256 = sha256Digest;

  fs.writeFileSync(targetFile, JSON.stringify(snapshot, null, 2), 'utf8');

  console.log(`[Backup] Snapshot successfully written to: ${targetFile}`);
  console.log(`[Backup] SHA-256 Digest: ${sha256Digest}`);
  
  return {
    filePath: targetFile,
    sha256: sha256Digest,
    tableCount: tables.length,
    timestamp: snapshot.metadata.timestamp
  };
}

if (require.main === module) {
  (async () => {
    try {
      const result = await createBackup();
      console.log('[Backup Completed Successfully]', result);
      process.exit(0);
    } catch (err) {
      console.error('[Backup Failed]', err);
      process.exit(1);
    }
  })();
}

module.exports = {
  createBackup
};
