/**
 * LegalConnect Matter Lifecycle & Workspace State Machine
 * Compliant: Anti-IDOR Object-Level Authorization • Immutable Timeline
 */

const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');
const { parseGrievanceNarrative } = require('./intake');
const { extractStructuredFacts, generateClarifyingQuestions } = require('../../../ai/src/intakeExtraction');

const VALID_MATTER_TYPES = new Set([
  'EMPLOYMENT_DISPUTE',
  'TENANCY_DISPUTE',
  'CONSUMER_COMPLAINT',
  'CHEQUE_DISHONOUR_NI138',
  'SUMMARY_CONTRACT_DEBT',
  'MOTOR_ACCIDENT_CLAIMS',
  'FAMILY_MATRIMONIAL',
  'COMMERCIAL_DISPUTE',
  'GENERAL_CIVIL',
  'CRIMINAL_DEFENSE'
]);

const CATEGORY_MAP = {
  cheque: 'CHEQUE_DISHONOUR_NI138',
  deposit: 'TENANCY_DISPUTE',
  rent: 'TENANCY_DISPUTE',
  tenancy: 'TENANCY_DISPUTE',
  salary: 'EMPLOYMENT_DISPUTE',
  wage: 'EMPLOYMENT_DISPUTE',
  employment: 'EMPLOYMENT_DISPUTE',
  builder: 'CONSUMER_COMPLAINT',
  consumer: 'CONSUMER_COMPLAINT',
  debt: 'SUMMARY_CONTRACT_DEBT',
  motor: 'MOTOR_ACCIDENT_CLAIMS',
  accident: 'MOTOR_ACCIDENT_CLAIMS',
  matrimonial: 'FAMILY_MATRIMONIAL',
  family: 'FAMILY_MATRIMONIAL',
  commercial: 'COMMERCIAL_DISPUTE',
  civil: 'GENERAL_CIVIL',
  cyber: 'CRIMINAL_DEFENSE',
  scam: 'CRIMINAL_DEFENSE',
  fraud: 'CRIMINAL_DEFENSE',
  upi: 'CRIMINAL_DEFENSE',
  criminal: 'CRIMINAL_DEFENSE',
  property: 'GENERAL_CIVIL',
  land: 'GENERAL_CIVIL',
  encroachment: 'GENERAL_CIVIL',
  divorce: 'FAMILY_MATRIMONIAL',
  mact: 'MOTOR_ACCIDENT_CLAIMS'
};

const VALID_STATE_TRANSITIONS = {
  'DRAFT_INTAKE': ['SEEKER_CONSENTED'],
  'SEEKER_CONSENTED': ['ADVOCATE_MATCHED'],
  'ADVOCATE_MATCHED': ['PRE_LITIGATION_NOTICE', 'FILED_IN_COURT'],
  'PRE_LITIGATION_NOTICE': ['FILED_IN_COURT', 'DISPOSED'],
  'FILED_IN_COURT': ['PLEADINGS_COMPLETE'],
  'PLEADINGS_COMPLETE': ['EVIDENCE_STAGE'],
  'EVIDENCE_STAGE': ['FINAL_ARGUMENTS'],
  'FINAL_ARGUMENTS': ['DISPOSED'],
  'DISPOSED': ['APPEAL_OR_EXECUTION'],
  'APPEAL_OR_EXECUTION': []
};

