-- ============================================================================
-- Rollback Migration: 20261006_004_evidence_vault_soft_delete_down
-- Description: Remove soft delete columns and active document index from evidence_documents
-- ============================================================================

DROP INDEX IF EXISTS idx_evidence_documents_active;

ALTER TABLE evidence_documents
    DROP COLUMN IF EXISTS is_deleted,
    DROP COLUMN IF EXISTS deleted_at;
