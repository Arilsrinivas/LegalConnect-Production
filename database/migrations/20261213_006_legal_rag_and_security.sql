-- ============================================================================
-- MIGRATION 006: HYBRID LEGAL RAG CORPUS, EVIDENCE PARSING & CONVERSATION MEMORY
-- PostgreSQL 16/18 & PGlite Compatible (Additive, Non-Destructive)
-- ============================================================================

BEGIN TRANSACTION;

-- 1. Parsed & Cleaned Document Text for Evidence Vault (Envelope Encrypted)
CREATE TABLE IF NOT EXISTS evidence_parsed_texts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES evidence_documents(id) ON DELETE CASCADE,
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    extraction_method VARCHAR(64) NOT NULL DEFAULT 'NATIVE_PARSER',
    ocr_status VARCHAR(32) NOT NULL DEFAULT 'EXTRACTED',
    page_count INT NOT NULL DEFAULT 1,
    extracted_text_encrypted TEXT NOT NULL,
    text_sha256 VARCHAR(64) NOT NULL,
    char_count INT NOT NULL DEFAULT 0,
    extracted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(document_id)
);

CREATE INDEX IF NOT EXISTS idx_evidence_parsed_matter ON evidence_parsed_texts(matter_id);

-- 2. Structure-Aware Legal Document Chunks (Public Corpus + Private Matter Evidence)
CREATE TABLE IF NOT EXISTS legal_document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_table VARCHAR(64) NOT NULL,
    source_record_id VARCHAR(128) NOT NULL,
    matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
    document_title VARCHAR(512) NOT NULL,
    hierarchy_path VARCHAR(512) NOT NULL,
    act_name VARCHAR(256),
    section_number VARCHAR(64),
    chunk_type VARCHAR(64) NOT NULL DEFAULT 'STATUTE_SECTION',
    chunk_index INT NOT NULL DEFAULT 0,
    content_text TEXT NOT NULL,
    token_count INT NOT NULL DEFAULT 0,
    embedding_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    sparse_terms_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    court_level INT NOT NULL DEFAULT 3,
    source_url VARCHAR(512),
    official_domain VARCHAR(128),
    is_repealed BOOLEAN NOT NULL DEFAULT FALSE,
    content_sha256 VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_matter ON legal_document_chunks(matter_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_source ON legal_document_chunks(source_table, source_record_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_act_sec ON legal_document_chunks(act_name, section_number);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_repealed ON legal_document_chunks(is_repealed);

-- 3. Multi-Turn Legal Assistant Conversation Memory (Per-Matter Isolated)
CREATE TABLE IF NOT EXISTS matter_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matter_id UUID NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
    message_text TEXT NOT NULL,
    temporal_regime VARCHAR(64),
    retrieval_confidence NUMERIC(5,4),
    citations_json JSONB DEFAULT '[]'::jsonb,
    evidence_matches_json JSONB DEFAULT '[]'::jsonb,
    retrieved_chunk_ids JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_matter_conversations_matter ON matter_conversations(matter_id, created_at ASC);

COMMIT;
