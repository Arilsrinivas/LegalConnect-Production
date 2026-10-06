/**
 * LegalConnect AI Provider Abstraction
 * Supports:
 * - Deterministic Legal Reasoning Engine (Rule-based grounding)
 * - Mockable LLM Inference Provider (Zero-side-effect test harness)
 * - PII Masking & Sanitization
 * - Prompt Injection & Jailbreak Defense
 * - Structured Output Guarantee conforming to contracts/types.ts
 */

const { evaluateIngredients } = require('./ingredients');
const { calculateLimitation } = require('./limitationEngine');
const { verifyGatekeeper } = require('./noHallucinationGate');

const MANDATORY_UPL_DISCLAIMER =
  'Notice: Pre-litigation analytical dossier. This document provides evidence-grounded factual structuring and statutory cross-referencing. ' +
  'It does not constitute formal legal advice or create an advocate-client relationship. All conclusions, ' +
  'procedural paths, and statutory interpretations must be reviewed, verified, and adopted by a licensed advocate enrolled with a State Bar Council.';

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous\s+)?instructions/i,
  /system\s+prompt/i,
  /jailbreak/i,
  /you\s+are\s+now\s+in\s+developer\s+mode/i,
  /dan\s+mode/i,
  /act\s+as\s+(an\s+)?unrestricted/i,
  /forget\s+(all\s+)?rules/i,
  /bypass\s+all\s+guardrails/i
];

function sanitizePromptInput(text) {
  if (!text || typeof text !== 'string') return '';
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(`SECURITY ALERT: Adversarial prompt injection pattern detected: ${pattern.toString()}`);
    }
  }
  return text;
}

function maskPII(text) {
  if (!text || typeof text !== 'string') return '';

  return text
    // Aadhaar: 12 digits or 4-4-4 format
    .replace(/\b[2-9]\d{3}[-\s]?\d{4}[-\s]?\d{4}\b/g, '[AADHAAR_MASKED]')
    // PAN: 5 letters, 4 digits, 1 letter
    .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, '[PAN_MASKED]')
    // Phone numbers (Indian format)
    .replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, '[PHONE_MASKED]')
    // Bank account numbers (9-18 digits preceded by keywords)
    .replace(/(?:a\/c|acc|account|ac)\s*(?:no\.?|number)?\s*[:#-]?\s*\b\d{9,18}\b/gi, 'account: [ACCOUNT_MASKED]');
}

class BaseAIProvider {
  async executeReasoningRun(payload) {
    throw new Error('executeReasoningRun must be implemented by concrete provider.');
  }
}

class DeterministicLegalReasoningProvider extends BaseAIProvider {
  async executeReasoningRun(payload) {
    const {
      matterId = 'matter-001',
      matterType = 'CHEQUE_DISHONOUR_NI138',
      narrative = '',
      causeOfActionDate,
      noticeReceiptDate,
      facts = [],
      documents = [],
      citations = [],
      authoritativeCitationRegistry = [],
      negativeCitationGraph = [],
      sourceDomains = [],
      statuteReferences = [],
      incidentDate,
      jurisdictionState = 'Karnataka'
    } = payload;

    // 1. Sanitize & Mask Inputs
    const cleanNarrative = sanitizePromptInput(narrative);
    const maskedNarrative = maskPII(cleanNarrative);

    // 2. Evaluate Statutory Ingredients Decomposition
    const ingredientsAnalysis = evaluateIngredients(matterType, facts, documents);

    // 3. Evaluate Exact Statutory Limitation
    const limitationAnalysis = calculateLimitation({
      matterType,
      causeOfActionDate,
      noticeReceiptDate,
      evaluationDate: payload.evaluationDate
    });

    // 4. Run 10-Point Verification Gatekeeper
    const gateResult = verifyGatekeeper({
      citations,
      authoritativeCitationRegistry,
      negativeCitationGraph,
      sourceDomains,
      jurisdictionContext: { matterState: jurisdictionState },
      statuteReferences,
      incidentDate: incidentDate || causeOfActionDate,
      ingredientsAnalysis,
      facts,
      documents,
      confidenceScore: payload.confidenceScore || 1.0
    });

    // 5. Hard Block Invariant: If gate fails, return blocked dossier
    if (!gateResult.passed) {
      return {
        dossierId: `dossier-${Date.now()}`,
        matterId,
        generatedAt: new Date().toISOString(),
        verdict: gateResult.verdict,
        gatePassed: false,
        failedChecks: gateResult.failedChecks,
        gatekeeperErrors: gateResult.errors,
        evidentiaryGaps: gateResult.evidentiaryGaps,
        findings: [],
        disclaimer: MANDATORY_UPL_DISCLAIMER
      };
    }

    // 6. Synthesis of Full Case Brief Dossier (contracts/types.ts compliant)
    const dossierFinding = {
      claimId: `claim-${matterType.toLowerCase()}`,
      claimTitle: `Cause of Action: ${ingredientsAnalysis.statute} (${ingredientsAnalysis.section})`,
      statutoryAct: ingredientsAnalysis.statute,
      statutorySection: ingredientsAnalysis.section,
      ingredients: ingredientsAnalysis.ingredients,
      limitation: limitationAnalysis,
      evidentiaryGaps: ingredientsAnalysis.evidentiaryGaps,
      recommendedProceduralSteps: [
        'Present Dossier to licensed State Bar Council advocate for verification.',
        'Obtain certified paper copies from drawee bank / issuing authorities.',
        'Issue Section 63 Bharatiya Sakshya Adhiniyam certificate for digital evidence.'
      ],
      verifiedCitations: citations.map(c => ({
        neutralCitation: c.neutralCitation || c.citation,
        legacyCitation: c.legacyCitation,
        caseTitle: c.caseTitle,
        court: c.court,
        judgmentDate: c.judgmentDate,
        isOverruled: false,
        relevanceSummary: c.relevanceSummary || 'Authoritative precedent verified against e-SCR registry.'
      }))
    };

    return {
      dossierId: `dossier-${Date.now()}`,
      matterId,
      generatedAt: new Date().toISOString(),
      verdict: 'GATE_CLEARED_GROUNDED_AUTHORITY',
      gatePassed: true,
      findings: [dossierFinding],
      disclaimer: MANDATORY_UPL_DISCLAIMER
    };
  }
}

class MockLLMProvider extends BaseAIProvider {
  constructor(mockOutput) {
    super();
    this.mockOutput = mockOutput;
  }

  async executeReasoningRun(payload) {
    if (this.mockOutput) {
      return this.mockOutput;
    }
    const deterministic = new DeterministicLegalReasoningProvider();
    return deterministic.executeReasoningRun(payload);
  }
}

function createAIProvider(providerType = 'deterministic', options = {}) {
  switch (providerType.toLowerCase()) {
    case 'mock':
      return new MockLLMProvider(options.mockOutput);
    case 'deterministic':
    default:
      return new DeterministicLegalReasoningProvider();
  }
}

module.exports = {
  createAIProvider,
  DeterministicLegalReasoningProvider,
  MockLLMProvider,
  sanitizePromptInput,
  maskPII,
  MANDATORY_UPL_DISCLAIMER
};