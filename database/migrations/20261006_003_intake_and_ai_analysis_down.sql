-- ============================================================================
-- Rollback Migration: 20261006_003_intake_and_ai_analysis_down
-- Description: Remove Phase 3 columns from intake_records and case_solver_findings
-- ============================================================================

DROP INDEX IF EXISTS idx_intake_records_matter_id;

ALTER TABLE intake_records
    DROP COLUMN IF EXISTS matter_id,
    DROP COLUMN IF EXISTS structured_facts,
    DROP COLUMN IF EXISTS clarifying_questions,
    DROP COLUMN IF EXISTS clarification_answers,
    DROP COLUMN IF EXISTS updated_at;

ALTER TABLE case_solver_findings
    DROP COLUMN IF EXISTS structured_analysis,
    DROP COLUMN IF EXISTS confidence_score,
    DROP COLUMN IF EXISTS retrieved_sources,
    DROP COLUMN IF EXISTS document_checklist,
    DROP COLUMN IF EXISTS deadline_details;
