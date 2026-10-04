-- ============================================================================
-- LEGALCONNECT PRODUCTION DATABASE SCHEMA (POSTGRESQL 16)
-- Contract Version: 1.0.0
-- Standard: CalmStacks Contract System
-- Compliant: BCI Rule 36 • DPDP Act 2023 • BSA 2023 Sec 63 • IT Act Sec 79
-- ============================================================================

BEGIN TRANSACTION;

-- Native PostgreSQL 13+ has gen_random_uuid() built-in.
-- Wrap extensions in exception handlers for compatibility across all environments.
DO $$ BEGIN
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ============================================================================
-- 1. ENUMS
-- ============================================================================

DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM (
        'LITIGANT',
        'ADVOCATE',
        'SME_ADMIN',
        'SYSTEM_ADMIN'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE matter_type_enum AS ENUM (
        'EMPLOYMENT_DISPUTE',
        'TENANCY_DISPUTE',
        'CONSUMER_COMPLAINT',
        'CHEQUE_DISHONOUR_NI138',
        'SUMMARY_CONTRACT_DEBT',
        'MOTOR_ACCIDENT_CLAIMS',
        'FAMILY_MATRIMONIAL',
        'COMMERCIAL_DISPUTE',
        'GENERAL_CIVIL',
        'CRIMINAL_DEFENSE'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE matter_status_enum AS ENUM (
        'DRAFT_INTAKE',
        'SEEKER_CONSENTED',
        'ADVOCATE_MATCHED',
        'PRE_LITIGATION_NOTICE',
        'FILED_IN_COURT',
        'PLEADINGS_COMPLETE',
        'EVIDENCE_STAGE',
        'FINAL_ARGUMENTS',
        'DISPOSED',
        'APPEAL_OR_EXECUTION'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE graph_node_type_enum AS ENUM (
        'MATTER',
        'PARTY',
        'ADVOCATE',
        'COURT_FORUM',
        'CLAIM',
        'FACT',
        'EVIDENCE_DOCUMENT',
        'DOCUMENT_HASH',
        'STATUTORY_SECTION',
        'PRECEDENT_CITATION',
        'COURT_ORDER',
        'PROCEDURAL_DEADLINE'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE graph_edge_type_enum AS ENUM (
        'BINDS_PARTY',
        'REPRESENTED_BY',
        'FILED_IN',
        'HAS_CLAIM',
        'ASSERTED_BY',
        'ASSERTED_AGAINST',
        'SUBSTANTIATED_BY',
        'HAS_HASH_DIGEST',
        'GOVERNED_BY',
        'PRECEDENT_AUTHORITY',
        'ISSUED_ORDER',
        'NEXT_PROCEDURAL_STEP',
        'CALCULATES_DEADLINE',
        'CONTRADICTS_FACT',
        'CORROBORATES_FACT',
        'TRANSITIONED_TO'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE limitation_status_enum AS ENUM (
        'WITHIN_LIMITATION',
        'EXPIRING_SOON',
        'TIME_BARRED',
        'EXEMPT_OR_CONTINUING'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE verification_status_enum AS ENUM (
        'PENDING',
        'VERIFIED',
        'REJECTED',
        'SUSPENDED'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_status_enum AS ENUM (
        'PENDING',
        'AUTHORIZED',
        'CAPTURED',
        'FAILED',
        'REFUNDED'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================================
-- 2. CORE USERS & ADVOCATE DIRECTORY (BCI RULE 36 COMPLIANT)
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role user_role_enum NOT NULL DEFAULT 'LITIGANT',
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number_masked VARCHAR(20) NOT NULL,
    phone_hash VARCHAR(64) NOT NULL,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS advocates (
    id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bar_enrolment_no VARCHAR(64) UNIQUE NOT NULL,
    bar_state VARCHAR(64) NOT NULL,
    enrolment_date DATE NOT NULL,
    primary_court VARCHAR(255) NOT NULL,
    admitted_courts TEXT[] NOT NULL DEFAULT '{}',
    academic_degrees TEXT[] NOT NULL DEFAULT '{}',
    practice_areas TEXT[] NOT NULL DEFAULT '{}',
    languages_spoken TEXT[] NOT NULL DEFAULT '{}',
    verification_status verification_status_enum NOT NULL DEFAULT 'PENDING',
    verified_at TIMESTAMP WITH TIME ZONE,
    subscription_plan VARCHAR(32) NOT NULL DEFAULT 'SOLO_SAAS_MONTHLY',
    is_accepting_matters BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bar_enrolments (
    id SERIAL PRIMARY KEY,
    enrolment_no VARCHAR(64) UNIQUE NOT NULL,
    state_bar_council VARCHAR(64) NOT NULL,
    advocate_name VARCHAR(255) NOT NULL,
    is_valid BOOLEAN NOT NULL DEFAULT FALSE,
    checked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. MATTERS & CASEGRAPH PERSISTENT KNOWLEDGE TOPOLOGY
-- ============================================================================

CREATE TABLE IF NOT EXISTS matters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_number VARCHAR(32) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    matter_type matter_type_enum NOT NULL,
    status matter_status_enum NOT NULL DEFAULT 'DRAFT_INTAKE',
    primary_seeker_id UUID NOT NULL REFERENCES users(id),
    assigned_advocate_id UUID REFERENCES advocates(id),
    jurisdiction_state VARCHAR(64) NOT NULL,
    jurisdiction_district VARCHAR(64) NOT NULL,
    cnr_number VARCHAR(16),
    matter_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS matter_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    participant_role VARCHAR(64) NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_matter_user UNIQUE (matter_id, user_id)
);

CREATE TABLE IF NOT EXISTS case_graph_nodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    node_type graph_node_type_enum NOT NULL,
    label VARCHAR(255) NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS case_graph_edges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    source_node_id UUID NOT NULL REFERENCES case_graph_nodes(id) ON DELETE CASCADE,
    target_node_id UUID NOT NULL REFERENCES case_graph_nodes(id) ON DELETE CASCADE,
    edge_type graph_edge_type_enum NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_graph_edge UNIQUE (source_node_id, target_node_id, edge_type)
);

-- ============================================================================
-- 4. EVIDENCE VAULT & BSA 2023 SEC 63 CRYPTOGRAPHIC CERTIFICATES
-- ============================================================================

CREATE TABLE IF NOT EXISTS evidence_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    uploaded_by_user_id UUID NOT NULL REFERENCES users(id),
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(64) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    storage_uri VARCHAR(512) NOT NULL,
    classification VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS document_hashes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID UNIQUE NOT NULL REFERENCES evidence_documents(id) ON DELETE CASCADE,
    sha256_hex CHAR(64) NOT NULL,
    byte_size BIGINT NOT NULL,
    upload_ip VARCHAR(45) NOT NULL,
    recorded_utc TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    hash_algorithm VARCHAR(16) NOT NULL DEFAULT 'SHA-256'
);

CREATE TABLE IF NOT EXISTS bsa_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_number VARCHAR(64) UNIQUE NOT NULL,
    document_id UUID NOT NULL REFERENCES evidence_documents(id) ON DELETE CASCADE,
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    part_a_declarant_name VARCHAR(255) NOT NULL,
    part_a_device_info VARCHAR(255) NOT NULL,
    part_b_custodian_name VARCHAR(255) NOT NULL,
    sha256_hex CHAR(64) NOT NULL,
    pdf_storage_uri VARCHAR(512) NOT NULL,
    verification_qr_url VARCHAR(512) NOT NULL,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 5. AUTHORITATIVE STATUTES & CITATIONS REPOSITORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS statutory_provisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    act_name VARCHAR(255) NOT NULL,
    act_year INT NOT NULL,
    chapter VARCHAR(64),
    section_number VARCHAR(32) NOT NULL,
    section_title VARCHAR(255) NOT NULL,
    section_body TEXT NOT NULL,
    explanations JSONB DEFAULT '[]'::jsonb,
    illustrations JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    colonial_repealed_equivalent VARCHAR(255),
    india_code_urn VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS citations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    neutral_citation VARCHAR(64) UNIQUE NOT NULL,
    legacy_citation VARCHAR(128),
    case_title VARCHAR(255) NOT NULL,
    court_name VARCHAR(255) NOT NULL,
    bench_strength INT NOT NULL DEFAULT 2,
    judgment_date DATE NOT NULL,
    is_overruled BOOLEAN NOT NULL DEFAULT FALSE,
    overruled_by_citation_id UUID REFERENCES citations(id),
    ratio_summary TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 6. CASE SOLVER RUNS & INGREDIENT REASONING FINDINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS case_solver_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    triggered_by_user_id UUID NOT NULL REFERENCES users(id),
    model_version VARCHAR(64) NOT NULL,
    run_status VARCHAR(32) NOT NULL DEFAULT 'RUNNING',
    execution_time_ms INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS case_solver_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL REFERENCES case_solver_runs(id) ON DELETE CASCADE,
    claim_id UUID REFERENCES case_graph_nodes(id),
    statutory_section_id UUID REFERENCES statutory_provisions(id),
    limitation_status limitation_status_enum NOT NULL,
    limitation_days_left INT,
    ingredients_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
    evidentiary_gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
    verified_citations JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_procedural_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 7. COURT HEARINGS & 16-CHAR CNR TRACKER
-- ============================================================================

CREATE TABLE IF NOT EXISTS court_cnr_trackers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cnr_number VARCHAR(16) UNIQUE NOT NULL,
    state_code CHAR(2) NOT NULL,
    district_code CHAR(2) NOT NULL,
    court_complex_code CHAR(2) NOT NULL,
    registration_serial CHAR(6) NOT NULL,
    filing_year CHAR(4) NOT NULL,
    last_synced_at TIMESTAMP WITH TIME ZONE,
    sync_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    raw_docket_payload JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS court_hearings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    cnr_number VARCHAR(16) NOT NULL REFERENCES court_cnr_trackers(cnr_number),
    court_name VARCHAR(255) NOT NULL,
    hearing_date DATE NOT NULL,
    causelist_serial VARCHAR(32),
    purpose_of_hearing VARCHAR(255) NOT NULL,
    interim_order_summary TEXT,
    order_document_id UUID REFERENCES evidence_documents(id),
    synced_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 8. PAYMENTS, DPDP CONSENT & IMMUTABLE AUDIT LEDGER
-- ============================================================================

CREATE TABLE IF NOT EXISTS tech_fee_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id),
    user_id UUID NOT NULL REFERENCES users(id),
    order_id VARCHAR(64) UNIQUE NOT NULL,
    amount_inr NUMERIC(10, 2) NOT NULL,
    gst_inr NUMERIC(10, 2) NOT NULL,
    total_inr NUMERIC(10, 2) NOT NULL,
    upi_transaction_id VARCHAR(128),
    payment_status payment_status_enum NOT NULL DEFAULT 'PENDING',
    payment_gateway VARCHAR(32) NOT NULL DEFAULT 'UPI_RAZORPAY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    matter_id UUID REFERENCES matters(id),
    notice_version VARCHAR(64) NOT NULL,
    notice_sha256 CHAR(64) NOT NULL,
    client_ip VARCHAR(45) NOT NULL,
    user_agent TEXT NOT NULL,
    is_granted BOOLEAN NOT NULL DEFAULT TRUE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS audit_ledger (
    sequence_id BIGSERIAL PRIMARY KEY,
    matter_id UUID REFERENCES matters(id),
    actor_user_id UUID REFERENCES users(id),
    action_type VARCHAR(64) NOT NULL,
    entity_affected VARCHAR(64) NOT NULL,
    entity_id UUID,
    previous_state_hash CHAR(64),
    current_state_hash CHAR(64) NOT NULL,
    client_ip VARCHAR(45) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. PERFORMANCE INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_matters_seeker ON matters(primary_seeker_id);
CREATE INDEX IF NOT EXISTS idx_matters_advocate ON matters(assigned_advocate_id);
CREATE INDEX IF NOT EXISTS idx_matters_cnr ON matters(cnr_number);
CREATE INDEX IF NOT EXISTS idx_case_graph_nodes_matter ON case_graph_nodes(matter_id, node_type);
CREATE INDEX IF NOT EXISTS idx_case_graph_edges_matter ON case_graph_edges(matter_id, edge_type);
CREATE INDEX IF NOT EXISTS idx_case_graph_edges_source ON case_graph_edges(source_node_id);
CREATE INDEX IF NOT EXISTS idx_case_graph_edges_target ON case_graph_edges(target_node_id);
CREATE INDEX IF NOT EXISTS idx_document_hashes_sha ON document_hashes(sha256_hex);
CREATE INDEX IF NOT EXISTS idx_bsa_cert_document ON bsa_certificates(document_id);
CREATE INDEX IF NOT EXISTS idx_statute_act_sec ON statutory_provisions(act_name, section_number);
CREATE INDEX IF NOT EXISTS idx_citations_neutral ON citations(neutral_citation);
CREATE INDEX IF NOT EXISTS idx_court_hearings_matter ON court_hearings(matter_id, hearing_date);
CREATE INDEX IF NOT EXISTS idx_consent_records_user ON consent_records(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_ledger_matter ON audit_ledger(matter_id, sequence_id);

COMMIT;
