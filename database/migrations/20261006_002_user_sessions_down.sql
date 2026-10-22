-- ============================================================================
-- Rollback Migration: 20261006_002_user_sessions_down
-- Description: Drop user_sessions table and associated indexes
-- ============================================================================

DROP INDEX IF EXISTS idx_user_sessions_revoked;
DROP INDEX IF EXISTS idx_user_sessions_expires;
DROP INDEX IF EXISTS idx_user_sessions_token;
DROP INDEX IF EXISTS idx_user_sessions_user;
DROP TABLE IF EXISTS user_sessions;