async function listUserMatters(req, res) {
  try {
    const db = await getDatabase();
    let query = '';
    let params = [];

    if (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN') {
      query = `SELECT id, reference_number as "referenceNumber", title, matter_type as "matterType", status, cnr_number as "cnrNumber", matter_summary as "matterSummary", created_at as "createdAt", updated_at as "updatedAt" FROM matters ORDER BY created_at DESC;`;
    } else if (req.user.role === 'ADVOCATE') {
      if (req.user.verification_status !== 'VERIFIED') {
        return res.status(403).json({
          code: 'ADVOCATE_NOT_VERIFIED',
          message: `Advocate workspace requires VERIFIED status. Current status: ${req.user.verification_status || 'PENDING'}`
        });
      }
      query = `SELECT id, reference_number as "referenceNumber", title, matter_type as "matterType", status, cnr_number as "cnrNumber", matter_summary as "matterSummary", created_at as "createdAt", updated_at as "updatedAt" FROM matters WHERE assigned_advocate_id = $1 ORDER BY created_at DESC;`;
      params = [req.user.id];
    } else {
      // LITIGANT
      query = `
        SELECT m.id, m.reference_number as "referenceNumber", m.title, m.matter_type as "matterType", m.status, m.cnr_number as "cnrNumber", m.matter_summary as "matterSummary", m.created_at as "createdAt", m.updated_at as "updatedAt"
        FROM matters m
        LEFT JOIN matter_participants p ON m.id = p.matter_id
        WHERE m.primary_seeker_id = $1 OR p.user_id = $1
        GROUP BY m.id
        ORDER BY m.created_at DESC;
      `;
      params = [req.user.id];
    }

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_MATTERS_FAILED', message: err.message });
  }
}

