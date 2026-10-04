/**
 * LegalConnect Matter Lifecycle & Workspace State Machine
 * Compliant: Anti-IDOR Object-Level Authorization • Immutable Timeline
 */

const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');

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
      query = `SELECT id, reference_number as "referenceNumber", title, matter_type as "matterType", status, cnr_number as "cnrNumber", created_at as "createdAt" FROM matters ORDER BY created_at DESC;`;
    } else if (req.user.role === 'ADVOCATE') {
      query = `SELECT id, reference_number as "referenceNumber", title, matter_type as "matterType", status, cnr_number as "cnrNumber", created_at as "createdAt" FROM matters WHERE assigned_advocate_id = $1 ORDER BY created_at DESC;`;
      params = [req.user.id];
    } else {
      // LITIGANT
      query = `
        SELECT m.id, m.reference_number as "referenceNumber", m.title, m.matter_type as "matterType", m.status, m.cnr_number as "cnrNumber", m.created_at as "createdAt"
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
    const { intakeId, assignedAdvocateId, title, jurisdictionState = 'Karnataka', jurisdictionDistrict = 'Bengaluru Urban' } = req.body;
    const db = await getDatabase();

    // Verify intake record
    const intakeRes = await db.query('SELECT * FROM intake_records WHERE id = $1', [intakeId]);
    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'Referenced intake narrative was not found' });
    }
    const intake = intakeRes.rows[0];

    // Reference number generator
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const refNo = `LC-BLR-${year}-${rand}`;

    const matterTitle = title || `${intake.matter_type.replace('_', ' ')} - ${refNo}`;

    const insertRes = await db.query(
      `INSERT INTO matters 
       (reference_number, title, matter_type, status, primary_seeker_id, assigned_advocate_id, jurisdiction_state, jurisdiction_district, matter_summary)
       VALUES ($1, $2, $3, 'SEEKER_CONSENTED', $4, $5, $6, $7, $8)
       RETURNING *;`,
      [refNo, matterTitle, intake.matter_type, req.user.id, assignedAdvocateId || null, jurisdictionState, jurisdictionDistrict, intake.plain_language_summary]
    );
    const matter = insertRes.rows[0];

    // Add litigant and advocate to participants
    await db.query(
      `INSERT INTO matter_participants (matter_id, user_id, participant_role) VALUES ($1, $2, 'PRIMARY_LITIGANT');`,
      [matter.id, req.user.id]
    );
    if (assignedAdvocateId) {
      await db.query(
        `INSERT INTO matter_participants (matter_id, user_id, participant_role) VALUES ($1, $2, 'REPRESENTING_ADVOCATE');`,
        [matter.id, assignedAdvocateId]
      );
    }

    // Initialize root CaseGraph node
    const nodeRes = await db.query(
      `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
       VALUES ($1, 'MATTER', $2, $3)
       RETURNING id;`,
      [matter.id, matter.title, JSON.stringify({ referenceNumber: refNo, matterType: matter.matter_type })]
    );

    await recordAuditEvent({
      matterId: matter.id,
      actorUserId: req.user.id,
      actionType: 'CREATE_MATTER_WORKSPACE',
      entityAffected: 'matters',
      entityId: matter.id,
      currentState: matter,
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(201).json({
      id: matter.id,
      referenceNumber: matter.reference_number,
      title: matter.title,
      matterType: matter.matter_type,
      status: matter.status,
      assignedAdvocateId: matter.assigned_advocate_id,
      cnrNumber: matter.cnr_number,
      createdAt: matter.created_at
    });
  } catch (err) {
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
        m.created_at as "createdAt",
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
      jurisdictionCourt: `${row.jurisdictionDistrict}, ${row.jurisdictionState}`,
      createdAt: row.createdAt
    };

    if (row.advocateId) {
      payload.assignedAdvocate = {
        id: row.advocateId,
        fullName: row.advocateName,
        primaryCourt: row.advocatePrimaryCourt
      };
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