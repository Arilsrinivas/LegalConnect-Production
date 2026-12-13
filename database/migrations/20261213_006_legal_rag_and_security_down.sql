-- Rollback Migration 006: Hybrid Legal RAG Corpus & Conversation Memory
BEGIN TRANSACTION;

DROP TABLE IF EXISTS matter_conversations;
DROP TABLE IF EXISTS legal_document_chunks;
DROP TABLE IF EXISTS evidence_parsed_texts;

COMMIT;
