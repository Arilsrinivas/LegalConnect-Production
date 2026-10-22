-- ============================================================================
-- LEGALCONNECT PRODUCTION DATABASE MIGRATION ROLLBACK
-- Migration: 20261022_005_advocate_onboarding_verification_down
-- ============================================================================

DROP TABLE IF EXISTS advocate_verification_events;
DROP TABLE IF EXISTS advocate_verification_documents;

DROP INDEX IF EXISTS idx_advocates_verification_enrolment;
DROP INDEX IF EXISTS idx_advocates_bar_state;
DROP INDEX IF EXISTS idx_advocates_primary_court;
DROP INDEX IF EXISTS idx_advocates_practice_areas;
DROP INDEX IF EXISTS idx_advocates_languages;
DROP INDEX IF EXISTS idx_advocate_verif_docs_advocate_id;
DROP INDEX IF EXISTS idx_advocate_verif_events_advocate_id;

ALTER TABLE advocates
    DROP COLUMN IF EXISTS rejection_reason,
    DROP COLUMN IF EXISTS missing_information,
    DROP COLUMN IF EXISTS submitted_at,
    DROP COLUMN IF EXISTS reviewed_at,
    DROP COLUMN IF EXISTS reviewed_by_user_id;

-- Note: Enum values in PostgreSQL cannot be safely dropped without recreating the enum type;
-- values will remain unreferenced if unused.
