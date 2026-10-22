-- ============================================================================
-- LEGALCONNECT PRODUCTION DATABASE MIGRATION
-- Migration: 20261022_005_advocate_onboarding_verification
-- Standard: PostgreSQL 16/18 Compatible • Additive • Non-Destructive • Idempotent
-- Scope: Advocate Onboarding State Machine & Verification Documents
-- ============================================================================

-- 1. Extend verification_status_enum with required workflow states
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

-- 2. Additive columns on advocates table for structured review and submission tracking
ALTER TABLE advocates
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS missing_information TEXT,
    ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS reviewed_by_user_id UUID REFERENCES users(id);

-- 3. Dedicated table for private advocate verification documents (Bar Council ID, Certificates)
CREATE TABLE IF NOT EXISTS advocate_verification_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    advocate_id UUID NOT NULL REFERENCES advocates(id) ON DELETE CASCADE,
    document_type VARCHAR(64) NOT NULL, -- 'BAR_COUNCIL_ID', 'ENROLMENT_CERTIFICATE', 'DEGREE_CERTIFICATE', 'IDENTITY_PROOF', 'OTHER'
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

-- 4. Dedicated table for immutable audit tracking of advocate verification state transitions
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

-- 5. Performance and deterministic search indexes
CREATE INDEX IF NOT EXISTS idx_advocates_verification_enrolment ON advocates(verification_status, enrolment_date ASC);
CREATE INDEX IF NOT EXISTS idx_advocates_bar_state ON advocates(bar_state);
CREATE INDEX IF NOT EXISTS idx_advocates_primary_court ON advocates(primary_court);
CREATE INDEX IF NOT EXISTS idx_advocates_practice_areas ON advocates USING gin (practice_areas);
CREATE INDEX IF NOT EXISTS idx_advocates_languages ON advocates USING gin (languages_spoken);
CREATE INDEX IF NOT EXISTS idx_advocate_verif_docs_advocate_id ON advocate_verification_documents(advocate_id);
CREATE INDEX IF NOT EXISTS idx_advocate_verif_events_advocate_id ON advocate_verification_events(advocate_id, created_at DESC);
