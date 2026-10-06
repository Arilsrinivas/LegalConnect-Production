/**
 * LegalConnect Multilingual Plain-Language Intake & DPDP Affirmative Consent
 * Kannada, Hindi, and English Grievance Processing
 */

const crypto = require('crypto');
const config = require('../config');
const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');
const {
  extractStructuredFacts,
  generateClarifyingQuestions,
  applyClarifications
} = require('../../../ai/src/intakeExtraction');

function parseGrievanceNarrative(narrativeText, language = 'en') {
  const lower = narrativeText.toLowerCase();

  let matterType = 'GENERAL_CIVIL';
  const extractedClaims = [];
  const extractedParties = [];
  const governingStatutes = [];
  let plainLanguageSummary = '';
  const recommendedCourts = [];

  // Kannada keyword matching
  const hasKannadaRent = /ಬಾಡಿಗೆ|ಮನೆ|ಖಾಲಿ|ಮುಂಗಡ|ಲೀಸ್/.test(narrativeText);
  const hasKannadaSalary = (/ಸಂಬಳ|ವೇತನ|ಕೆಲಸ|ಬಾಕಿ/.test(narrativeText)) || (/ಮಾಲೀಕರು/.test(narrativeText) && !hasKannadaRent);
  const hasKannadaCheque = /ಚೆಕ್|ಬೌನ್ಸ್|ಅಮಾನ್ಯ|ಖಾತೆ/.test(narrativeText);

  // Hindi keyword matching
  const hasHindiRent = /किराया|मकान|खाली|डिपॉजिट|मकान मालिक/.test(narrativeText);
  const hasHindiSalary = (/वेतन|सैलरी|नौकरी|नियोक्ता|बकाया/.test(narrativeText)) || (/मालिक/.test(narrativeText) && !hasHindiRent);
  const hasHindiCheque = /चेक|बाउंस|अनादर|खाता/.test(narrativeText);

  // English keyword matching
  const hasRent = lower.includes('rent') || lower.includes('landlord') || lower.includes('tenant') || lower.includes('eviction') || lower.includes('deposit');
  const hasSalary = (lower.includes('salary') || lower.includes('unpaid') || lower.includes('wages') || lower.includes('relieving letter') || lower.includes('employment')) && !hasRent;
  const hasCheque = lower.includes('cheque') || lower.includes('dishonour') || lower.includes('bounce') || lower.includes('138');
  const hasConsumer = lower.includes('defective') || lower.includes('refund') || lower.includes('consumer') || lower.includes('warranty');

  if (hasKannadaCheque || hasHindiCheque || hasCheque) {
    matterType = 'CHEQUE_DISHONOUR_NI138';
    extractedClaims.push('Dishonour of Cheque for Insufficiency of Funds');
    governingStatutes.push('Negotiable Instruments Act, 1881 (Section 138)');
    recommendedCourts.push('Court of Judicial Magistrate First Class / Metropolitan Magistrate, Bengaluru');
    plainLanguageSummary = 'Cheque dishonoured by drawer bank for insufficiency of funds or exceeding arrangements.';
  } else if (hasKannadaRent || hasHindiRent || hasRent) {
    matterType = 'TENANCY_DISPUTE';
    extractedClaims.push('Recovery of Tenancy Security Deposit / Eviction Defense');
    governingStatutes.push('Karnataka Rent Act, 1999', 'Transfer of Property Act, 1882');
    recommendedCourts.push('Court of Small Causes, Bengaluru');
    plainLanguageSummary = 'Dispute between landlord and tenant regarding rental premises, deposit refund, or tenancy covenants.';
  } else if (hasKannadaSalary || hasHindiSalary || hasSalary) {
    matterType = 'EMPLOYMENT_DISPUTE';
    extractedClaims.push('Unpaid Salary Arrears & Withholding of Relieving Documentation');
    governingStatutes.push('Payment of Wages Act, 1936', 'Industrial Disputes Act, 1947');
    recommendedCourts.push('Labour Court, Bengaluru', 'City Civil Court, Bengaluru');
    plainLanguageSummary = 'Dispute concerning non-payment of earned wages/salary and retention of service credentials by employer.';
  } else if (hasConsumer) {
    matterType = 'CONSUMER_COMPLAINT';
    extractedClaims.push('Deficiency in Service & Unfair Trade Practice');
    governingStatutes.push('Consumer Protection Act, 2019 (Section 35)');
    recommendedCourts.push('District Consumer Disputes Redressal Commission, Bengaluru Urban');
    plainLanguageSummary = 'Consumer grievance alleging deficiency of goods or services provided by merchant.';
  } else {
    extractedClaims.push('General Civil Remedy / Money Recovery');
    governingStatutes.push('Code of Civil Procedure, 1908');
    recommendedCourts.push('City Civil Court, Bengaluru');
    plainLanguageSummary = 'Civil grievance requiring factual appraisal and legal verification.';
  }

  extractedParties.push({ role: 'Complainant / Litigant', name: 'Primary Seeker' });
  extractedParties.push({ role: 'Respondent / Opposite Party', name: 'Named Entity' });

  return {
    matterType,
    extractedClaims,
    extractedParties,
    governingStatutes,
    plainLanguageSummary,
    recommendedCourts
  };
}

