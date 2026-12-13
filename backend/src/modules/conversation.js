/**
 * LegalConnect Multi-Turn RAG Legal Assistant & Public Hybrid Search Controller
 * Enforces: Anti-IDOR (authorizeMatterAccess), Prompt Injection Guard, Audit Logging.
 */

const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');
const { queryHybridRagCorpus } = require('./ragIndex');
const { synthesizeGroundedRagAnswer } = require('../../../ai/src/ragAssistant');
const { sanitizePromptInput } = require('../../../ai/src/provider');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /matters/:id/assistant/ask
 * Multi-turn RAG Q&A scoped to the matter's own evidence + verified Indian legal corpus.
 */
async function askMatterAssistant(req, res) {
  try {
    const matterId = req.params.id;
    const { question, incidentDate = null } = req.body || {};

    if (!matterId || !UUID_REGEX.test(matterId)) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ code: 'MISSING_QUESTION', message: 'A non-empty legal question is required.' });
    }

    try {
      sanitizePromptInput(question);
    } catch (secErr) {
      return res.status(400).json({
        code: 'ADVERSARIAL_INPUT_DETECTED',
        message: 'The submitted question violates security policy against prompt injection.'
      });
    }

    const db = await getDatabase();
    const matterRes = await db.query(
      `SELECT id, title, matter_type, jurisdiction_state, created_at FROM matters WHERE id = $1;`,
      [matterId]
    );
    const matter = matterRes.rows[0] || null;

    // Fetch prior conversation turns for multi-turn context
    const histRes = await db.query(
      `SELECT role, message_text, temporal_regime, created_at
       FROM matter_conversations
       WHERE matter_id = $1
       ORDER BY created_at DESC LIMIT 6;`,
      [matterId]
    );
    const conversationHistory = histRes.rows.reverse();

    // Execute Hybrid RAG Retrieval (public Indian legal corpus + private matter evidence)
    const retrievalResult = await queryHybridRagCorpus({
      db,
      queryText: question,
      matterId,
      incidentDate,
      topK: 6,
      includeEvidence: true
    });

    const synthesis = await synthesizeGroundedRagAnswer({
      question,
      retrievalResult,
      matter,
      conversationHistory
    });

    // Persist USER turn and ASSISTANT turn
    await db.query(
      `INSERT INTO matter_conversations (matter_id, user_id, role, message_text, temporal_regime)
       VALUES ($1, $2, 'USER', $3, $4);`,
      [matterId, req.user.id, question.trim(), synthesis.temporalRegime]
    );

    const assistantRes = await db.query(
      `INSERT INTO matter_conversations (
         matter_id, user_id, role, message_text, temporal_regime,
         retrieval_confidence, citations_json, evidence_matches_json, retrieved_chunk_ids
       ) VALUES ($1, $2, 'ASSISTANT', $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)
       RETURNING id, created_at;`,
      [
        matterId,
        req.user.id,
        synthesis.answer,
        synthesis.temporalRegime,
        synthesis.retrievalConfidence,
        JSON.stringify(synthesis.citations),
        JSON.stringify(synthesis.evidenceMatches),
        JSON.stringify(synthesis.retrievedChunkIds)
      ]
    );

    await recordAuditEvent({
      matterId,
      actorUserId: req.user.id,
      actionType: 'RAG_ASSISTANT_QUERY',
      entityAffected: 'matter_conversations',
      entityId: assistantRes.rows[0].id,
      currentState: {
        temporalRegime: synthesis.temporalRegime,
        retrievalConfidence: synthesis.retrievalConfidence,
        citationsCount: synthesis.citations.length,
        evidenceMatchesCount: synthesis.evidenceMatches.length,
        latencyMs: retrievalResult.latencyMs
      },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      messageId: assistantRes.rows[0].id,
      createdAt: assistantRes.rows[0].created_at,
      matterId,
      question: question.trim(),
      latencyMs: retrievalResult.latencyMs,
      ...synthesis
    });
  } catch (err) {
    console.error('[RAG ASSISTANT ERROR]', err);
    return res.status(500).json({ code: 'RAG_ASSISTANT_FAILED', message: err.message });
  }
}

/**
 * GET /matters/:id/assistant/history
 * Returns persisted multi-turn conversation history for the matter.
 */
async function getMatterConversationHistory(req, res) {
  try {
    const matterId = req.params.id;
    if (!matterId || !UUID_REGEX.test(matterId)) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }

    const db = await getDatabase();
    const resRows = await db.query(
      `SELECT id, role, message_text AS "messageText", temporal_regime AS "temporalRegime",
              retrieval_confidence AS "retrievalConfidence", citations_json AS "citations",
              evidence_matches_json AS "evidenceMatches", created_at AS "createdAt"
       FROM matter_conversations
       WHERE matter_id = $1
       ORDER BY created_at ASC;`,
      [matterId]
    );

    return res.status(200).json({
      matterId,
      turns: resRows.rows
    });
  } catch (err) {
    return res.status(500).json({ code: 'HISTORY_FETCH_FAILED', message: err.message });
  }
}

/**
 * POST /rag/search
 * Hybrid search strictly over the public authoritative Indian legal corpus (matter_id IS NULL).
 */
async function searchAuthoritativeRag(req, res) {
  try {
    const { query, incidentDate = null, topK = 6 } = req.body || {};
    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ code: 'MISSING_QUERY', message: 'Search query is required.' });
    }

    try {
      sanitizePromptInput(query);
    } catch {
      return res.status(400).json({
        code: 'ADVERSARIAL_INPUT_DETECTED',
        message: 'Search query violates prompt-injection security policy.'
      });
    }

    const boundedTopK = Math.min(20, Math.max(1, parseInt(topK, 10) || 6));
    const db = await getDatabase();
    const retrieval = await queryHybridRagCorpus({
      db,
      queryText: query,
      matterId: null,
      incidentDate,
      topK: boundedTopK,
      includeEvidence: false
    });

    return res.status(200).json({
      query: query.trim(),
      ...retrieval
    });
  } catch (err) {
    return res.status(500).json({ code: 'RAG_SEARCH_FAILED', message: err.message });
  }
}

module.exports = {
  askMatterAssistant,
  getMatterConversationHistory,
  searchAuthoritativeRag
};
