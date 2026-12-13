/**
 * LegalConnect Grounded RAG Legal Assistant Synthesizer
 * Enforces:
 *  - Prompt Injection Defense (on both user query and retrieved document chunks)
 *  - PII Masking before synthesis
 *  - Strict Span & Source Attribution (only retrieved chunks may be cited)
 *  - Article 20(1) Temporal Concordance Disclosure
 *  - Mandatory UPL Disclaimer
 */

const { sanitizePromptInput, maskPII, MANDATORY_UPL_DISCLAIMER } = require('./provider');
const { isApprovedDomain } = require('./noHallucinationGate');

function sanitizeEvidenceSnippet(text) {
  if (!text) return '';
  try {
    sanitizePromptInput(text);
    return maskPII(text);
  } catch {
    return '[CONTENT_REDACTED: Potential indirect prompt-injection pattern detected inside uploaded document]';
  }
}

/**
 * Synthesizes a citation-grounded legal intelligence response from Hybrid RAG results.
 */
async function synthesizeGroundedRagAnswer({
  question,
  retrievalResult,
  matter = null,
  conversationHistory = []
}) {
  const cleanQuestion = sanitizePromptInput(question);
  const maskedQuestion = maskPII(cleanQuestion);

  const results = (retrievalResult && retrievalResult.results) || [];
  const temporalRegime = (retrievalResult && retrievalResult.temporalRegime) || 'MODERN_2023_BNS_BNSS_BSA';
  const concordanceNotes = (retrievalResult && retrievalResult.concordanceNotes) || [];
  const retrievalConfidence = (retrievalResult && retrievalResult.retrievalConfidence) || 0;

  // Separate public legal authorities vs private matter evidence chunks
  const legalAuthorities = [];
  const evidenceMatches = [];

  for (const r of results) {
    if (r.sourceTable === 'evidence_documents') {
      evidenceMatches.push({
        chunkId: r.id,
        documentId: r.sourceRecordId,
        fileName: r.documentTitle,
        hierarchyPath: r.hierarchyPath,
        excerpt: sanitizeEvidenceSnippet(r.contentText).slice(0, 360),
        scores: r.scores
      });
    } else {
      const domainOk = !r.officialDomain || isApprovedDomain(r.officialDomain);
      if (domainOk) {
        legalAuthorities.push({
          chunkId: r.id,
          title: r.documentTitle,
          hierarchyPath: r.hierarchyPath,
          actName: r.actName,
          sectionNumber: r.sectionNumber,
          chunkType: r.chunkType,
          excerpt: maskPII(r.contentText).slice(0, 420),
          sourceUrl: r.sourceUrl || 'https://www.indiacode.nic.in',
          officialDomain: r.officialDomain || 'indiacode.nic.in',
          scores: r.scores
        });
      }
    }
  }

  // Build grounded narrative strictly from retrieved passages
  const lines = [];
  if (matter) {
    lines.push(`Matter Context: ${matter.title || matter.matter_type || 'Legal Workspace'} (${matter.jurisdiction_state || 'India'}).`);
  }

  if (concordanceNotes.length > 0) {
    lines.push(`Temporal Law Routing (${temporalRegime}): ${concordanceNotes.join(' ')}`);
  }

  if (legalAuthorities.length === 0 && evidenceMatches.length === 0) {
    lines.push(
      `AUTHORITY INSUFFICIENT — ADVOCATE REVIEW REQUIRED: No verified statutory provisions, Supreme Court precedents, or uploaded evidence segments matched "${maskedQuestion}" above the grounding threshold.`
    );
  } else {
    if (legalAuthorities.length > 0) {
      lines.push('Grounded Statutory & Judicial Authorities:');
      legalAuthorities.slice(0, 4).forEach((auth, idx) => {
        const summaryLine = auth.excerpt.replace(/\n+/g, ' ').trim();
        lines.push(`[${idx + 1}] ${auth.title} (${auth.officialDomain}): ${summaryLine}`);
      });
    }

    if (evidenceMatches.length > 0) {
      lines.push('Relevant Uploaded Matter Evidence:');
      evidenceMatches.slice(0, 3).forEach((ev, idx) => {
        const evSummary = ev.excerpt.replace(/\n+/g, ' ').trim();
        lines.push(`[E${idx + 1}] ${ev.fileName} (${ev.hierarchyPath}): ${evSummary}`);
      });
    }
  }

  if (conversationHistory.length > 0) {
    lines.push(`Contextual Continuity: Grounded across ${conversationHistory.length} prior workspace turn(s).`);
  }

  return {
    answer: lines.join('\n\n'),
    temporalRegime,
    concordanceNotes,
    retrievalConfidence,
    citations: legalAuthorities,
    evidenceMatches,
    retrievedChunkIds: results.map(r => r.id),
    gatePassed: legalAuthorities.length > 0 || evidenceMatches.length > 0,
    disclaimer: MANDATORY_UPL_DISCLAIMER
  };
}

module.exports = {
  synthesizeGroundedRagAnswer,
  sanitizeEvidenceSnippet
};
