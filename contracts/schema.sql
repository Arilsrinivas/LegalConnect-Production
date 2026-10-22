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
        'DRAFT',
        'SUBMITTED',
        'PENDING_REVIEW',
        'NEEDS_MORE_INFORMATION',
        'RESUBMITTED',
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
    rejection_reason TEXT,
    missing_information TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    reviewed_by_user_id UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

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
    matter_id UUID,
    structured_facts JSONB DEFAULT '{}'::jsonb,
    clarifying_questions JSONB DEFAULT '[]'::jsonb,
    clarification_answers JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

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

CREATE TABLE IF NOT EXISTS matter_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    sender_user_id UUID NOT NULL REFERENCES users(id),
    message_text TEXT NOT NULL,
    is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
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
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMP WITH TIME ZONE,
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
    structured_analysis JSONB DEFAULT '{}'::jsonb,
    confidence_score VARCHAR(16) DEFAULT 'MEDIUM',
    retrieved_sources JSONB DEFAULT '[]'::jsonb,
    document_checklist JSONB DEFAULT '[]'::jsonb,
    deadline_details JSONB DEFAULT '{}'::jsonb,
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
CREATE INDEX IF NOT EXISTS idx_evidence_documents_active ON evidence_documents(matter_id, created_at) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_statute_act_sec ON statutory_provisions(act_name, section_number);
CREATE INDEX IF NOT EXISTS idx_citations_neutral ON citations(neutral_citation);
CREATE INDEX IF NOT EXISTS idx_court_hearings_matter ON court_hearings(matter_id, hearing_date);
CREATE INDEX IF NOT EXISTS idx_consent_records_user ON consent_records(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_ledger_matter ON audit_ledger(matter_id, sequence_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_revoked ON user_sessions(revoked_at);

-- ============================================================================
-- 10. AUTHORITATIVE KNOWLEDGE ENGINE & OFFICIAL SOURCE REGISTRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS source_registry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_code VARCHAR(64) UNIQUE NOT NULL,
    source_name VARCHAR(255) NOT NULL,
    official_domain VARCHAR(255) NOT NULL,
    base_url VARCHAR(512) NOT NULL,
    jurisdiction VARCHAR(64) NOT NULL,
    authority_level VARCHAR(64) NOT NULL,
    is_approved BOOLEAN NOT NULL DEFAULT TRUE,
    sync_schedule VARCHAR(64) DEFAULT 'DAILY',
    last_synced_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS authoritative_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES source_registry(id) ON DELETE CASCADE,
    document_identifier VARCHAR(255) NOT NULL,
    title VARCHAR(512) NOT NULL,
    document_type VARCHAR(64) NOT NULL,
    jurisdiction VARCHAR(64) NOT NULL,
    version VARCHAR(32) NOT NULL DEFAULT '1.0',
    publication_date DATE,
    effective_date DATE,
    retrieval_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    source_url VARCHAR(1024) NOT NULL,
    content_sha256 CHAR(64) NOT NULL,
    currency_status VARCHAR(32) NOT NULL DEFAULT 'IN_FORCE',
    provenance_metadata JSONB DEFAULT '{}'::jsonb,
    raw_content TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(source_id, document_identifier, version)
);

CREATE TABLE IF NOT EXISTS authority_relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_doc_id UUID NOT NULL REFERENCES authoritative_documents(id) ON DELETE CASCADE,
    target_doc_id UUID NOT NULL REFERENCES authoritative_documents(id) ON DELETE CASCADE,
    relationship_type VARCHAR(32) NOT NULL,
    effective_date DATE,
    authoritative_citation VARCHAR(255),
    ratio_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 11. CASEGRAPH EXPANDED OPERATING LAYER (TASKS, DEADLINES, INSTRUCTIONS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS matter_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to_user_id UUID REFERENCES users(id),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    priority VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
    due_date TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS matter_deadlines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    statutory_basis VARCHAR(255) NOT NULL,
    deadline_date DATE NOT NULL,
    is_statutory BOOLEAN NOT NULL DEFAULT TRUE,
    reminder_days_before INT NOT NULL DEFAULT 7,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lawyer_instructions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    litigant_user_id UUID NOT NULL REFERENCES users(id),
    advocate_user_id UUID NOT NULL REFERENCES users(id),
    scope_of_representation TEXT NOT NULL,
    specific_instructions TEXT NOT NULL,
    is_privileged BOOLEAN NOT NULL DEFAULT TRUE,
    client_acknowledged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    advocate_accepted_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS evidence_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    requested_by_advocate_id UUID NOT NULL REFERENCES users(id),
    requested_from_user_id UUID NOT NULL REFERENCES users(id),
    item_title VARCHAR(255) NOT NULL,
    reason_and_statutory_need TEXT NOT NULL,
    mandatory_by_date DATE,
    status VARCHAR(32) NOT NULL DEFAULT 'REQUESTED',
    fulfilled_document_id UUID REFERENCES evidence_documents(id),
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

-- ============================================================================
-- 12. PAYMENTS ABSTRACTION & RAZORPAY / UPI RECONCILIATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS payment_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id),
    user_id UUID NOT NULL REFERENCES users(id),
    order_reference VARCHAR(64) UNIQUE NOT NULL,
    amount_inr NUMERIC(10, 2) NOT NULL,
    gst_inr NUMERIC(10, 2) NOT NULL,
    total_inr NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(32) NOT NULL DEFAULT 'CREATED',
    razorpay_order_id VARCHAR(128),
    razorpay_payment_id VARCHAR(128),
    razorpay_signature VARCHAR(256),
    idempotency_key VARCHAR(128) UNIQUE,
    gateway_mode VARCHAR(32) NOT NULL DEFAULT 'SANDBOX',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refund_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id UUID NOT NULL REFERENCES payment_orders(id),
    refund_reference VARCHAR(64) UNIQUE NOT NULL,
    amount_inr NUMERIC(10, 2) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'INITIATED',
    razorpay_refund_id VARCHAR(128),
    processed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 13. OMNICHANNEL NOTIFICATIONS, SECURITY EVENTS & ADVOCATE REVIEWS
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS notification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    matter_id UUID REFERENCES matters(id),
    channel VARCHAR(32) NOT NULL,
    template_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    sanitized_summary TEXT NOT NULL,
    delivery_status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(64) NOT NULL,
    actor_user_id UUID REFERENCES users(id),
    target_resource VARCHAR(255),
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT,
    severity VARCHAR(32) NOT NULL DEFAULT 'WARNING',
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS case_solver_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    advocate_user_id UUID NOT NULL REFERENCES users(id),
    dossier_id VARCHAR(128) NOT NULL,
    review_status VARCHAR(32) NOT NULL,
    advocate_notes TEXT,
    modified_findings JSONB,
    reviewed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dpo_grievances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    matter_id UUID REFERENCES matters(id) ON DELETE SET NULL,
    grievance_type VARCHAR(64) NOT NULL,
    grievance_text TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
    assigned_dpo_notes TEXT,
    resolution_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- ============================================================================
-- 14. PERFORMANCE INDEXES FOR EXPANDED LAYER
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_source_registry_domain ON source_registry(official_domain);
CREATE INDEX IF NOT EXISTS idx_authoritative_docs_ident ON authoritative_documents(document_identifier);
CREATE INDEX IF NOT EXISTS idx_authoritative_docs_hash ON authoritative_documents(content_sha256);
CREATE INDEX IF NOT EXISTS idx_authority_rel_source ON authority_relationships(source_doc_id);
CREATE INDEX IF NOT EXISTS idx_authority_rel_target ON authority_relationships(target_doc_id);
CREATE INDEX IF NOT EXISTS idx_intake_user ON intake_records(user_id);
CREATE INDEX IF NOT EXISTS idx_matter_messages_matter ON matter_messages(matter_id);
CREATE INDEX IF NOT EXISTS idx_appointments_matter ON appointments(matter_id);
CREATE INDEX IF NOT EXISTS idx_appointments_litigant ON appointments(litigant_user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_advocate ON appointments(advocate_user_id);
CREATE INDEX IF NOT EXISTS idx_matter_tasks_matter ON matter_tasks(matter_id, status);
CREATE INDEX IF NOT EXISTS idx_matter_tasks_assigned ON matter_tasks(assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_matter_deadlines_matter ON matter_deadlines(matter_id, deadline_date);
CREATE INDEX IF NOT EXISTS idx_lawyer_instructions_matter ON lawyer_instructions(matter_id);
CREATE INDEX IF NOT EXISTS idx_evidence_requests_matter ON evidence_requests(matter_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_orders_matter ON payment_orders(matter_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_orders_ref ON payment_orders(order_reference);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notification_logs_user ON notification_logs(user_id, delivery_status);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(event_type, severity);
CREATE INDEX IF NOT EXISTS idx_case_solver_reviews_matter ON case_solver_reviews(matter_id);

-- Phase 6: Advocate Onboarding & Directory Indexes
CREATE INDEX IF NOT EXISTS idx_advocates_verification_enrolment ON advocates(verification_status, enrolment_date ASC);
CREATE INDEX IF NOT EXISTS idx_advocates_bar_state ON advocates(bar_state);
CREATE INDEX IF NOT EXISTS idx_advocates_primary_court ON advocates(primary_court);
CREATE INDEX IF NOT EXISTS idx_advocates_practice_areas ON advocates USING gin (practice_areas);
CREATE INDEX IF NOT EXISTS idx_advocates_languages ON advocates USING gin (languages_spoken);
CREATE INDEX IF NOT EXISTS idx_advocate_verif_docs_advocate_id ON advocate_verification_documents(advocate_id);
CREATE INDEX IF NOT EXISTS idx_advocate_verif_events_advocate_id ON advocate_verification_events(advocate_id, created_at DESC);

COMMIT;
