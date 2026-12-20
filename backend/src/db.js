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

  if (config.isProduction && !config.DATABASE_URL && !process.env.VERCEL) {
    throw new Error(
      'FATAL: In production environment, remote PostgreSQL connection string (DATABASE_URL) is strictly mandatory. Accidental PGlite embedded database fallback is disabled.'
    );
  }

  if (process.env.NODE_ENV === 'test' && config.DATABASE_URL) {
    const { assertSafeTestDatabase } = require('./db-guard');
    assertSafeTestDatabase(config.DATABASE_URL);
  }

  if (config.DATABASE_URL) {
    const pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });
    globalDb = {
      type: 'external_pg',
      pool,
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
      withTransaction: async (callback, isolationLevel = 'READ COMMITTED') => {
        const client = await pool.connect();
        try {
          await client.query(`BEGIN TRANSACTION ISOLATION LEVEL ${isolationLevel};`);
          const result = await callback(client);
          await client.query('COMMIT;');
          return result;
        } catch (err) {
          await client.query('ROLLBACK;');
          throw err;
        } finally {
          client.release();
        }
      }
    };
  } else {
    fs.mkdirSync(config.PG_DATA_DIR, { recursive: true });
    const pglite = new PGlite(config.PG_DATA_DIR);
    globalDb = {
      type: 'pglite_embedded',
      query: (sql, params) => pglite.query(sql, params),
      exec: (sql) => pglite.exec(sql),
      close: () => pglite.close(),
      withTransaction: async (callback, isolationLevel = 'READ COMMITTED') => {
        await pglite.exec(`BEGIN TRANSACTION ISOLATION LEVEL ${isolationLevel};`);
        try {
          const result = await callback(pglite);
          await pglite.exec('COMMIT;');
          return result;
        } catch (err) {
          await pglite.exec('ROLLBACK;');
          throw err;
        }
      }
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

    CREATE TABLE IF NOT EXISTS user_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        refresh_token_hash VARCHAR(64) NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        revoked_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        user_agent TEXT,
        ip_address VARCHAR(45)
    );

    CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(refresh_token_hash);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_revoked ON user_sessions(revoked_at);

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

  // Ensure evidence_documents soft-delete columns
  await db.exec(`
    ALTER TABLE evidence_documents ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;
    ALTER TABLE evidence_documents ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
    ALTER TABLE intake_records ADD COLUMN IF NOT EXISTS matter_id UUID REFERENCES matters(id) ON DELETE CASCADE;
    ALTER TABLE intake_records ADD COLUMN IF NOT EXISTS structured_facts JSONB DEFAULT '{}'::jsonb;
    ALTER TABLE intake_records ADD COLUMN IF NOT EXISTS clarifying_questions JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE intake_records ADD COLUMN IF NOT EXISTS clarification_answers JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE intake_records ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
    ALTER TABLE case_solver_findings ADD COLUMN IF NOT EXISTS structured_analysis JSONB DEFAULT '{}'::jsonb;
    ALTER TABLE case_solver_findings ADD COLUMN IF NOT EXISTS confidence_score VARCHAR(16) DEFAULT 'MEDIUM';
    ALTER TABLE case_solver_findings ADD COLUMN IF NOT EXISTS retrieved_sources JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE case_solver_findings ADD COLUMN IF NOT EXISTS document_checklist JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE case_solver_findings ADD COLUMN IF NOT EXISTS deadline_details JSONB DEFAULT '{}'::jsonb;

    -- Phase 6: Advocate Onboarding & Verification State Machine
    DO $$ BEGIN
      ALTER TYPE verification_status_enum ADD VALUE IF NOT EXISTS 'DRAFT';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      ALTER TYPE verification_status_enum ADD VALUE IF NOT EXISTS 'SUBMITTED';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      ALTER TYPE verification_status_enum ADD VALUE IF NOT EXISTS 'PENDING_REVIEW';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      ALTER TYPE verification_status_enum ADD VALUE IF NOT EXISTS 'NEEDS_MORE_INFORMATION';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      ALTER TYPE verification_status_enum ADD VALUE IF NOT EXISTS 'RESUBMITTED';
    EXCEPTION WHEN duplicate_object THEN null; END $$;

    ALTER TABLE advocates
      ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
      ADD COLUMN IF NOT EXISTS missing_information TEXT,
      ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reviewed_by_user_id UUID REFERENCES users(id);

    CREATE TABLE IF NOT EXISTS advocate_verification_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      advocate_id UUID NOT NULL REFERENCES advocates(id) ON DELETE CASCADE,
      document_type VARCHAR(64) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      file_size_bytes BIGINT NOT NULL,
      file_type VARCHAR(128) NOT NULL,
      storage_driver VARCHAR(32) NOT NULL DEFAULT 's3',
      s3_bucket VARCHAR(128),
      s3_key VARCHAR(512) NOT NULL,
      sha256_hex VARCHAR(64) NOT NULL,
      is_verified BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS advocate_verification_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      advocate_id UUID NOT NULL REFERENCES advocates(id) ON DELETE CASCADE,
      actor_user_id UUID REFERENCES users(id),
      previous_status VARCHAR(64),
      new_status VARCHAR(64) NOT NULL,
      notes TEXT,
      structured_data JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_advocates_verification_enrolment ON advocates(verification_status, enrolment_date ASC);
    CREATE INDEX IF NOT EXISTS idx_advocates_bar_state ON advocates(bar_state);
    CREATE INDEX IF NOT EXISTS idx_advocates_primary_court ON advocates(primary_court);
    CREATE INDEX IF NOT EXISTS idx_advocates_practice_areas ON advocates USING gin (practice_areas);
    CREATE INDEX IF NOT EXISTS idx_advocates_languages ON advocates USING gin (languages_spoken);
    CREATE INDEX IF NOT EXISTS idx_advocate_verif_docs_advocate_id ON advocate_verification_documents(advocate_id);
    CREATE INDEX IF NOT EXISTS idx_advocate_verif_events_advocate_id ON advocate_verification_events(advocate_id, created_at DESC);

    -- Phase 7: Hybrid Legal RAG Corpus, Evidence Parsing & Multi-Turn Conversation Memory
    CREATE TABLE IF NOT EXISTS evidence_parsed_texts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      document_id UUID NOT NULL REFERENCES evidence_documents(id) ON DELETE CASCADE,
      matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      extraction_method VARCHAR(64) NOT NULL DEFAULT 'NATIVE_PARSER',
      ocr_status VARCHAR(32) NOT NULL DEFAULT 'EXTRACTED',
      page_count INT NOT NULL DEFAULT 1,
      extracted_text_encrypted TEXT NOT NULL,
      text_sha256 VARCHAR(64) NOT NULL,
      char_count INT NOT NULL DEFAULT 0,
      extracted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(document_id)
    );
    CREATE INDEX IF NOT EXISTS idx_evidence_parsed_matter ON evidence_parsed_texts(matter_id);

    CREATE TABLE IF NOT EXISTS legal_document_chunks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_table VARCHAR(64) NOT NULL,
      source_record_id VARCHAR(128) NOT NULL,
      matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
      document_title VARCHAR(512) NOT NULL,
      hierarchy_path VARCHAR(512) NOT NULL,
      act_name VARCHAR(256),
      section_number VARCHAR(64),
      chunk_type VARCHAR(64) NOT NULL DEFAULT 'STATUTE_SECTION',
      chunk_index INT NOT NULL DEFAULT 0,
      content_text TEXT NOT NULL,
      token_count INT NOT NULL DEFAULT 0,
      embedding_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      sparse_terms_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      court_level INT NOT NULL DEFAULT 3,
      source_url VARCHAR(512),
      official_domain VARCHAR(128),
      is_repealed BOOLEAN NOT NULL DEFAULT FALSE,
      content_sha256 VARCHAR(64) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_matter ON legal_document_chunks(matter_id);
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_source ON legal_document_chunks(source_table, source_record_id);
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_act_sec ON legal_document_chunks(act_name, section_number);
    CREATE INDEX IF NOT EXISTS idx_rag_chunks_repealed ON legal_document_chunks(is_repealed);

    CREATE TABLE IF NOT EXISTS matter_conversations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role VARCHAR(16) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
      message_text TEXT NOT NULL,
      temporal_regime VARCHAR(64),
      retrieval_confidence NUMERIC(5,4),
      citations_json JSONB DEFAULT '[]'::jsonb,
      evidence_matches_json JSONB DEFAULT '[]'::jsonb,
      retrieved_chunk_ids JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_matter_conversations_matter ON matter_conversations(matter_id, created_at ASC);
  `);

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
      ('Negotiable Instruments Act', 1881, '142', 'Cognizance of offences', 'Notwithstanding anything contained in the Code of Criminal Procedure, 1973, no court shall take cognizance of any offence punishable under section 138 except upon a complaint in writing...'),
      ('Limitation Act', 1963, 'Article 54', 'Specific performance of a contract', 'Three years from the date fixed for the performance, or, if no such date is fixed, when the plaintiff has notice that performance is refused.'),
      ('Limitation Act', 1963, 'Article 55', 'Compensation for the breach of any contract', 'Three years when the contract is broken or (where there are successive breaches) when the breach in respect of which the suit is instituted occurs.'),
      ('Industrial Disputes Act', 1947, '25F', 'Conditions precedent to retrenchment of workmen', 'No workman employed in any industry who has been in continuous service for not less than one year under an employer shall be retrenched until the workman has been given one month notice in writing...'),
      ('Payment of Wages Act', 1936, '15', 'Claims arising out of deductions from wages or delay in payment of wages', 'The State Government may appoint one or more persons to be the authority to hear and decide for any specified area all claims arising out of deductions from the wages...'),
      ('Consumer Protection Act', 2019, '35', 'Manner in which complaint shall be made', 'A complaint, in relation to any goods sold or delivered or agreed to be sold or delivered or any service provided or agreed to be provided, may be filed with a District Commission...'),
      ('Consumer Protection Act', 2019, '69', 'Limitation period', 'The District Commission, the State Commission or the National Commission shall not admit a complaint unless it is filed within two years from the date on which the cause of action has arisen.'),
      ('Karnataka Rent Act', 1999, '31', 'Right to recover immediate possession of premises', 'Where a landlord who is in occupation of residential premises is required to vacate...');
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

  // Seed Official Source Registry if empty
  const sources = await db.query('SELECT COUNT(*) as count FROM source_registry;');
  if (parseInt(sources.rows[0].count, 10) === 0) {
    await db.query(`
      INSERT INTO source_registry (source_code, source_name, official_domain, base_url, jurisdiction, authority_level, is_approved, sync_schedule) VALUES
      ('IN-INDIACODE', 'India Code Legislative Repository', 'indiacode.nic.in', 'https://www.indiacode.nic.in', 'Union of India', 'STATUTORY_PRIMARY', true, 'DAILY'),
      ('IN-EGAZETTE', 'The Gazette of India Publications', 'egazette.gov.in', 'https://egazette.gov.in', 'Union of India', 'STATUTORY_DELEGATED', true, 'HOURLY'),
      ('IN-SC-ESCR', 'Supreme Court of India & e-SCR Digital Reports', 'main.sci.gov.in', 'https://main.sci.gov.in', 'All India', 'APEX_JUDICIARY', true, 'DAILY'),
      ('IN-ECOURTS', 'eCourts District & Taluka Judiciary Services', 'services.ecourts.gov.in', 'https://services.ecourts.gov.in', 'All India', 'DISTRICT_COURT', true, 'REALTIME'),
      ('IN-KA-HC', 'High Court of Karnataka Principal Bench & Benches', 'karnatakahi.courtnic.in', 'https://karnatakahi.courtnic.in', 'State of Karnataka', 'HIGH_COURT', true, 'DAILY');
    `);
  }

  // Seed Authoritative Documents if empty
  const authDocs = await db.query('SELECT COUNT(*) as count FROM authoritative_documents;');
  if (parseInt(authDocs.rows[0].count, 10) === 0) {
    const scSource = await db.query("SELECT id FROM source_registry WHERE source_code = 'IN-SC-ESCR'");
    const icSource = await db.query("SELECT id FROM source_registry WHERE source_code = 'IN-INDIACODE'");

    if (scSource.rows.length > 0 && icSource.rows.length > 0) {
      const scId = scSource.rows[0].id;
      const icId = icSource.rows[0].id;

      await db.query(`
        INSERT INTO authoritative_documents 
        (source_id, document_identifier, title, document_type, jurisdiction, version, publication_date, effective_date, source_url, content_sha256, currency_status, provenance_metadata) VALUES
        ($1, 'IN-ACT-1881-26', 'Negotiable Instruments Act, 1881', 'CENTRAL_ACT', 'Union of India', '2015.1', '1881-12-09', '1882-03-01', 'https://www.indiacode.nic.in/handle/123456789/2189', 'a3f5b2c8901234567890abcdef1234567890abcdef1234567890abcdef123456', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE", "amendmentsIncorporated": ["Act 26 of 2015", "Act 20 of 2018"]}'::jsonb),
        ($1, 'IN-ACT-2023-47', 'Bharatiya Sakshya Adhiniyam, 2023', 'CENTRAL_ACT', 'Union of India', '1.0', '2023-12-25', '2024-07-01', 'https://www.indiacode.nic.in/handle/123456789/20054', 'b7d2e4f61234567890abcdef1234567890abcdef1234567890abcdef12345678', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE", "repealsStatute": "Indian Evidence Act, 1872"}'::jsonb),
        ($1, 'IN-ACT-1963-36', 'Limitation Act, 1963', 'CENTRAL_ACT', 'Union of India', '1.0', '1963-10-05', '1964-01-01', 'https://www.indiacode.nic.in/handle/123456789/1564', 'c9e1f3a51234567890abcdef1234567890abcdef1234567890abcdef12345678', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE", "schedule": "Articles 1 to 137"}'::jsonb),
        ($1, 'IN-ACT-2019-35', 'Consumer Protection Act, 2019', 'CENTRAL_ACT', 'Union of India', '1.0', '2019-08-09', '2020-07-20', 'https://www.indiacode.nic.in/handle/123456789/15256', 'f1a2b3c4567890abcdef1234567890abcdef1234567890abcdef1234567890ab', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE", "repealsStatute": "Consumer Protection Act, 1986"}'::jsonb),
        ($1, 'IN-ACT-1936-04', 'Payment of Wages Act, 1936', 'CENTRAL_ACT', 'Union of India', '1.0', '1936-04-23', '1937-03-28', 'https://www.indiacode.nic.in/handle/123456789/2384', 'e2b3c4d51234567890abcdef1234567890abcdef1234567890abcdef12345678', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE"}'::jsonb),
        ($1, 'IN-ACT-1999-34', 'Karnataka Rent Act, 1999', 'STATE_ACT', 'State of Karnataka', '1.0', '2001-11-27', '2001-12-31', 'https://www.indiacode.nic.in/handle/123456789/7391', 'd3c4b5a61234567890abcdef1234567890abcdef1234567890abcdef12345678', 'IN_FORCE', '{"sourceRegistry": "IN-INDIACODE", "state": "Karnataka"}'::jsonb),
        ($2, '2020 INSC 452', 'Arjun Panditrao Khotkar v. Kailash Kushanrao Gorantyal', 'SUPREME_COURT_JUDGMENT', 'All India', '1.0', '2020-07-14', '2020-07-14', 'https://judgments.ecourts.gov.in/pdfsearch/?p=pdf_cache/2020/INSC/452.pdf', 'd4b8e2a11234567890abcdef1234567890abcdef1234567890abcdef12345678', 'IN_FORCE', '{"benchStrength": 3, "ratio": "Certificate under Section 65B(4) is condition precedent"}'::jsonb),
        ($2, '2014 INSC 582', 'Dashrath Rupsingh Rathod v. State of Maharashtra', 'SUPREME_COURT_JUDGMENT', 'All India', '1.0', '2014-08-01', '2014-08-01', 'https://judgments.ecourts.gov.in/pdfsearch/?p=pdf_cache/2014/INSC/582.pdf', 'e5c9f3b21234567890abcdef1234567890abcdef1234567890abcdef12345678', 'SUPERSEDED', '{"benchStrength": 3, "supersededBy": "Negotiable Instruments (Amendment) Act 2015"}'::jsonb);
      `, [icId, scId]);
    }
  }

  // Seed Authority Relationships if empty
  const rels = await db.query('SELECT COUNT(*) as count FROM authority_relationships;');
  if (parseInt(rels.rows[0].count, 10) === 0) {
    const niAct = await db.query("SELECT id FROM authoritative_documents WHERE document_identifier = 'IN-ACT-1881-26'");
    const dashrath = await db.query("SELECT id FROM authoritative_documents WHERE document_identifier = '2014 INSC 582'");
    if (niAct.rows.length > 0 && dashrath.rows.length > 0) {
      await db.query(`
        INSERT INTO authority_relationships (source_doc_id, target_doc_id, relationship_type, effective_date, authoritative_citation, ratio_notes)
        VALUES ($1, $2, 'SUPERSEDES', '2015-06-15', 'Negotiable Instruments (Amendment) Act 2015 Section 142(2)', 'Territorial jurisdiction returned to drawee bank branch where payee maintains account, superseding Dashrath Rathod rule.');
      `, [niAct.rows[0].id, dashrath.rows[0].id]);
    }
  }
}

module.exports = {
  getDatabase,
  ensureSchema
};