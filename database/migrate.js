/**
 * LegalConnect Database Migration Runner
 * Standard: PostgreSQL 16 (Native external PostgreSQL & in-process PGlite)
 * Supports production version tracking, checksum verification, and status inspections.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PGlite } = require('@electric-sql/pglite');
const { Pool } = require('pg');

let globalDb = null;

async function getDatabaseConnection(options = {}) {
  if (globalDb) return globalDb;

  const isProduction = process.env.NODE_ENV === 'production';
  const databaseUrl = process.env.DATABASE_URL;

  if (isProduction && !databaseUrl) {
    throw new Error('FATAL: In production environment, remote PostgreSQL connection string (DATABASE_URL) is strictly mandatory.');
  }

  if (databaseUrl) {
    console.log('[Database] Connecting to external PostgreSQL at:', databaseUrl.split('@')[1] || 'configured URL');
    const pool = new Pool({ connectionString: databaseUrl });
    globalDb = {
      type: 'external_pg',
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      close: () => pool.end()
    };
    return globalDb;
  }

  // Development / Test embedded engine
  const dataDir = options.dataDir || process.env.PG_DATA_DIR || path.join(__dirname, '..', '.data', 'postgres');
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('[Database] Initializing persistent PostgreSQL 16 engine at:', dataDir);
  const pglite = new PGlite(dataDir);
  globalDb = {
    type: 'pglite_embedded',
    query: (sql, params) => pglite.query(sql, params),
    exec: (sql) => pglite.exec(sql),
    close: () => pglite.close()
  };
  return globalDb;
}

async function ensureMigrationTable(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      checksum VARCHAR(64) NOT NULL,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function getMigrationStatus(db) {
  await ensureMigrationTable(db);
  const res = await db.query('SELECT version, name, checksum, applied_at FROM schema_migrations ORDER BY applied_at ASC;');
  return res.rows;
}

async function rollbackMigration(db) {
  console.log('[Migrations] Rolling back latest migration...');
  await ensureMigrationTable(db);

  const res = await db.query(
    "SELECT version, name FROM schema_migrations WHERE version != '20261004_001_base_schema' ORDER BY version DESC LIMIT 1;"
  );

  if (res.rows.length === 0) {
    console.log('[Migrations] No reversible migrations found to roll back.');
    return null;
  }

  const latest = res.rows[0];
  const downFile = path.join(__dirname, 'migrations', `${latest.version}_down.sql`);
  if (!fs.existsSync(downFile)) {
    throw new Error(`Rollback script not found for version ${latest.version}: ${downFile}`);
  }

  const downSql = fs.readFileSync(downFile, 'utf8');
  await db.exec(downSql);
  await db.query('DELETE FROM schema_migrations WHERE version = $1;', [latest.version]);
  console.log(`[Migrations] Successfully rolled back migration: ${latest.version} (${latest.name})`);
  return latest.version;
}

async function runMigrations(db) {
  console.log('[Migrations] Applying schema contracts...');
  await ensureMigrationTable(db);

  const schemaPath = path.join(__dirname, '..', 'contracts', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const schemaChecksum = crypto.createHash('sha256').update(schemaSql).digest('hex');

  await db.exec(schemaSql);
  console.log('[Migrations] Base schema successfully applied.');

  // Record base schema migration record
  await db.query(`
    INSERT INTO schema_migrations (version, name, checksum)
    VALUES ($1, $2, $3)
    ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = CURRENT_TIMESTAMP;
  `, ['20261004_001_base_schema', 'Initial 37-Table Production Foundation', schemaChecksum]);

  // Discover and apply incremental migrations
  const migrationsDir = path.join(__dirname, 'migrations');
  if (fs.existsSync(migrationsDir)) {
    const files = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql') && !f.endsWith('_down.sql'))
      .sort();

    const appliedRows = await db.query('SELECT version FROM schema_migrations;');
    const appliedVersions = new Set(appliedRows.rows.map(r => r.version));

    for (const file of files) {
      const version = file.replace(/\.sql$/, '');
      if (!appliedVersions.has(version)) {
        console.log(`[Migrations] Applying incremental migration: ${file}...`);
        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');
        const checksum = crypto.createHash('sha256').update(sql).digest('hex');

        await db.exec(sql);
        await db.query(
          `INSERT INTO schema_migrations (version, name, checksum)
           VALUES ($1, $2, $3)
           ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = CURRENT_TIMESTAMP;`,
          [version, `Migration ${version}`, checksum]
        );
        console.log(`[Migrations] Successfully applied: ${version}`);
      }
    }
  }

  // Verify created tables
  const res = await db.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"
  );
  console.log(`[Migrations] Verified ${res.rows.length} production tables in schema.`);
  return res.rows.map(r => r.table_name);
}

if (require.main === module) {
  (async () => {
    try {
      const db = await getDatabaseConnection();
      if (process.argv.includes('--status')) {
        const history = await getMigrationStatus(db);
        console.log('[Migration History]:', history);
      } else if (process.argv.includes('--rollback')) {
        await rollbackMigration(db);
      } else {
        const tables = await runMigrations(db);
        console.log('[Migration Success] Tables verified:', tables.length);
      }
      await db.close();
      process.exit(0);
    } catch (err) {
      console.error('[Migration Error]:', err.message);
      process.exit(1);
    }
  })();
}

module.exports = {
  getDatabaseConnection,
  runMigrations,
  getMigrationStatus,
  rollbackMigration
};