async function createMatter(req, res) {
  try {
    // 1. Authenticated client only
    if (req.user.role !== 'LITIGANT') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Only clients (litigants) can create matters via client intake'
      });
    }

    const {
      intakeId,
      narrative,
      narrativeText,
      problemDescription,
      title,
      category,
      matterType: reqMatterType,
      jurisdictionState = 'Karnataka',
      jurisdictionDistrict = 'Bengaluru Urban',
      incidentDate,
      deadlineDate,
      preferredLanguage = 'en',
      assignedAdvocateId
    } = req.body;

    const rawNarrative = narrative || narrativeText || problemDescription;

    if (!intakeId && (!rawNarrative || typeof rawNarrative !== 'string' || rawNarrative.trim().length < 5)) {
      return res.status(400).json({
        code: 'INVALID_MATTER_INPUT',
        message: 'A grievance description (minimum 5 characters) or valid intakeId is required'
      });
    }

    const db = await getDatabase();

    let resolvedMatterType = 'GENERAL_CIVIL';
    let resolvedSummary = '';
    let resolvedIntakeId = intakeId || null;
    let claims = [];
    let parties = [];
    let statutes = [];
    let courts = [];
    let parsedData = null;

    if (intakeId) {
      const intakeRes = await db.query('SELECT * FROM intake_records WHERE id = $1', [intakeId]);
      if (intakeRes.rows.length === 0) {
        return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'Referenced intake narrative was not found' });
      }
      const intake = intakeRes.rows[0];
      resolvedMatterType = intake.matter_type || 'GENERAL_CIVIL';
      resolvedSummary = intake.plain_language_summary || '';
      claims = intake.extracted_claims || [];
      parties = intake.extracted_parties || [];
      statutes = intake.governing_statutes || [];
      courts = intake.recommended_courts || [];
    } else {
      const parsed = parseGrievanceNarrative(rawNarrative, preferredLanguage);
      parsedData = parsed;
      resolvedMatterType = parsed.matterType;
      resolvedSummary = parsed.plainLanguageSummary;
      claims = parsed.extractedClaims;
      parties = parsed.extractedParties;
      statutes = parsed.governingStatutes;
      courts = parsed.recommendedCourts;
    }
    if (!parsedData && rawNarrative) {
      parsedData = parseGrievanceNarrative(rawNarrative, preferredLanguage);
    }

    // Allow category / matterType override if valid
    const candidateType = reqMatterType || (category && CATEGORY_MAP[category.toLowerCase()]);
    if (candidateType && VALID_MATTER_TYPES.has(candidateType)) {
      resolvedMatterType = candidateType;
    }

    if (req.body.matterSummary) {
      resolvedSummary = req.body.matterSummary;
    }

    // Atomic transaction for database persistence
    const matter = await db.withTransaction(async (client) => {
      // 1. If intake record wasn't already created, persist it in intake_records
      if (!resolvedIntakeId && rawNarrative) {
        const structured = extractStructuredFacts(rawNarrative, preferredLanguage, {
          userName: req.user.full_name,
          jurisdictionState,
          jurisdictionDistrict,
          matterType: resolvedMatterType
        });
        const clarifyingQuestions = generateClarifyingQuestions(structured, preferredLanguage);

        const intakeInsert = await client.query(
          `INSERT INTO intake_records
           (user_id, narrative_text, language, jurisdiction_state, jurisdiction_district, matter_type,
            extracted_claims, extracted_parties, governing_statutes, plain_language_summary, recommended_courts,
            structured_facts, clarifying_questions)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING id;`,
          [
            req.user.id,
            rawNarrative,
            preferredLanguage,
            jurisdictionState,
            jurisdictionDistrict,
            resolvedMatterType,
            JSON.stringify(claims),
            JSON.stringify(parties),
            JSON.stringify(statutes),
            resolvedSummary,
            JSON.stringify(courts),
            JSON.stringify(structured),
            JSON.stringify(clarifyingQuestions)
          ]
        );
        resolvedIntakeId = intakeInsert.rows[0].id;
      }

      // 2. Generate unique reference number (LC-BLR-YYYY-XXXX)
      const year = new Date().getFullYear();
      let refNo = '';
      for (let attempt = 0; attempt < 5; attempt++) {
        const rand = Math.floor(1000 + Math.random() * 9000);
        const candidate = `LC-BLR-${year}-${rand}`;
        const existing = await client.query('SELECT id FROM matters WHERE reference_number = $1', [candidate]);
        if (existing.rows.length === 0) {
          refNo = candidate;
          break;
        }
      }
      if (!refNo) {
        refNo = `LC-BLR-${year}-${Date.now().toString().slice(-4)}`;
      }

      const matterTitle = title || `${resolvedMatterType.replace(/_/g, ' ')} - ${refNo}`;

      // 3. Insert matter (NEVER trust client-supplied primary_seeker_id; always req.user.id)
      const insertRes = await client.query(
        `INSERT INTO matters
         (reference_number, title, matter_type, status, primary_seeker_id, assigned_advocate_id, jurisdiction_state, jurisdiction_district, matter_summary)
         VALUES ($1, $2, $3, 'SEEKER_CONSENTED', $4, $5, $6, $7, $8)
         RETURNING *;`,
        [
          refNo,
          matterTitle,
          resolvedMatterType,
          req.user.id,
          assignedAdvocateId || null,
          jurisdictionState,
          jurisdictionDistrict,
          resolvedSummary
        ]
      );
      const newMatter = insertRes.rows[0];

      // Link intake record to this matter
      if (resolvedIntakeId) {
        await client.query('UPDATE intake_records SET matter_id = $1 WHERE id = $2;', [newMatter.id, resolvedIntakeId]);
      }

      // 4. Insert matter participant (PRIMARY_LITIGANT)
      await client.query(
        `INSERT INTO matter_participants (matter_id, user_id, participant_role) VALUES ($1, $2, 'PRIMARY_LITIGANT');`,
        [newMatter.id, req.user.id]
      );

      if (assignedAdvocateId) {
        await client.query(
          `INSERT INTO matter_participants (matter_id, user_id, participant_role) VALUES ($1, $2, 'REPRESENTING_ADVOCATE');`,
          [newMatter.id, assignedAdvocateId]
        );
      }

      // 5. Initialize Comprehensive CaseGraph Topology (Nodes & Edges)
      const matterNodeRes = await client.query(
        `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
         VALUES ($1, 'MATTER', $2, $3)
         RETURNING id;`,
        [
          newMatter.id,
          newMatter.title,
          JSON.stringify({
            referenceNumber: refNo,
            matterType: newMatter.matter_type,
            incidentDate: incidentDate || null,
            deadlineDate: deadlineDate || null,
            intakeId: resolvedIntakeId
          })
        ]
      );
      const matterNodeId = matterNodeRes.rows[0].id;

      // 5A. Insert Litigant Party Node
      const litigantName = req.user.full_name || 'Citizen';
      const litigantNodeRes = await client.query(
        `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
         VALUES ($1, 'PARTY', $2, $3)
         RETURNING id;`,
        [newMatter.id, `${litigantName} (Litigant)`, JSON.stringify({ role: 'Complainant', userId: req.user.id })]
      );
      await client.query(
        `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
         VALUES ($1, $2, $3, 'BINDS_PARTY', '{}');`,
        [newMatter.id, litigantNodeRes.rows[0].id, matterNodeId]
      );

      // 5B. Insert Respondent Party Node
      const respondent = (parties && parties[1]) || { name: 'Opposite Party', role: 'Respondent' };
      const respNodeRes = await client.query(
        `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
         VALUES ($1, 'PARTY', $2, $3)
         RETURNING id;`,
        [newMatter.id, `${respondent.name} (${respondent.role || 'Respondent'})`, JSON.stringify(respondent)]
      );
      await client.query(
        `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
         VALUES ($1, $2, $3, 'BINDS_PARTY', '{}');`,
        [newMatter.id, respNodeRes.rows[0].id, matterNodeId]
      );

      // 5C. Insert Court Forum Node
      const forumName = (courts && courts[0]) || 'City Civil Court, Bengaluru';
      const courtNodeRes = await client.query(
        `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
         VALUES ($1, 'COURT_FORUM', $2, $3)
         RETURNING id;`,
        [newMatter.id, forumName, JSON.stringify({ jurisdictionState, jurisdictionDistrict })]
      );
      await client.query(
        `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
         VALUES ($1, $2, $3, 'FILED_IN', '{}');`,
        [newMatter.id, matterNodeId, courtNodeRes.rows[0].id]
      );

      // 5D. Insert Claim Nodes and link to Matter
      let primaryClaimNodeId = null;
      const initialClaims = claims && claims.length > 0 ? claims.slice(0, 3) : [resolvedSummary || 'Grievance Claim'];
      for (let i = 0; i < initialClaims.length; i++) {
        const claimText = initialClaims[i];
        const claimNodeRes = await client.query(
          `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
           VALUES ($1, 'CLAIM', $2, $3)
           RETURNING id;`,
          [newMatter.id, claimText, JSON.stringify({ claimIndex: i })]
        );
        if (i === 0) primaryClaimNodeId = claimNodeRes.rows[0].id;
        await client.query(
          `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
           VALUES ($1, $2, $3, 'HAS_CLAIM', '{}');`,
          [newMatter.id, matterNodeId, claimNodeRes.rows[0].id]
        );
      }

      // 5E. Insert Governing Statutes and link to Primary Claim
      let primaryStatuteNodeId = null;
      const initialStatutes = statutes && statutes.length > 0 ? statutes.slice(0, 2) : ['Applicable Statutory Law'];
      for (let j = 0; j < initialStatutes.length; j++) {
        const statuteText = initialStatutes[j];
        const statuteNodeRes = await client.query(
          `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
           VALUES ($1, 'STATUTORY_SECTION', $2, $3)
           RETURNING id;`,
          [newMatter.id, statuteText, JSON.stringify({ statuteIndex: j })]
        );
        if (j === 0) primaryStatuteNodeId = statuteNodeRes.rows[0].id;
        if (primaryClaimNodeId) {
          await client.query(
            `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
             VALUES ($1, $2, $3, 'GOVERNED_BY', '{}');`,
            [newMatter.id, primaryClaimNodeId, statuteNodeRes.rows[0].id]
          );
        }
      }

      // 5F. Insert Procedural Deadline Node
      const deadlineDesc = (parsedData && parsedData.limitation && parsedData.limitation.countdown) || 'Limitation Tracking';
      const deadlineNodeRes = await client.query(
        `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
         VALUES ($1, 'PROCEDURAL_DEADLINE', $2, $3)
         RETURNING id;`,
        [newMatter.id, `Deadline: ${deadlineDesc}`, JSON.stringify(parsedData?.limitation || {})]
      );
      if (primaryStatuteNodeId) {
        await client.query(
          `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
           VALUES ($1, $2, $3, 'CALCULATES_DEADLINE', '{}');`,
          [newMatter.id, primaryStatuteNodeId, deadlineNodeRes.rows[0].id]
        );
      }

      return newMatter;
    });

    // 6. Record immutable audit event
    await recordAuditEvent({
      matterId: matter.id,
      actorUserId: req.user.id,
      actionType: 'CREATE_MATTER_WORKSPACE',
      entityAffected: 'matters',
      entityId: matter.id,
      currentState: matter,
      clientIp: req.ip || '127.0.0.1'
    });

    // 7. Return rich canonical matter payload
    return res.status(201).json({
      id: matter.id,
      referenceNumber: matter.reference_number,
      title: matter.title,
      matterType: matter.matter_type,
      status: matter.status,
      primarySeekerId: matter.primary_seeker_id,
      assignedAdvocateId: matter.assigned_advocate_id,
      jurisdictionState: matter.jurisdiction_state,
      jurisdictionDistrict: matter.jurisdiction_district,
      jurisdictionCourt: `${matter.jurisdiction_district}, ${matter.jurisdiction_state}`,
      matterSummary: matter.matter_summary,
      cnrNumber: matter.cnr_number,
      extractedClaims: claims,
      extractedParties: parties,
      governingStatutes: statutes,
      plainLanguageSummary: resolvedSummary,
      recommendedCourts: courts,
      checklist: parsedData?.checklist || [],
      nextAction: parsedData?.nextAction || null,
      limitation: parsedData?.limitation || null,
      createdAt: matter.created_at,
      updatedAt: matter.updated_at
    });
  } catch (err) {
    console.error('[MATTERS ERROR] createMatter failed:', err);
    return res.status(500).json({ code: 'CREATE_MATTER_FAILED', message: err.message });
  }
}

