-- ============================================================================
-- Migration: 20261006_003_intake_and_ai_analysis
-- Standard: CalmStacks Contract System • PostgreSQL 18 Compatible
-- Description: Add structured facts, clarifying questions, and AI analysis payload columns
-- ============================================================================

ALTER TABLE intake_records
    ADD COLUMN IF NOT EXISTS matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS structured_facts JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS clarifying_questions JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS clarification_answers JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_intake_records_matter_id ON intake_records(matter_id);

ALTER TABLE case_solver_findings
    ADD COLUMN IF NOT EXISTS structured_analysis JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS confidence_score VARCHAR(16) DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS retrieved_sources JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS document_checklist JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS deadline_details JSONB DEFAULT '{}'::jsonb;
