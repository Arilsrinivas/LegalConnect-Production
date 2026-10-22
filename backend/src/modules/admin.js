/**
 * LegalConnect Admin & SME Compliance Console
 * Comprehensive management:
 * - Advocate KSBC verification review, approval, rejection, suspension, revocation
 * - Document & Evidence Vault security moderation
 * - DPDP 2023 / Digital Personal Data Protection Grievances & Data Principal Rights (Erasure, Export, Correction)
 * - Security Events & Matter Access Audits
 * - Immutable SHA-256 Audit Ledger Explorer & Chain Integrity Check
 */

const { getDatabase } = require('../db');
const { verifyAuditLedgerIntegrity, recordAuditEvent } = require('../audit');
const { dispatchNotification } = require('./notifications');

/**
 * List advocates pending KSBC verification or filtered by status
 */
async function listAdvocatesAdmin(req, res) {
  try {
    const { status } = req.query;
    const db = await getDatabase();

    let query = `
      SELECT a.id, a.id as "userId", u.full_name as "fullName", u.email, u.phone_number_masked as "phoneMasked",
             a.bar_enrolment_no as "barCouncilNumber", a.bar_enrolment_no as "barEnrolmentNo",
             a.bar_state as "barStateCode", a.bar_state as "barState",
             EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
             a.enrolment_date as "enrolmentDate",
             a.primary_court as "primaryCourt",
             a.practice_areas as "practiceAreas",
             a.admitted_courts as "courtComplexes",
             a.admitted_courts as "admittedCourts",
             a.languages_spoken as "languagesSpoken",
             a.academic_degrees as "academicDegrees",
             a.verification_status as "verificationStatus",
             a.verified_at as "verifiedAt",
             a.rejection_reason as "rejectionReason",
             a.missing_information as "missingInformation",
             a.submitted_at as "submittedAt",
             a.reviewed_at as "reviewedAt",
             a.created_at as "createdAt",
             (SELECT COUNT(*)::int FROM advocate_verification_documents d WHERE d.advocate_id = a.id) as "documentsCount"
      FROM advocates a
      JOIN users u ON a.id = u.id
    `;
    const params = [];

    if (status && status !== 'ALL') {
      if (status === 'PENDING') {
        query += ` WHERE a.verification_status IN ('PENDING', 'PENDING_REVIEW', 'SUBMITTED', 'RESUBMITTED')`;
      } else {
        params.push(status);
        query += ` WHERE a.verification_status = $1`;
      }
    }

    query += ` ORDER BY a.created_at DESC;`;

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_ADVOCATE_LIST_FAILED', message: err.message });
  }
}

/**
 * Get full review details for a specific advocate application
 */
