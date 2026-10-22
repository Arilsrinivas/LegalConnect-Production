/**
 * LegalConnect Verified Advocate Directory & Practitioner Onboarding
 * Strictly Compliant with Bar Council of India Rule 36:
 * Zero Star Ratings • Zero Reviews • Zero Sponsored Rankings • Pure Factual Search
 * Deterministic Natural Ordering • DPDP Act 2023 Data Minimization
 */

const crypto = require('crypto');
const path = require('path');
const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');
const storageService = require('../storage');

const VALID_DOC_TYPES = [
  'BAR_COUNCIL_ID',
  'ENROLMENT_CERTIFICATE',
  'DEGREE_CERTIFICATE',
  'IDENTITY_PROOF',
  'OTHER'
];

/**
 * Public Directory Search
 * Strictly enforces verification_status = 'VERIFIED' and u.is_active = TRUE server-side.
 * Deterministic BCI Rule 36 natural chronological ordering: enrolment_date ASC, bar_enrolment_no ASC.
 */
async function listAdvocates(req, res) {
  try {
    const {
      court,
      practiceArea,
      language,
      barState,
      availability,
      mode,
      limit = 50,
      offset = 0
    } = req.query;

    const db = await getDatabase();

    let query = `
      SELECT 
        a.id,
        u.full_name as "fullName",
        a.bar_enrolment_no as "barEnrolmentNo",
        a.bar_state as "barState",
        EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
        a.enrolment_date as "enrolmentDate",
        a.primary_court as "primaryCourt",
        a.admitted_courts as "admittedCourts",
        a.academic_degrees as "academicDegrees",
        a.practice_areas as "practiceAreas",
        a.languages_spoken as "languagesSpoken",
        a.verification_status as "verificationStatus",
        a.is_accepting_matters as "isAcceptingMatters"
      FROM advocates a
      JOIN users u ON a.id = u.id
      WHERE u.is_active = TRUE 
        AND a.verification_status = 'VERIFIED'
    `;
    const params = [];

    if (court && court.trim()) {
      params.push(`%${court.trim()}%`);
      query += ` AND (a.primary_court ILIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(a.admitted_courts) c WHERE c ILIKE $${params.length}))`;
    }

    if (practiceArea && practiceArea.trim()) {
      params.push(practiceArea.trim());
      query += ` AND $${params.length} = ANY(a.practice_areas)`;
    }

    if (language && language.trim()) {
      params.push(language.trim());
      query += ` AND $${params.length} = ANY(a.languages_spoken)`;
    }

    if (barState && barState.trim()) {
      params.push(barState.trim());
      query += ` AND a.bar_state ILIKE $${params.length}`;
    }

    if (availability === 'true' || availability === true) {
      query += ` AND a.is_accepting_matters = TRUE`;
    }

    // BCI Rule 36 Strict Ordering: Natural chronological enrolment order, tie-broken by bar enrolment no
    query += ' ORDER BY a.enrolment_date ASC, a.bar_enrolment_no ASC';

    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
    const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

    params.push(safeLimit);
    query += ` LIMIT $${params.length}`;
    params.push(safeOffset);
    query += ` OFFSET $${params.length};`;

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'ADVOCATES_QUERY_FAILED', message: err.message });
  }
}

/**
 * Factual Advocate Profile Details
 * If unauthenticated or third-party, only returns if status is VERIFIED.
 * If own profile or admin, returns complete profile.
 */
async function getAdvocateProfile(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const isSelf = req.user && req.user.id === id;
    const isAdmin = req.user && (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN');

    const query = `
      SELECT 
        a.id,
        u.full_name as "fullName",
        u.email,
        u.phone_number_masked as "phoneMasked",
        a.bar_enrolment_no as "barEnrolmentNo",
        a.bar_state as "barState",
        EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
        a.enrolment_date as "enrolmentDate",
        a.primary_court as "primaryCourt",
        a.admitted_courts as "admittedCourts",
        a.academic_degrees as "academicDegrees",
        a.practice_areas as "practiceAreas",
        a.languages_spoken as "languagesSpoken",
        a.verification_status as "verificationStatus",
        a.verified_at as "verifiedAt",
        a.is_accepting_matters as "isAcceptingMatters",
        a.rejection_reason as "rejectionReason",
        a.missing_information as "missingInformation",
        a.submitted_at as "submittedAt",
        a.reviewed_at as "reviewedAt"
      FROM advocates a
      JOIN users u ON a.id = u.id
      WHERE a.id = $1 AND u.is_active = TRUE;
    `;

    const result = await db.query(query, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }

    const advocate = result.rows[0];

    // Gate: Unverified advocates are never publicly accessible
    if (!isSelf && !isAdmin && advocate.verificationStatus !== 'VERIFIED') {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Verified advocate profile not found' });
    }

    // Data minimization: Public seekers do not see email, phoneMasked, or internal review fields
    if (!isSelf && !isAdmin) {
      delete advocate.email;
      delete advocate.phoneMasked;
      delete advocate.rejectionReason;
      delete advocate.missingInformation;
      delete advocate.submittedAt;
      delete advocate.reviewedAt;
    }

    return res.status(200).json(advocate);
  } catch (err) {
    return res.status(500).json({ code: 'ADVOCATE_GET_FAILED', message: err.message });
  }
}

