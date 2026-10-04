/**
 * LegalConnect Database Adapter & Initializer
 * PostgreSQL 16 via PGlite or external PG Pool
 */

const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');
const { Pool } = require('pg');
const config = require('./config');

let globalDb = null;

async function getDatabase() {
  if (globalDb) return globalDb;

  if (config.DATABASE_URL) {
    const pool = new Pool({ connectionString: config.DATABASE_URL });
    globalDb = {
      type: 'external_pg',
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      close: () => pool.end()
    };
  } else {
    fs.mkdirSync(config.PG_DATA_DIR, { recursive: true });
    const pglite = new PGlite(config.PG_DATA_DIR);
    globalDb = {
      type: 'pglite_embedded',
      query: (sql, params) => pglite.query(sql, params),
      exec: (sql) => pglite.exec(sql),
      close: () => pglite.close()
    };
  }

  await ensureSchema(globalDb);
  return globalDb;
}

async function ensureSchema(db) {
  // Check if primary tables exist
  const res = await db.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'matters';"
  );

  if (res.rows.length === 0) {
    // Apply contracts/schema.sql
    const schemaPathCandidates = [
      path.join(__dirname, '..', '..', 'contracts', 'schema.sql'),
      path.join(__dirname, '..', 'contracts', 'schema.sql'),
      path.join(process.cwd(), 'contracts', 'schema.sql')
    ];
    let schemaSql = '';
    for (const p of schemaPathCandidates) {
      if (fs.existsSync(p)) {
        schemaSql = fs.readFileSync(p, 'utf8');
        break;
      }
    }
    if (schemaSql) {
      await db.exec(schemaSql);
    }
  }

  // Supplemental tables for credentials, intake, messaging, appointments, notifications
  const supplementalSql = `
    CREATE TABLE IF NOT EXISTS auth_credentials (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        password_hash VARCHAR(255) NOT NULL,
        salt VARCHAR(64) NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS intake_records (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id),
        narrative_text TEXT NOT NULL,
        language VARCHAR(10) NOT NULL DEFAULT 'en',
        jurisdiction_state VARCHAR(64),
        jurisdiction_district VARCHAR(64),
        matter_type matter_type_enum,
        extracted_claims JSONB DEFAULT '[]'::jsonb,
        extracted_parties JSONB DEFAULT '[]'::jsonb,
        governing_statutes JSONB DEFAULT '[]'::jsonb,
        plain_language_summary TEXT,
        recommended_courts JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS matter_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
        sender_user_id UUID NOT NULL REFERENCES users(id),
        message_text TEXT NOT NULL,
        is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS appointments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        matter_id UUID REFERENCES matters(id),
        litigant_user_id UUID NOT NULL REFERENCES users(id),
        advocate_user_id UUID NOT NULL REFERENCES users(id),
        scheduled_time TIMESTAMP WITH TIME ZONE NOT NULL,
        duration_minutes INT NOT NULL DEFAULT 30,
        status VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED',
        meeting_link VARCHAR(512),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        matter_id UUID REFERENCES matters(id),
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        notification_type VARCHAR(64) NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await db.exec(supplementalSql);
  await seedInitialData(db);
}

async function seedInitialData(db) {
  // Seed sample authoritative statutory provisions if empty
  const statutes = await db.query('SELECT COUNT(*) as count FROM statutory_provisions;');
  if (parseInt(statutes.rows[0].count, 10) === 0) {
    await db.query(`
      INSERT INTO statutory_provisions (act_name, act_year, section_number, section_title, section_body) VALUES
      ('Bharatiya Sakshya Adhiniyam', 2023, '63', 'Admissibility of electronic records', 'Any information contained in an electronic record which is printed on a paper, stored, recorded or copied in optical or magnetic media or semiconductor memory... shall be deemed to be also a document... subject to the Schedule.'),
      ('Negotiable Instruments Act', 1881, '138', 'Dishonour of cheque for insufficiency, etc., of funds in the account', 'Where any cheque drawn by a person on an account maintained by him with a banker for payment of any amount of money to another person... is returned by the bank unpaid...'),
      ('Limitation Act', 1963, 'Article 54', 'Specific performance of a contract', 'Three years from the date fixed for the performance, or, if no such date is fixed, when the plaintiff has notice that performance is refused.'),
      ('Limitation Act', 1963, 'Article 55', 'Compensation for the breach of any contract', 'Three years when the contract is broken or (where there are successive breaches) when the breach in respect of which the suit is instituted occurs.'),
      ('Industrial Disputes Act', 1947, '25F', 'Conditions precedent to retrenchment of workmen', 'No workman employed in any industry who has been in continuous service for not less than one year under an employer shall be retrenched until the workman has been given one month notice in writing...');
    `);
  }

  // Seed authoritative citations if empty
  const citations = await db.query('SELECT COUNT(*) as count FROM citations;');
  if (parseInt(citations.rows[0].count, 10) === 0) {
    await db.query(`
      INSERT INTO citations (neutral_citation, legacy_citation, case_title, court_name, bench_strength, judgment_date, is_overruled, ratio_summary) VALUES
      ('2020 INSC 452', '(2020) 7 SCC 1', 'Arjun Panditrao Khotkar v. Kailash Kushanrao Gorantyal', 'Supreme Court of India', 3, '2020-07-14', false, 'Certificate under Section 65B(4) is a condition precedent to the admissibility of electronic evidence by way of secondary evidence.'),
      ('2014 INSC 582', '(2014) 9 SCC 129', 'Dashrath Rupsingh Rathod v. State of Maharashtra', 'Supreme Court of India', 3, '2014-08-01', true, 'Place of cheque presentation determines territorial jurisdiction (subsequently superseded by Negotiable Instruments Amendment Act 2015).'),
      ('2018 INSC 965', '(2019) 4 SCC 197', 'Bir Singh v. Mukesh Kumar', 'Supreme Court of India', 2, '2019-02-06', false, 'Presumption under Section 139 of the Negotiable Instruments Act arises once execution of cheque is admitted.');
    `);
  }
}

module.exports = {
  getDatabase,
  ensureSchema
};