async function getAdvocateReviewDetails(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const advRes = await db.query(
      `SELECT a.id, u.full_name as "fullName", u.email, u.phone_number_masked as "phoneMasked",
              a.bar_enrolment_no as "barEnrolmentNo", a.bar_state as "barState",
              EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear", a.enrolment_date as "enrolmentDate",
              a.primary_court as "primaryCourt", a.admitted_courts as "admittedCourts",
              a.academic_degrees as "academicDegrees", a.practice_areas as "practiceAreas",
              a.languages_spoken as "languagesSpoken", a.verification_status as "verificationStatus",
              a.verified_at as "verifiedAt", a.is_accepting_matters as "isAcceptingMatters",
              a.rejection_reason as "rejectionReason", a.missing_information as "missingInformation",
              a.submitted_at as "submittedAt", a.reviewed_at as "reviewedAt", a.created_at as "createdAt"
       FROM advocates a
       JOIN users u ON a.id = u.id
       WHERE a.id::text = $1;`,
      [id]
    );

    if (advRes.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }

    const advocate = advRes.rows[0];

    // Fetch documents
    const docsRes = await db.query(
      `SELECT id, document_type as "documentType", file_name as "fileName",
              file_size_bytes as "fileSizeBytes", file_type as "fileType",
              sha256_hex as "sha256Hex", is_verified as "isVerified", created_at as "createdAt"
       FROM advocate_verification_documents
       WHERE advocate_id::text = $1
       ORDER BY created_at ASC;`,
      [id]
    );

    // Fetch verification events
    const eventsRes = await db.query(
      `SELECT e.id, e.previous_status as "previousStatus", e.new_status as "newStatus",
              e.notes, e.structured_data as "structuredData", e.created_at as "createdAt",
              u.full_name as "actorName"
       FROM advocate_verification_events e
       LEFT JOIN users u ON e.actor_user_id = u.id
       WHERE e.advocate_id::text = $1
       ORDER BY e.created_at DESC;`,
      [id]
    );

    return res.status(200).json({
      advocate,
      documents: docsRes.rows,
      events: eventsRes.rows
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_GET_DETAILS_FAILED', message: err.message });
  }
}

/**
 * Approve Advocate Verification
 */
async function approveAdvocate(req, res) {
  try {
    const { id } = req.params;
    const { notes = 'Bar roll credentials verified by administrator' } = req.body || {};
    const db = await getDatabase();

    const cur = await db.query('SELECT verification_status FROM advocates WHERE id::text = $1', [id]);
    if (cur.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }
    const previousStatus = cur.rows[0].verification_status;

    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = 'VERIFIED',
           verified_at = CURRENT_TIMESTAMP,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by_user_id = $1,
           is_accepting_matters = TRUE,
           rejection_reason = NULL,
           missing_information = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $2 RETURNING *;`,
      [req.user.id, id]
    );

    const advocate = result.rows[0];

    await db.query(
      `INSERT INTO advocate_verification_events
       (advocate_id, actor_user_id, previous_status, new_status, notes, structured_data)
       VALUES ($1, $2, $3, 'VERIFIED', $4, $5);`,
      [id, req.user.id, previousStatus, notes, JSON.stringify({ approvedBy: req.user.id })]
    );

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_VERIFICATION_APPROVED',
      entityAffected: 'advocates',
      currentState: { advocateId: id, previousStatus, newStatus: 'VERIFIED', notes },
      clientIp: req.ip || '127.0.0.1'
    });

    await dispatchNotification({
      userId: advocate.id,
      templateId: 'CASE_ACTIVITY',
      params: { matterCode: 'Congratulations! Your Bar Council enrolment has been verified. Practitioner tools activated.' },
      channels: ['IN_APP', 'EMAIL']
    });

    return res.status(200).json({
      message: 'Advocate credentials successfully verified',
      advocate
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_APPROVE_FAILED', message: err.message });
  }
}

/**
 * Reject Advocate Application (Structured reason mandatory)
 */
async function rejectAdvocate(req, res) {
  try {
    const { id } = req.params;
    const { reason, notes = '' } = req.body || {};

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'A structured rejection reason is strictly mandatory'
      });
    }

    const db = await getDatabase();
    const cur = await db.query('SELECT verification_status FROM advocates WHERE id::text = $1', [id]);
    if (cur.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }
    const previousStatus = cur.rows[0].verification_status;

    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = 'REJECTED',
           rejection_reason = $1,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by_user_id = $2,
           is_accepting_matters = FALSE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $3 RETURNING *;`,
      [reason.trim(), req.user.id, id]
    );

    const advocate = result.rows[0];

    await db.query(
      `INSERT INTO advocate_verification_events
       (advocate_id, actor_user_id, previous_status, new_status, notes, structured_data)
       VALUES ($1, $2, $3, 'REJECTED', $4, $5);`,
      [id, req.user.id, previousStatus, notes || reason, JSON.stringify({ rejectionReason: reason })]
    );

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_VERIFICATION_REJECTED',
      entityAffected: 'advocates',
      currentState: { advocateId: id, previousStatus, newStatus: 'REJECTED', reason },
      clientIp: req.ip || '127.0.0.1'
    });

    await dispatchNotification({
      userId: advocate.id,
      templateId: 'CASE_ACTIVITY',
      params: { matterCode: `Advocate verification application rejected: ${reason}` },
      channels: ['IN_APP', 'EMAIL']
    });

    return res.status(200).json({
      message: 'Advocate verification rejected',
      advocate
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_REJECT_FAILED', message: err.message });
  }
}

/**
 * Request More Information / Documents (Structured missing items mandatory)
 */