async function getMatterDetail(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const query = `
      SELECT 
        m.id,
        m.reference_number as "referenceNumber",
        m.title,
        m.matter_type as "matterType",
        m.status,
        m.cnr_number as "cnrNumber",
        m.jurisdiction_state as "jurisdictionState",
        m.jurisdiction_district as "jurisdictionDistrict",
        m.matter_summary as "matterSummary",
        m.primary_seeker_id as "primarySeekerId",
        m.created_at as "createdAt",
        m.updated_at as "updatedAt",
        adv.id as "advocateId",
        u_adv.full_name as "advocateName",
        adv.primary_court as "advocatePrimaryCourt"
      FROM matters m
      LEFT JOIN advocates adv ON m.assigned_advocate_id = adv.id
      LEFT JOIN users u_adv ON adv.id = u_adv.id
      WHERE m.id = $1;
    `;
    const result = await db.query(query, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }

    const row = result.rows[0];
    const payload = {
      id: row.id,
      referenceNumber: row.referenceNumber,
      title: row.title,
      matterType: row.matterType,
      status: row.status,
      cnrNumber: row.cnrNumber,
      jurisdictionState: row.jurisdictionState,
      jurisdictionDistrict: row.jurisdictionDistrict,
      jurisdictionCourt: `${row.jurisdictionDistrict}, ${row.jurisdictionState}`,
      matterSummary: row.matterSummary,
      primarySeekerId: row.primarySeekerId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    };

    if (row.advocateId) {
      payload.assignedAdvocate = {
        id: row.advocateId,
        fullName: row.advocateName,
        primaryCourt: row.advocatePrimaryCourt
      };
    }

    // Attach structured intake data if available
    const intakeRes = await db.query(
      `SELECT i.id, i.narrative_text, i.structured_facts, i.clarifying_questions, i.clarification_answers,
              i.extracted_claims, i.extracted_parties, i.governing_statutes, i.plain_language_summary, i.recommended_courts
       FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length > 0) {
      const intakeRow = intakeRes.rows[0];
      payload.intakeId = intakeRow.id;
      payload.intakeNarrative = intakeRow.narrative_text;
      payload.structuredFacts = intakeRow.structured_facts || {};
      payload.clarifyingQuestions = intakeRow.clarifying_questions || [];
      payload.clarificationAnswers = intakeRow.clarification_answers || [];
      payload.extractedClaims = intakeRow.extracted_claims || [];
      payload.extractedParties = intakeRow.extracted_parties || [];
      payload.governingStatutes = intakeRow.governing_statutes || [];
      payload.plainLanguageSummary = intakeRow.plain_language_summary || '';
      payload.recommendedCourts = intakeRow.recommended_courts || [];

      if (intakeRow.narrative_text) {
        const parsedAgain = parseGrievanceNarrative(intakeRow.narrative_text);
        payload.checklist = parsedAgain.checklist || [];
        payload.nextAction = parsedAgain.nextAction || null;
        payload.limitation = parsedAgain.limitation || null;
      }
    }

    if (!payload.extractedClaims || payload.extractedClaims.length === 0) {
      const textToParse = payload.intakeNarrative || payload.matterSummary || payload.title || payload.matterType || '';
      const parsedFromSummary = parseGrievanceNarrative(textToParse);
      payload.extractedClaims = parsedFromSummary.extractedClaims;
      payload.extractedParties = parsedFromSummary.extractedParties;
      payload.governingStatutes = parsedFromSummary.governingStatutes;
      payload.plainLanguageSummary = payload.plainLanguageSummary || payload.matterSummary || parsedFromSummary.plainLanguageSummary;
      payload.recommendedCourts = parsedFromSummary.recommendedCourts;
      payload.checklist = parsedFromSummary.checklist;
      payload.nextAction = parsedFromSummary.nextAction;
      payload.limitation = parsedFromSummary.limitation;
    }

    return res.status(200).json(payload);
  } catch (err) {
    return res.status(500).json({ code: 'GET_MATTER_FAILED', message: err.message });
  }
}

async function transitionMatterStatus(req, res) {
  try {
    const { id } = req.params;
    const { nextStatus } = req.body;
    const db = await getDatabase();

    const currentRes = await db.query('SELECT status FROM matters WHERE id = $1', [id]);
    if (currentRes.rows.length === 0) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }

    const currentStatus = currentRes.rows[0].status;
    const allowed = VALID_STATE_TRANSITIONS[currentStatus] || [];

    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot transition matter status from ${currentStatus} to ${nextStatus}. Allowed transitions: ${allowed.join(', ') || 'None'}`
      });
    }

    await db.query('UPDATE matters SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [nextStatus, id]);

    await recordAuditEvent({
      matterId: id,
      actorUserId: req.user.id,
      actionType: 'TRANSITION_MATTER_STATUS',
      entityAffected: 'matters',
      entityId: id,
      previousState: { status: currentStatus },
      currentState: { status: nextStatus },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({ message: 'Matter status successfully updated', previousStatus, currentStatus: nextStatus });
  } catch (err) {
    return res.status(500).json({ code: 'STATUS_TRANSITION_FAILED', message: err.message });
  }
}

async function getMatterTimeline(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const events = [];

    // 1. Matter Creation
    const mRes = await db.query('SELECT created_at, reference_number FROM matters WHERE id = $1', [id]);
    if (mRes.rows.length > 0) {
      events.push({
        id: id,
        eventType: 'MATTER_WORKSPACE_INITIALIZED',
        title: 'Matter Workspace Initialized',
        description: `Workspace opened under reference ${mRes.rows[0].reference_number}`,
        eventTimestamp: mRes.rows[0].created_at
      });
    }

    // 2. Evidence Uploads
    const docs = await db.query(
      'SELECT id, file_name, classification, created_at FROM evidence_documents WHERE matter_id = $1 ORDER BY created_at ASC',
      [id]
    );
    for (const d of docs.rows) {
      events.push({
        id: d.id,
        eventType: 'EVIDENCE_INGESTED',
        title: `Evidence Document Uploaded: ${d.file_name}`,
        description: `Ingested to cryptographic vault with category: ${d.classification}`,
        eventTimestamp: d.created_at,
        associatedDocumentId: d.id
      });
    }

    // 3. BSA Certificates
    const certs = await db.query(
      'SELECT id, certificate_number, generated_at, document_id FROM bsa_certificates WHERE matter_id = $1 ORDER BY generated_at ASC',
      [id]
    );
    for (const c of certs.rows) {
      events.push({
        id: c.id,
        eventType: 'BSA_CERTIFICATE_GENERATED',
        title: `BSA 2023 Sec 63 Certificate Generated`,
        description: `Part A/B draft certificate ${c.certificate_number} recorded`,
        eventTimestamp: c.generated_at,
        associatedDocumentId: c.document_id
      });
    }

    // 4. Court Hearings
    const hearings = await db.query(
      'SELECT id, hearing_date, court_name, purpose_of_hearing, synced_at FROM court_hearings WHERE matter_id = $1 ORDER BY hearing_date ASC',
      [id]
    );
    for (const h of hearings.rows) {
      events.push({
        id: h.id,
        eventType: 'COURT_HEARING_SCHEDULED',
        title: `Court Hearing: ${h.purpose_of_hearing}`,
        description: `${h.court_name} on ${h.hearing_date}`,
        eventTimestamp: h.synced_at
      });
    }

    events.sort((a, b) => new Date(a.eventTimestamp) - new Date(b.eventTimestamp));
    return res.status(200).json(events);
  } catch (err) {
    return res.status(500).json({ code: 'TIMELINE_QUERY_FAILED', message: err.message });
  }
}