/**
 * Get current advocate's own profile and verification status
 */
async function getMyProfile(req, res) {
  try {
    const db = await getDatabase();
    const query = `
      SELECT 
        a.id,
        u.full_name as "fullName",
        u.email,
        u.phone_number_masked as "phoneMasked",
        a.bar_enrolment_no as "barEnrolmentNo",
        a.bar_state as "barState",
        EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
        a.enrolment_date as "enrolmentDate",
        a.primary_court as "primaryCourt",
        a.admitted_courts as "admittedCourts",
        a.academic_degrees as "academicDegrees",
        a.practice_areas as "practiceAreas",
        a.languages_spoken as "languagesSpoken",
        a.verification_status as "verificationStatus",
        a.verified_at as "verifiedAt",
        a.is_accepting_matters as "isAcceptingMatters",
        a.rejection_reason as "rejectionReason",
        a.missing_information as "missingInformation",
        a.submitted_at as "submittedAt",
        a.reviewed_at as "reviewedAt",
        (SELECT COUNT(*)::int FROM advocate_verification_documents d WHERE d.advocate_id = a.id) as "documentsCount"
      FROM advocates a
      JOIN users u ON a.id = u.id
      WHERE a.id = $1;
    `;

    const result = await db.query(query, [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile record not found' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'GET_MY_PROFILE_FAILED', message: err.message });
  }
}

/**
 * Update current advocate's own profile
 * Enforces anti-mass-assignment security: verification_status cannot be self-modified!
 */
async function updateMyProfile(req, res) {
  try {
    const db = await getDatabase();

    // Anti-mass-assignment guard: strictly ignore or reject verification_status modifications
    const {
      primaryCourt,
      admittedCourts,
      academicDegrees,
      practiceAreas,
      languagesSpoken,
      isAcceptingMatters,
      barEnrolmentNo,
      barState,
      enrolmentDate
    } = req.body;

    // Check current advocate record
    const cur = await db.query('SELECT verification_status FROM advocates WHERE id = $1', [req.user.id]);
    if (cur.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }
    const currentStatus = cur.rows[0].verification_status;

    // Build dynamic update safely
    const updates = [];
    const params = [req.user.id];

    if (primaryCourt !== undefined) {
      params.push(primaryCourt);
      updates.push(`primary_court = $${params.length}`);
    }
    if (admittedCourts !== undefined && Array.isArray(admittedCourts)) {
      params.push(admittedCourts);
      updates.push(`admitted_courts = $${params.length}`);
    }
    if (academicDegrees !== undefined && Array.isArray(academicDegrees)) {
      params.push(academicDegrees);
      updates.push(`academic_degrees = $${params.length}`);
    }
    if (practiceAreas !== undefined && Array.isArray(practiceAreas)) {
      params.push(practiceAreas);
      updates.push(`practice_areas = $${params.length}`);
    }
    if (languagesSpoken !== undefined && Array.isArray(languagesSpoken)) {
      params.push(languagesSpoken);
      updates.push(`languages_spoken = $${params.length}`);
    }
    if (isAcceptingMatters !== undefined) {
      params.push(Boolean(isAcceptingMatters));
      updates.push(`is_accepting_matters = $${params.length}`);
    }

    // Bar credentials may only be corrected if in DRAFT, PENDING, or NEEDS_MORE_INFORMATION
    const canEditCredentials = ['DRAFT', 'PENDING', 'PENDING_REVIEW', 'NEEDS_MORE_INFORMATION', 'RESUBMITTED'].includes(currentStatus);
    if (canEditCredentials) {
      if (barEnrolmentNo !== undefined && barEnrolmentNo.trim()) {
        params.push(barEnrolmentNo.trim());
        updates.push(`bar_enrolment_no = $${params.length}`);
      }
      if (barState !== undefined && barState.trim()) {
        params.push(barState.trim());
        updates.push(`bar_state = $${params.length}`);
      }
      if (enrolmentDate !== undefined) {
        params.push(enrolmentDate);
        updates.push(`enrolment_date = $${params.length}`);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 'NO_VALID_UPDATES', message: 'No valid editable fields provided' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    const updateQuery = `
      UPDATE advocates 
      SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING *;
    `;

    const result = await db.query(updateQuery, params);

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_PROFILE_UPDATED',
      entityAffected: 'advocates',
      currentState: { advocateId: req.user.id, updatedFields: Object.keys(req.body) },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      message: 'Advocate profile updated successfully',
      advocate: result.rows[0]
    });
  } catch (err) {
    if (err.code === '23505' && err.message.includes('bar_enrolment_no')) {
      return res.status(409).json({ code: 'BAR_ENROLMENT_EXISTS', message: 'An advocate with this Bar enrolment number is already registered' });
    }
    return res.status(500).json({ code: 'UPDATE_PROFILE_FAILED', message: err.message });
  }
}

/**
 * Submit or Resubmit Verification Application
 * Moves state to PENDING_REVIEW (or RESUBMITTED if previously NEEDS_MORE_INFORMATION).
 */
async function submitVerification(req, res) {
  try {
    const db = await getDatabase();
    const advCheck = await db.query('SELECT * FROM advocates WHERE id = $1', [req.user.id]);
    if (advCheck.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate profile not found' });
    }

    const currentAdv = advCheck.rows[0];
    if (currentAdv.verification_status === 'VERIFIED') {
      return res.status(400).json({
        code: 'ALREADY_VERIFIED',
        message: 'Advocate credentials are already verified and in active standing.'
      });
    }

    // Determine target status
    const previousStatus = currentAdv.verification_status;
    const targetStatus = previousStatus === 'NEEDS_MORE_INFORMATION' ? 'RESUBMITTED' : 'PENDING_REVIEW';

    // Allow updating fields on submission if provided
    const barEnrolmentNo = req.body.barEnrolmentNo || currentAdv.bar_enrolment_no;
    const barState = req.body.barState || currentAdv.bar_state;
    const enrolmentDate = req.body.enrolmentDate || currentAdv.enrolment_date;
    const primaryCourt = req.body.primaryCourt || currentAdv.primary_court;
    const admittedCourts = req.body.admittedCourts || currentAdv.admitted_courts;
    const academicDegrees = req.body.academicDegrees || currentAdv.academic_degrees;
    const practiceAreas = req.body.practiceAreas || currentAdv.practice_areas;
    const languagesSpoken = req.body.languagesSpoken || currentAdv.languages_spoken;

    const result = await db.query(
      `UPDATE advocates
       SET bar_enrolment_no = $1,
           bar_state = $2,
           enrolment_date = $3,
           primary_court = $4,
           admitted_courts = $5,
           academic_degrees = $6,
           practice_areas = $7,
           languages_spoken = $8,
           verification_status = $9,
           submitted_at = CURRENT_TIMESTAMP,
           missing_information = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING *;`,
      [
        barEnrolmentNo,
        barState,
        enrolmentDate,
        primaryCourt,
        admittedCourts,
        academicDegrees,
        practiceAreas,
        languagesSpoken,
        targetStatus,
        req.user.id
      ]
    );

    // Record in verification events history
    await db.query(
      `INSERT INTO advocate_verification_events
       (advocate_id, actor_user_id, previous_status, new_status, notes, structured_data)
       VALUES ($1, $2, $3, $4, $5, $6);`,
      [
        req.user.id,
        req.user.id,
        previousStatus,
        targetStatus,
        'Application submitted by advocate for administrator review',
        JSON.stringify({ declarationConfirmed: true })
      ]
    );

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_VERIFICATION_SUBMITTED',
      entityAffected: 'advocates',
      currentState: { advocateId: req.user.id, previousStatus, newStatus: targetStatus },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      message: 'Verification details submitted for Bar Council appraisal',
      advocate: result.rows[0]
    });
  } catch (err) {
    return res.status(500).json({ code: 'VERIFICATION_SUBMIT_FAILED', message: err.message });
  }
}