async function requestAdvocateInformation(req, res) {
  try {
    const { id } = req.params;
    const { missingInformation, notes = '' } = req.body || {};

    if (!missingInformation || !missingInformation.trim()) {
      return res.status(400).json({
        code: 'MISSING_INFO_REQUIRED',
        message: 'A specification of missing information is strictly mandatory'
      });
    }

    const db = await getDatabase();
    const cur = await db.query('SELECT verification_status FROM advocates WHERE id::text = $1', [id]);
    if (cur.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }
    const previousStatus = cur.rows[0].verification_status;

    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = 'NEEDS_MORE_INFORMATION',
           missing_information = $1,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by_user_id = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $3 RETURNING *;`,
      [missingInformation.trim(), req.user.id, id]
    );

    const advocate = result.rows[0];

    await db.query(
      `INSERT INTO advocate_verification_events
       (advocate_id, actor_user_id, previous_status, new_status, notes, structured_data)
       VALUES ($1, $2, $3, 'NEEDS_MORE_INFORMATION', $4, $5);`,
      [id, req.user.id, previousStatus, notes || missingInformation, JSON.stringify({ missingInformation })]
    );

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_VERIFICATION_INFO_REQUESTED',
      entityAffected: 'advocates',
      currentState: { advocateId: id, previousStatus, newStatus: 'NEEDS_MORE_INFORMATION', missingInformation },
      clientIp: req.ip || '127.0.0.1'
    });

    await dispatchNotification({
      userId: advocate.id,
      templateId: 'CASE_ACTIVITY',
      params: { matterCode: `Action required on advocate application: ${missingInformation}` },
      channels: ['IN_APP', 'EMAIL']
    });

    return res.status(200).json({
      message: 'More information requested from advocate',
      advocate
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_REQUEST_INFO_FAILED', message: err.message });
  }
}

/**
 * Suspend Advocate
 */
async function suspendAdvocate(req, res) {
  try {
    const { id } = req.params;
    const { reason = 'Account suspended by compliance administration' } = req.body || {};

    const db = await getDatabase();
    const cur = await db.query('SELECT verification_status FROM advocates WHERE id::text = $1', [id]);
    if (cur.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }
    const previousStatus = cur.rows[0].verification_status;

    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = 'SUSPENDED',
           rejection_reason = $1,
           reviewed_at = CURRENT_TIMESTAMP,
           reviewed_by_user_id = $2,
           is_accepting_matters = FALSE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $3 RETURNING *;`,
      [reason, req.user.id, id]
    );

    const advocate = result.rows[0];

    await db.query(
      `INSERT INTO advocate_verification_events
       (advocate_id, actor_user_id, previous_status, new_status, notes, structured_data)
       VALUES ($1, $2, $3, 'SUSPENDED', $4, $5);`,
      [id, req.user.id, previousStatus, reason, JSON.stringify({ suspensionReason: reason })]
    );

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_SUSPENDED',
      entityAffected: 'advocates',
      currentState: { advocateId: id, previousStatus, newStatus: 'SUSPENDED', reason },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      message: 'Advocate account suspended',
      advocate
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_SUSPEND_FAILED', message: err.message });
  }
}

/**
 * Update advocate verification status (Legacy PATCH compatibility)
 */