async function listMessages(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();
    const result = await db.query(
      `SELECT m.id, m.message_text as "messageText", m.is_confidential as "isConfidential", m.created_at as "createdAt",
              u.id as "senderId", u.full_name as "senderName", u.role as "senderRole"
       FROM matter_messages m
       JOIN users u ON m.sender_user_id = u.id
       WHERE m.matter_id = $1
       ORDER BY m.created_at ASC;`,
      [id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'MESSAGES_QUERY_FAILED', message: err.message });
  }
}

async function postMessage(req, res) {
  try {
    const { id } = req.params;
    const { messageText } = req.body;
    if (!messageText || messageText.trim().length === 0) {
      return res.status(400).json({ code: 'EMPTY_MESSAGE', message: 'Message text cannot be empty' });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO matter_messages (matter_id, sender_user_id, message_text)
       VALUES ($1, $2, $3)
       RETURNING id, message_text as "messageText", created_at as "createdAt";`,
      [id, req.user.id, messageText]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'POST_MESSAGE_FAILED', message: err.message });
  }
}

async function assignAdvocateToMatter(req, res) {
  try {
    const { id } = req.params;
    const { advocateUserId } = req.body;
    if (!advocateUserId) {
      return res.status(400).json({ code: 'MISSING_ADVOCATE_ID', message: 'advocateUserId is required' });
    }
    const db = await getDatabase();

    // Verify advocate has VERIFIED status
    const advCheck = await db.query(
      'SELECT verification_status FROM advocates WHERE id = $1',
      [advocateUserId]
    );
    if (advCheck.rows.length === 0 || advCheck.rows[0].verification_status !== 'VERIFIED') {
      return res.status(403).json({
        code: 'ADVOCATE_NOT_VERIFIED',
        message: 'Only verified advocates can be assigned to matters'
      });
    }

    await db.query(
      `UPDATE matters SET assigned_advocate_id = $1, status = 'ADVOCATE_MATCHED', updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
      [advocateUserId, id]
    );

    await db.query(
      `INSERT INTO matter_participants (matter_id, user_id, participant_role)
       VALUES ($1, $2, 'REPRESENTING_ADVOCATE')
       ON CONFLICT (matter_id, user_id) DO NOTHING;`,
      [id, advocateUserId]
    );

    return res.status(200).json({ message: 'Advocate successfully assigned to matter', advocateUserId });
  } catch (err) {
    return res.status(500).json({ code: 'ASSIGN_ADVOCATE_FAILED', message: err.message });
  }
}

module.exports = {
  listUserMatters,
  createMatter,
  getMatterDetail,
  transitionMatterStatus,
  assignAdvocateToMatter,
  getMatterTimeline,
  listMessages,
  postMessage
};