/**
 * Upload Private Verification Document
 * Stores document in private vault, computes SHA-256 fingerprint, persists in advocate_verification_documents.
 */
async function uploadVerificationDocument(req, res) {
  try {
    let fileBuffer;
    let fileName;
    let fileType;
    let docType = (req.body && req.body.documentType) || 'BAR_COUNCIL_ID';

    if (req.file) {
      fileBuffer = req.file.buffer;
      fileName = req.file.originalname;
      fileType = req.file.mimetype;
    } else if (req.body && req.body.fileData) {
      // Support base64 payload
      fileBuffer = Buffer.from(req.body.fileData, 'base64');
      fileName = req.body.fileName || 'bar_council_id.pdf';
      fileType = req.body.fileType || 'application/pdf';
    } else if (req.body && req.body.fileContent) {
      fileBuffer = Buffer.from(req.body.fileContent, 'utf-8');
      fileName = req.body.fileName || 'bar_certificate.txt';
      fileType = req.body.fileType || 'text/plain';
    } else {
      return res.status(400).json({ code: 'FILE_REQUIRED', message: 'No file or fileData provided for document upload' });
    }

    if (!VALID_DOC_TYPES.includes(docType)) {
      docType = 'OTHER';
    }

    // Put into storage engine with keyPrefix isolating under verifications
    const putResult = await storageService.putObject({
      matterId: null,
      objectKeyPrefix: `verifications/${req.user.id}`,
      originalName: fileName,
      declaredMime: fileType,
      buffer: fileBuffer,
      metadata: { advocateId: req.user.id, documentType: docType }
    });

    const db = await getDatabase();
    const insertRes = await db.query(
      `INSERT INTO advocate_verification_documents
       (advocate_id, document_type, file_name, file_size_bytes, file_type, storage_driver, s3_bucket, s3_key, sha256_hex)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, advocate_id as "advocateId", document_type as "documentType", file_name as "fileName",
                 file_size_bytes as "fileSizeBytes", file_type as "fileType", sha256_hex as "sha256Hex",
                 is_verified as "isVerified", created_at as "createdAt";`,
      [
        req.user.id,
        docType,
        putResult.safeName,
        putResult.sizeBytes,
        fileType,
        putResult.storageDriver,
        storageService.s3Bucket || 'local-vault',
        putResult.objectKey,
        putResult.sha256Digest
      ]
    );

    const docRecord = insertRes.rows[0];

    await recordAuditEvent({
      matterId: null,
      actorUserId: req.user.id,
      actionType: 'ADVOCATE_VERIFICATION_DOCUMENT_UPLOADED',
      entityAffected: 'advocate_verification_documents',
      currentState: { documentId: docRecord.id, docType, sha256Hex: docRecord.sha256Hex },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(201).json({
      message: 'Verification document uploaded successfully',
      document: docRecord
    });
  } catch (err) {
    return res.status(500).json({ code: 'DOCUMENT_UPLOAD_FAILED', message: err.message });
  }
}

/**
 * List uploaded verification documents for current advocate
 */
async function listMyVerificationDocuments(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT id, advocate_id as "advocateId", document_type as "documentType",
              file_name as "fileName", file_size_bytes as "fileSizeBytes",
              file_type as "fileType", sha256_hex as "sha256Hex",
              is_verified as "isVerified", created_at as "createdAt"
       FROM advocate_verification_documents
       WHERE advocate_id = $1
       ORDER BY created_at DESC;`,
      [req.user.id]
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_DOCUMENTS_FAILED', message: err.message });
  }
}

/**
 * Download verification document content
 * Strict Anti-IDOR Authorization: Owner advocate OR Admin only.
 */
async function getVerificationDocumentContent(req, res) {
  try {
    const { documentId } = req.params;
    const db = await getDatabase();

    const docRes = await db.query(
      `SELECT * FROM advocate_verification_documents WHERE id = $1`,
      [documentId]
    );

    if (docRes.rows.length === 0) {
      return res.status(404).json({ code: 'DOCUMENT_NOT_FOUND', message: 'Verification document not found' });
    }

    const doc = docRes.rows[0];
    const isOwner = req.user && req.user.id === doc.advocate_id;
    const isAdmin = req.user && (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN');

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        code: 'FORBIDDEN_DOCUMENT_ACCESS',
        message: 'Access denied: You are not authorized to inspect this verification document'
      });
    }

    const buffer = await storageService.getObject(doc.s3_key);
    res.setHeader('Content-Type', doc.file_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${doc.file_name}"`);
    return res.status(200).send(buffer);
  } catch (err) {
    return res.status(500).json({ code: 'DOCUMENT_FETCH_FAILED', message: err.message });
  }
}

module.exports = {
  listAdvocates,
  getAdvocateProfile,
  getMyProfile,
  updateMyProfile,
  submitVerification,
  uploadVerificationDocument,
  listMyVerificationDocuments,
  getVerificationDocumentContent
};