async function handleIntakeProcess(req, res) {
  try {
    const { narrativeText, language = 'en', jurisdictionState = 'Karnataka', jurisdictionDistrict = 'Bengaluru Urban', isConsentGranted } = req.body;

    if (!narrativeText || typeof narrativeText !== 'string' || narrativeText.trim().length < 5) {
      return res.status(400).json({ code: 'INVALID_NARRATIVE', message: 'Grievance narrative must be at least 5 characters long' });
    }

    // DPDP Act Section 6 affirmative consent enforcement
    if (isConsentGranted !== true) {
      return res.status(400).json({
        code: 'DPDP_CONSENT_REQUIRED',
        message: 'Affirmative data principal consent is mandatory under Section 6 of the Digital Personal Data Protection Act, 2023 before grievance ingestion.'
      });
    }

    const parsed = parseGrievanceNarrative(narrativeText, language);
    const structuredFacts = extractStructuredFacts(narrativeText, language, {
      userName: req.user ? req.user.full_name : 'Primary Seeker',
      jurisdictionState,
      jurisdictionDistrict
    });
    const clarifyingQuestions = generateClarifyingQuestions(structuredFacts, language);

    const db = await getDatabase();

    const insertRes = await db.query(
      `INSERT INTO intake_records
       (user_id, narrative_text, language, jurisdiction_state, jurisdiction_district, matter_type,
        extracted_claims, extracted_parties, governing_statutes, plain_language_summary, recommended_courts,
        structured_facts, clarifying_questions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, created_at;`,
      [
        req.user ? req.user.id : null,
        narrativeText,
        language,
        jurisdictionState,
        jurisdictionDistrict,
        parsed.matterType,
        JSON.stringify(parsed.extractedClaims),
        JSON.stringify(parsed.extractedParties),
        JSON.stringify(parsed.governingStatutes),
        parsed.plainLanguageSummary,
        JSON.stringify(parsed.recommendedCourts),
        JSON.stringify(structuredFacts),
        JSON.stringify(clarifyingQuestions)
      ]
    );

    const intakeRecord = insertRes.rows[0];

    // Log DPDP Affirmative Consent Record
    const noticeVersion = `DPDP_NOTICE_V1_${language.toUpperCase()}`;
    const noticeSha = crypto.createHash('sha256').update(noticeVersion + narrativeText).digest('hex');

    if (req.user) {
      await db.query(
        `INSERT INTO consent_records (user_id, notice_version, notice_sha256, client_ip, user_agent, is_granted)
         VALUES ($1, $2, $3, $4, $5, TRUE);`,
        [req.user.id, noticeVersion, noticeSha, req.ip || '127.0.0.1', req.headers['user-agent'] || 'LegalConnect-Client']
      );

      await recordAuditEvent({
        matterId: null,
        actorUserId: req.user.id,
        actionType: 'INTAKE_SUBMITTED',
        entityAffected: 'intake_records',
        entityId: intakeRecord.id,
        currentState: { intakeId: intakeRecord.id, matterType: parsed.matterType },
        clientIp: req.ip || '127.0.0.1'
      });
    }

    return res.status(200).json({
      intakeId: intakeRecord.id,
      matterType: parsed.matterType,
      issueCategory: structuredFacts.issueCategory,
      extractedClaims: parsed.extractedClaims,
      extractedParties: parsed.extractedParties,
      governingStatutes: parsed.governingStatutes,
      plainLanguageSummary: parsed.plainLanguageSummary,
      recommendedCourts: parsed.recommendedCourts,
      structuredFacts,
      clarifyingQuestions,
      confidence: structuredFacts.confidence
    });
  } catch (err) {
    return res.status(500).json({ code: 'INTAKE_PROCESSING_FAILED', message: err.message });
  }
}

async function getClarifications(req, res) {
  try {
    const { id } = req.params; // matterId
    const db = await getDatabase();

    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const row = intakeRes.rows[0];
    const clarifyingQuestions = row.clarifying_questions || [];
    const clarificationAnswers = row.clarification_answers || [];
    const structuredFacts = row.structured_facts || {};

    return res.status(200).json({
      matterId: id,
      intakeId: row.id,
      clarifyingQuestions,
      clarificationAnswers,
      structuredFacts,
      isComplete: clarifyingQuestions.length === 0 || (structuredFacts.missingInformation && structuredFacts.missingInformation.length === 0)
    });
  } catch (err) {
    return res.status(500).json({ code: 'GET_CLARIFICATIONS_FAILED', message: err.message });
  }
}