async function setAdvocateVerification(req, res) {
  try {
    const { id } = req.params;
    const { status, remarks = '', reason, missingInformation } = req.body;

    const validStatuses = [
      'VERIFIED', 'REJECTED', 'SUSPENDED', 'REVOKED', 'PENDING',
      'PENDING_REVIEW', 'NEEDS_MORE_INFORMATION', 'RESUBMITTED'
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        code: 'INVALID_STATUS',
        message: `Status must be one of: ${validStatuses.join(', ')}`
      });
    }

    if (status === 'VERIFIED') {
      return approveAdvocate(req, res);
    }
    if (status === 'REJECTED') {
      req.body.reason = reason || remarks || 'Credentials rejected by compliance officer';
      return rejectAdvocate(req, res);
    }
    if (status === 'NEEDS_MORE_INFORMATION') {
      req.body.missingInformation = missingInformation || remarks || 'Missing verification documentation';
      return requestAdvocateInformation(req, res);
    }
    if (status === 'SUSPENDED' || status === 'REVOKED') {
      req.body.reason = reason || remarks || 'Account suspended by compliance officer';
      return suspendAdvocate(req, res);
    }

    const db = await getDatabase();
    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $2 RETURNING *;`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }

    const advocate = result.rows[0];

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'UPDATE_ADVOCATE_VERIFICATION',
      entityAffected: 'advocates',
      currentState: { advocateId: id, status, remarks },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      message: `Advocate verification status updated to ${status}`,
      advocate
    });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_UPDATE_FAILED', message: err.message });
  }
}

/**
 * Evidence Document Moderation & Integrity Auditing
 */
async function listDocumentsForModeration(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT d.id, d.matter_id as "matterId", d.uploaded_by_user_id as "uploaderId",
              u.full_name as "uploaderName", u.email as "uploaderEmail",
              d.file_name as "originalFilename", d.file_name as "fileName", d.file_size_bytes as "fileSizeBytes",
              d.file_type as "mimeType", dh.sha256_hex as "sha256Hex",
              d.created_at as "createdAt"
       FROM evidence_documents d
       LEFT JOIN users u ON d.uploaded_by_user_id = u.id
       LEFT JOIN document_hashes dh ON d.id = dh.document_id
       WHERE d.is_deleted = FALSE
       ORDER BY d.created_at DESC LIMIT 100;`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'DOCUMENT_MODERATION_LIST_FAILED', message: err.message });
  }
}

/**
 * Moderate Document Status (CLEAN, QUARANTINED, REJECTED)
 */
async function moderateDocument(req, res) {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;
    const db = await getDatabase();

    const result = await db.query(
      `UPDATE evidence_documents
       SET virus_scan_status = $1
       WHERE id = $2 RETURNING *;`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'DOCUMENT_NOT_FOUND', message: 'Evidence document not found' });
    }

    await recordAuditEvent({
      matterId: result.rows[0].matter_id,
      actorUserId: req.user.id,
      actionType: 'MODERATE_DOCUMENT',
      entityAffected: 'evidence_documents',
      currentState: { documentId: id, status, remarks },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({ message: `Document status updated to ${status}`, document: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'MODERATE_DOCUMENT_FAILED', message: err.message });
  }
}

/**
 * DPDP Privacy Requests: User submission of data rights
 */
