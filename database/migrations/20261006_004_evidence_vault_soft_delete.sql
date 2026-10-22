-- ============================================================================
-- Migration: 20261006_004_evidence_vault_soft_delete
-- Standard: CalmStacks Contract System • PostgreSQL 18 Compatible
-- Description: Add soft delete columns and active document partial index to evidence_documents
-- ============================================================================

ALTER TABLE evidence_documents
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_evidence_documents_active
    ON evidence_documents(matter_id, created_at)
    WHERE is_deleted = FALSE;