async function submitClarifications(req, res) {
  try {
    const { id } = req.params; // matterId
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ code: 'INVALID_CLARIFICATIONS', message: 'answers array is required' });
    }

    const db = await getDatabase();
    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const intake = intakeRes.rows[0];
    const currentFacts = intake.structured_facts || {};
    const existingAnswers = intake.clarification_answers || [];

    const updatedFacts = applyClarifications(currentFacts, answers);
    const combinedAnswers = [...existingAnswers, ...answers];

    const answeredIds = new Set(combinedAnswers.map(a => a.questionId));
    const currentQuestions = intake.clarifying_questions || [];
    const remainingQuestions = currentQuestions.filter(q => !answeredIds.has(q.id));

    await db.query(
      `UPDATE intake_records
       SET structured_facts = $1,
           clarification_answers = $2,
           clarifying_questions = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4;`,
      [
        JSON.stringify(updatedFacts),
        JSON.stringify(combinedAnswers),
        JSON.stringify(remainingQuestions),
        intake.id
      ]
    );

    await recordAuditEvent({
      matterId: id,
      actorUserId: req.user.id,
      actionType: 'INTAKE_CLARIFICATION_ANSWERED',
      entityAffected: 'intake_records',
      entityId: intake.id,
      currentState: { answersCount: answers.length, remainingQuestions: remainingQuestions.length },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      matterId: id,
      intakeId: intake.id,
      structuredFacts: updatedFacts,
      clarificationAnswers: combinedAnswers,
      clarifyingQuestions: remainingQuestions,
      isComplete: remainingQuestions.length === 0
    });
  } catch (err) {
    return res.status(500).json({ code: 'SUBMIT_CLARIFICATIONS_FAILED', message: err.message });
  }
}

async function getMatterIntake(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const row = intakeRes.rows[0];
    return res.status(200).json({
      intakeId: row.id,
      matterId: id,
      narrativeText: row.narrative_text,
      language: row.language,
      jurisdictionState: row.jurisdiction_state,
      jurisdictionDistrict: row.jurisdiction_district,
      matterType: row.matter_type,
      extractedClaims: row.extracted_claims,
      extractedParties: row.extracted_parties,
      governingStatutes: row.governing_statutes,
      plainLanguageSummary: row.plain_language_summary,
      recommendedCourts: row.recommended_courts,
      structuredFacts: row.structured_facts || {},
      clarifyingQuestions: row.clarifying_questions || [],
      clarificationAnswers: row.clarification_answers || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (err) {
    return res.status(500).json({ code: 'GET_INTAKE_FAILED', message: err.message });
  }
}

async function handleRecordConsent(req, res) {
  try {
    const { noticeVersion, noticeSha256, isGranted, matterId } = req.body;
    if (!noticeVersion || !noticeSha256 || typeof isGranted !== 'boolean') {
      return res.status(400).json({ code: 'INVALID_CONSENT_PAYLOAD', message: 'noticeVersion, noticeSha256 and isGranted are required' });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO consent_records (user_id, matter_id, notice_version, notice_sha256, client_ip, user_agent, is_granted)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, granted_at;`,
      [req.user.id, matterId || null, noticeVersion, noticeSha256, req.ip || '127.0.0.1', req.headers['user-agent'] || 'Client', isGranted]
    );

    return res.status(201).json({
      consentId: result.rows[0].id,
      recordedAt: result.rows[0].granted_at,
      status: isGranted ? 'ACTIVE' : 'REVOKED'
    });
  } catch (err) {
    return res.status(500).json({ code: 'CONSENT_RECORD_FAILED', message: err.message });
  }
}

async function handleDataPrincipalSummary(req, res) {
  try {
    const userId = req.query.userId || req.user.id;
    const db = await getDatabase();

    const mattersCountRes = await db.query('SELECT COUNT(*) as count FROM matters WHERE primary_seeker_id = $1', [userId]);
    const docsCountRes = await db.query('SELECT COUNT(*) as count FROM evidence_documents WHERE uploaded_by_user_id = $1', [userId]);
    const userRes = await db.query('SELECT email FROM users WHERE id = $1', [userId]);

    return res.status(200).json({
      userId,
      registeredEmail: userRes.rows.length > 0 ? userRes.rows[0].email : '',
      activeMattersCount: parseInt(mattersCountRes.rows[0].count, 10),
      storedDocumentsCount: parseInt(docsCountRes.rows[0].count, 10),
      dpoContact: config.DPO_CONTACT.email,
      erasureEligible: true
    });
  } catch (err) {
    return res.status(500).json({ code: 'DPDP_SUMMARY_FAILED', message: err.message });
  }
}

module.exports = {
  parseGrievanceNarrative,
  handleIntakeProcess,
  handleRecordConsent,
  handleDataPrincipalSummary,
  getClarifications,
  submitClarifications,
  getMatterIntake
};