async function submitPrivacyRequest(req, res) {
  try {
    const { grievanceType, grievanceText, matterId } = req.body;
    const validTypes = ['DATA_ERASURE', 'DATA_PORTABILITY_EXPORT', 'CORRECTION_OF_DATA', 'CONSENT_WITHDRAWAL', 'OTHER_GRIEVANCE'];
    if (!validTypes.includes(grievanceType)) {
      return res.status(400).json({
        code: 'INVALID_GRIEVANCE_TYPE',
        message: `grievanceType must be one of: ${validTypes.join(', ')}`
      });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO dpo_grievances
       (user_id, matter_id, grievance_type, grievance_text, status)
       VALUES ($1, $2, $3, $4, 'SUBMITTED')
       RETURNING *;`,
      [req.user.id, matterId || null, grievanceType, grievanceText || 'Privacy rights exercise']
    );

    await recordAuditEvent({
      matterId: matterId || null,
      actorUserId: req.user.id,
      actionType: 'SUBMIT_DPDP_REQUEST',
      entityAffected: 'dpo_grievances',
      currentState: { id: result.rows[0].id, grievanceType },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(201).json({
      message: 'DPDP Privacy Request logged successfully. Assigned to Data Protection Officer for review within statutory limits.',
      request: result.rows[0]
    });
  } catch (err) {
    return res.status(500).json({ code: 'PRIVACY_REQUEST_FAILED', message: err.message });
  }
}

/**
 * List DPDP Privacy Requests (Admin)
 */
async function listPrivacyRequests(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT g.*, u.full_name as "userName", u.email as "userEmail"
       FROM dpo_grievances g
       JOIN users u ON g.user_id = u.id
       ORDER BY g.created_at DESC;`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_PRIVACY_REQUESTS_FAILED', message: err.message });
  }
}

/**
 * Resolve DPDP Privacy Request (Admin / DPO)
 */
async function resolvePrivacyRequest(req, res) {
  try {
    const { id } = req.params;
    const { status = 'RESOLVED', dpoNotes, resolutionSummary } = req.body;

    const db = await getDatabase();
    const result = await db.query(
      `UPDATE dpo_grievances
       SET status = $1, assigned_dpo_notes = $2, resolution_summary = $3, resolved_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *;`,
      [status, dpoNotes || '', resolutionSummary || 'Resolved by Data Protection Officer', id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'REQUEST_NOT_FOUND', message: 'Privacy request not found' });
    }

    await recordAuditEvent({
      matterId: result.rows[0].matter_id,
      actorUserId: req.user.id,
      actionType: 'RESOLVE_DPDP_REQUEST',
      entityAffected: 'dpo_grievances',
      currentState: { id, status, resolutionSummary },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({ message: 'Privacy request updated', request: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'RESOLVE_PRIVACY_REQUEST_FAILED', message: err.message });
  }
}

/**
 * List Security Events
 */
async function listSecurityEvents(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT s.*, u.full_name as "actorName", u.email as "actorEmail"
       FROM security_events s
       LEFT JOIN users u ON s.actor_user_id = u.id
       ORDER BY s.created_at DESC LIMIT 100;`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_SECURITY_EVENTS_FAILED', message: err.message });
  }
}

/**
 * Helper: Log Security Event
 */
async function logSecurityEvent({ eventType, actorUserId = null, targetResource = null, ipAddress = '127.0.0.1', userAgent = null, severity = 'WARNING', details = {} }) {
  try {
    const db = await getDatabase();
    await db.query(
      `INSERT INTO security_events (event_type, actor_user_id, target_resource, ip_address, user_agent, severity, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7);`,
      [eventType, actorUserId, targetResource, ipAddress, userAgent, severity, JSON.stringify(details)]
    );
  } catch (err) {
    console.error('Failed to log security event:', err);
  }
}

/**
 * Audit Ledger Explorer
 */
async function listAuditLedger(req, res) {
  try {
    const { matterId } = req.query;
    const db = await getDatabase();

    const query = matterId
      ? 'SELECT * FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id DESC LIMIT 100;'
      : 'SELECT * FROM audit_ledger ORDER BY sequence_id DESC LIMIT 100;';
    const params = matterId ? [matterId] : [];

    const result = await db.query(query, params);
    const integrity = await verifyAuditLedgerIntegrity(matterId);

    return res.status(200).json({
      integrity,
      records: result.rows
    });
  } catch (err) {
    return res.status(500).json({ code: 'AUDIT_LEDGER_QUERY_FAILED', message: err.message });
  }
}

/**
 * System Platform Statistics
 */
async function getSystemStats(req, res) {
  try {
    const db = await getDatabase();
    const usersCount = (await db.query('SELECT COUNT(*) FROM users;')).rows[0].count;
    const advocatesCount = (await db.query('SELECT COUNT(*) FROM advocates WHERE verification_status = \'VERIFIED\';')).rows[0].count;
    const mattersCount = (await db.query('SELECT COUNT(*) FROM matters;')).rows[0].count;
    const evidenceDocsCount = (await db.query('SELECT COUNT(*) FROM evidence_documents;')).rows[0].count;
    const auditEventsCount = (await db.query('SELECT COUNT(*) FROM audit_ledger;')).rows[0].count;

    return res.status(200).json({
      totalUsers: parseInt(usersCount, 10),
      verifiedAdvocates: parseInt(advocatesCount, 10),
      activeMatters: parseInt(mattersCount, 10),
      evidenceDocumentsIngested: parseInt(evidenceDocsCount, 10),
      immutableAuditEvents: parseInt(auditEventsCount, 10),
      uptimeSeconds: process.uptime()
    });
  } catch (err) {
    return res.status(500).json({ code: 'STATS_FAILED', message: err.message });
  }
}

module.exports = {
  listAdvocatesAdmin,
  getAdvocateReviewDetails,
  approveAdvocate,
  rejectAdvocate,
  requestAdvocateInformation,
  suspendAdvocate,
  setAdvocateVerification,
  listDocumentsForModeration,
  moderateDocument,
  submitPrivacyRequest,
  listPrivacyRequests,
  resolvePrivacyRequest,
  listSecurityEvents,
  logSecurityEvent,
  listAuditLedger,
  getSystemStats
};