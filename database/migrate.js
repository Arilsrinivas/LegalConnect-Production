/**
 * LegalConnect Database Migration Runner
 * Standard: PostgreSQL 16 (Supports native external PG & in-process PGlite)
 */

const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');
const { Pool } = require('pg');

let globalDb = null;

async function getDatabaseConnection(options = {}) {
  if (globalDb) return globalDb;

  const dataDir = options.dataDir || process.env.PG_DATA_DIR || path.join(__dirname, '..', '.data', 'postgres');
  const databaseUrl = process.env.DATABASE_URL;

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

  // Use embedded real PostgreSQL 16 engine (PGlite) with filesystem persistence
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

async function runMigrations(db) {
  console.log('[Migrations] Applying schema contracts...');
  const schemaPath = path.join(__dirname, '..', 'contracts', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  await db.exec(schemaSql);
  console.log('[Migrations] Base schema successfully applied.');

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
      const tables = await runMigrations(db);
      console.log('Tables verified:', tables);
      await db.close();
      console.log('Migration complete.');
    } catch (err) {
      console.error('Migration failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = {
  getDatabaseConnection,
  runMigrations
};
