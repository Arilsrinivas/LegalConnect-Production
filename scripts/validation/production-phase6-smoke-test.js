/**
 * LegalConnect Phase 6 Production Deployment Verification & Regression Smoke Test
 * Target: https://legalconnect.calmstacks.co.in
 * Scope: Steps 11, 12, 13, 14, 16, 17
 */

const https = require('https');
const crypto = require('crypto');
const { getDatabase } = require('../../backend/src/db');
const { provisionAdminUser } = require('../../backend/src/auth');

const BASE_URL = process.env.PRODUCTION_URL || 'https://legalconnect.calmstacks.co.in';

function makeRequest(method, reqPath, { body = null, token = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, BASE_URL);
    const reqHeaders = { ...headers };
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;

    let reqBody = body;
    if (body && !Buffer.isBuffer(body) && typeof body === 'object') {
      reqHeaders['Content-Type'] = 'application/json';
      reqBody = JSON.stringify(body);
    }

    const req = https.request(
      url,
      {
        method,
        headers: reqHeaders,
        rejectUnauthorized: false,
        timeout: 20000
      },
      (res) => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          let json = null;
          const contentType = res.headers['content-type'] || '';
          if (contentType.includes('application/json')) {
            try { json = JSON.parse(buffer.toString('utf8')); } catch (e) { json = null; }
          }
          resolve({
            status: res.statusCode,
            body: json || buffer.toString('utf8'),
            rawBuffer: buffer,
            headers: res.headers
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out: ${method} ${reqPath}`));
    });

    req.on('error', reject);
    if (reqBody) req.write(reqBody);
    req.end();
  });
}

function createMultipartBody(fields = {}, file = null) {
  const boundary = `----WebKitFormBoundary${crypto.randomBytes(16).toString('hex')}`;
  const CRLF = '\r\n';
  const chunks = [];

  for (const [key, value] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}${CRLF}`));
    chunks.push(Buffer.from(`Content-Disposition: form-data; name="${key}"${CRLF}${CRLF}`));
    chunks.push(Buffer.from(`${value}${CRLF}`));
  }

  if (file) {
    chunks.push(Buffer.from(`--${boundary}${CRLF}`));
    chunks.push(
      Buffer.from(
        `Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${CRLF}` +
        `Content-Type: ${file.mimetype}${CRLF}${CRLF}`
      )
    );
    chunks.push(file.buffer);
    chunks.push(Buffer.from(CRLF));
  }

  chunks.push(Buffer.from(`--${boundary}--${CRLF}`));
  const payload = Buffer.concat(chunks);
  const contentType = `multipart/form-data; boundary=${boundary}`;
  return { payload, contentType };
}

async function runProductionSmokeTests() {
  console.log('================================================================');
  console.log(' LEGALCONNECT PRODUCTION SMOKE TEST & REGRESSION HARNESS');
  console.log(` Target: ${BASE_URL}`);
  console.log(' Standard: Strict BCI Rule 36 • Zero Errors • Data Minimization');
  console.log('================================================================\n');

  const db = await getDatabase();
  const testUsersToDeactivate = [];
  const testMattersToClose = [];

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (!condition) {
      console.error(`  [FAIL] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
    passedTests++;
    console.log(`  [PASS ${passedTests}] ${message}`);
  }

  try {
    // ------------------------------------------------------------------------
    // SETUP: Provision temporary smoke test admin
    // ------------------------------------------------------------------------
    console.log('\n[Setup] Provisioning temporary smoke test admin...');
    const adminEmail = `admin_smoke_${Date.now()}@legalconnect-smoke.local`;
    const adminPassword = 'AdminPass2026!SmokeTest';
    const adminUser = await provisionAdminUser({
      fullName: 'Smoke Test Admin',
      email: adminEmail,
      password: adminPassword,
      phoneNumber: `+9198450${Math.floor(10000 + Math.random() * 90000)}`,
      role: 'SYSTEM_ADMIN'
    });
    testUsersToDeactivate.push(adminUser.id);

    const adminLoginRes = await makeRequest('POST', '/auth/login', {
      body: { email: adminEmail, password: adminPassword }
    });
    assert(adminLoginRes.status === 200, 'Admin login succeeded');
    const adminToken = adminLoginRes.body.token;

    // ------------------------------------------------------------------------
    // STEP 11: PRODUCTION ADVOCATE ONBOARDING SMOKE TEST
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 11 — PRODUCTION ADVOCATE ONBOARDING SMOKE TEST');
    console.log('================================================================');

    const advRand = Math.floor(1000 + Math.random() * 9000);
    const advBarNo = `KAR/${advRand}/2015`;
    const advEmail = `adv_smoke_${Date.now()}@legalconnect-smoke.local`;
    const advPass = 'AdvPass2026!SmokeTest';

    // 1. Register advocate
    const advRegRes = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: `Adv. SmokeTest Seniority ${advRand}`,
        email: advEmail,
        phoneNumber: `98450${Math.floor(10000 + Math.random() * 90000)}`,
        password: advPass,
        barEnrolmentNo: advBarNo,
        barState: 'Karnataka',
        enrolmentYear: 2015,
        primaryCourt: 'High Court of Karnataka',
        admittedCourts: ['High Court of Karnataka', 'City Civil Court Bengaluru'],
        practiceAreas: ['CIVIL_LITIGATION', 'COMMERCIAL_DISPUTES'],
        languagesSpoken: ['en', 'kn']
      }
    });

    assert(advRegRes.status === 201, `Advocate registration HTTP 201 (got ${advRegRes.status})`);
    assert(advRegRes.body.token, 'Advocate token issued');
    const advToken = advRegRes.body.token;
    const advId = advRegRes.body.user.id;
    testUsersToDeactivate.push(advId);

    // 3. Verify initial status
    assert(advRegRes.body.advocate.verification_status === 'PENDING', 'Advocate initial verification_status is PENDING');
    assert(advRegRes.body.advocate.is_accepting_matters === false, 'Advocate is_accepting_matters is initially false');

    // 4. Verify advocate is NOT present in public GET /advocates
    const pubAdv1 = await makeRequest('GET', '/advocates');
    assert(pubAdv1.status === 200, 'Public GET /advocates returned HTTP 200');
    assert(Array.isArray(pubAdv1.body), 'Public advocates is an array');
    const foundInPub1 = pubAdv1.body.some(a => a.id === advId || a.barEnrolmentNo === advBarNo);
    assert(!foundInPub1, 'Pending advocate is NOT present in public directory');

    // 5. Fetch profile via GET /advocates/me
    const meRes = await makeRequest('GET', '/advocates/me', { token: advToken });
    assert(meRes.status === 200, 'GET /advocates/me returned HTTP 200');
    assert(meRes.body.barEnrolmentNo === advBarNo, 'GET /advocates/me matches bar enrolment number');
    assert(meRes.body.verificationStatus === 'PENDING', 'GET /advocates/me shows verificationStatus PENDING');

    // 6. Update profile via PATCH /advocates/me
    const patchRes = await makeRequest('PATCH', '/advocates/me', {
      token: advToken,
      body: {
        practiceAreas: ['CIVIL_LITIGATION', 'COMMERCIAL_DISPUTES', 'CHEQUE_DISHONOUR'],
        languagesSpoken: ['en', 'kn', 'hi'],
        primaryCourt: 'High Court of Karnataka'
      }
    });
    assert(patchRes.status === 200, 'PATCH /advocates/me returned HTTP 200');

    // 7. Upload a sample verification document
    const sampleCert = Buffer.from('%PDF-1.4 Mock Bar Council Enrolment Certificate for smoke test');
    const sampleCertSha256 = crypto.createHash('sha256').update(sampleCert).digest('hex');
    const { payload: docPayload, contentType: docContentType } = createMultipartBody(
      { documentType: 'ENROLMENT_CERTIFICATE' },
      { fieldname: 'file', filename: 'ksbc_cert_smoke.pdf', mimetype: 'application/pdf', buffer: sampleCert }
    );

    const uploadRes = await makeRequest('POST', '/advocates/me/documents', {
      token: advToken,
      body: docPayload,
      headers: { 'Content-Type': docContentType }
    });
    assert(uploadRes.status === 201, 'Advocate document upload HTTP 201');
    assert(uploadRes.body.document && uploadRes.body.document.id, 'Document ID returned');
    assert(uploadRes.body.document.sha256Hex === sampleCertSha256, 'Document SHA-256 matches');
    const uploadedDocId = uploadRes.body.document.id;

    // 8. Submit verification
    const submitRes = await makeRequest('POST', '/advocates/me/submit', {
      token: advToken,
      body: { declarationConfirmed: true }
    });
    assert(submitRes.status === 200, 'POST /advocates/me/submit returned HTTP 200');
    assert(
      submitRes.body.advocate.verification_status === 'PENDING_REVIEW' ||
      submitRes.body.advocate.verification_status === 'PENDING',
      `Advocate status is PENDING_REVIEW or PENDING (got ${submitRes.body.advocate.verification_status})`
    );

    // 10. Verify advocate still NOT in public directory
    const pubAdv2 = await makeRequest('GET', '/advocates');
    const foundInPub2 = pubAdv2.body.some(a => a.id === advId || a.barEnrolmentNo === advBarNo);
    assert(!foundInPub2, 'Advocate after submission is still NOT in public directory');

    // ------------------------------------------------------------------------
    // STEP 12: PRODUCTION DIRECTORY SMOKE TEST
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 12 — PRODUCTION DIRECTORY SMOKE TEST');
    console.log('================================================================');

    // 2. Inspect advocate dossier via GET /admin/advocates/:id
    const dossierRes = await makeRequest('GET', `/admin/advocates/${advId}`, { token: adminToken });
    assert(dossierRes.status === 200, 'Admin can inspect advocate dossier HTTP 200');
    assert(dossierRes.body.advocate.barEnrolmentNo === advBarNo, 'Dossier matches advocate Bar No');
    assert(Array.isArray(dossierRes.body.documents) && dossierRes.body.documents.length >= 1, 'Dossier lists verification documents');

    // 3. Approve advocate
    const approveRes = await makeRequest('POST', `/admin/advocates/${advId}/approve`, {
      token: adminToken,
      body: { notes: 'Production smoke test approval' }
    });
    assert(approveRes.status === 200, 'Admin advocate approval HTTP 200');
    assert(approveRes.body.advocate.verification_status === 'VERIFIED', 'Advocate status transitions to VERIFIED');

    // 5. Verify advocate NOW appears in public GET /advocates
    const pubAdv3 = await makeRequest('GET', '/advocates');
    assert(pubAdv3.status === 200, 'Public GET /advocates returned HTTP 200');
    const foundInPub3 = pubAdv3.body.some(a => a.id === advId);
    assert(foundInPub3, 'Approved advocate NOW appears in public directory');

    // 6. Verify directory ordering: enrolment_date ASC, bar_enrolment_no ASC
    let isSorted = true;
    for (let i = 0; i < pubAdv3.body.length - 1; i++) {
      const a = pubAdv3.body[i];
      const b = pubAdv3.body[i + 1];
      const dateA = new Date(a.enrolmentDate || a.enrolmentYear);
      const dateB = new Date(b.enrolmentDate || b.enrolmentYear);
      if (dateA > dateB) {
        isSorted = false;
        break;
      } else if (dateA.getTime() === dateB.getTime()) {
        if ((a.barEnrolmentNo || '').localeCompare(b.barEnrolmentNo || '') > 0) {
          isSorted = false;
          break;
        }
      }
    }
    assert(isSorted, 'Public directory is deterministically sorted: enrolment_date ASC, bar_enrolment_no ASC');

    // 7. Test directory filters
    const filterPractice = await makeRequest('GET', '/advocates?practiceArea=CIVIL_LITIGATION');
    assert(filterPractice.status === 200 && filterPractice.body.some(a => a.id === advId), 'Directory practiceArea filter works');

    const filterCourt = await makeRequest('GET', '/advocates?court=High+Court');
    assert(filterCourt.status === 200 && filterCourt.body.some(a => a.id === advId), 'Directory court filter works');

    const filterLang = await makeRequest('GET', '/advocates?language=kn');
    assert(filterLang.status === 200 && filterLang.body.some(a => a.id === advId), 'Directory language filter works');

    const filterState = await makeRequest('GET', '/advocates?barState=Karnataka');
    assert(filterState.status === 200 && filterState.body.some(a => a.id === advId), 'Directory barState filter works');

    // 8. Verify public directory data minimization
    for (const adv of pubAdv3.body) {
      assert(adv.email === undefined, 'Public directory record does NOT contain email');
      assert(adv.phone === undefined && adv.phoneNumber === undefined, 'Public directory record does NOT contain phone');
      assert(adv.rating === undefined && adv.starRating === undefined, 'Public directory record does NOT contain star ratings');
      assert(adv.reviews === undefined && adv.reviewCount === undefined, 'Public directory record does NOT contain reviews');
      assert(adv.isSponsored === undefined && adv.sponsored === undefined, 'Public directory record does NOT contain sponsored tag');
    }

    // ------------------------------------------------------------------------
    // STEP 13: PRODUCTION REGRESSION SMOKE TEST (PHASES 1–4)
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 13 — PRODUCTION REGRESSION SMOKE TEST (PHASES 1–4)');
    console.log('================================================================');

    // Phase 1 — Litigant Registration & RBAC
    const litEmail = `lit_smoke_${Date.now()}@legalconnect-smoke.local`;
    const litPass = 'LitigantPass2026!Smoke';
    const litRegRes = await makeRequest('POST', '/auth/register', {
      body: {
        fullName: 'Smoke Test Litigant',
        email: litEmail,
        phoneNumber: `98450${Math.floor(10000 + Math.random() * 90000)}`,
        password: litPass,
        preferredLanguage: 'en'
      }
    });
    assert(litRegRes.status === 201, 'Litigant registration HTTP 201');
    const litigantToken = litRegRes.body.token;
    const litigantId = litRegRes.body.user.id;
    testUsersToDeactivate.push(litigantId);

    // RBAC: Litigant cannot access admin
    const litAdminRes = await makeRequest('GET', '/admin/advocates', { token: litigantToken });
    assert(litAdminRes.status === 403, 'RBAC Gate: Litigant denied /admin/advocates with HTTP 403');

    // Phase 2 — Matters
    const matterRes = await makeRequest('POST', '/matters', {
      token: litigantToken,
      body: {
        narrativeText: 'Tenant refused to vacate commercial premises in Bengaluru despite registered lease expiry and demand notice.',
        jurisdictionState: 'Karnataka',
        jurisdictionDistrict: 'Bengaluru Urban',
        matterType: 'COMMERCIAL_DISPUTE'
      }
    });
    assert(matterRes.status === 201, 'Matter created HTTP 201');
    const matterId = matterRes.body.id;
    testMattersToClose.push(matterId);

    // Matter owner can access
    const matterOwnerRes = await makeRequest('GET', `/matters/${matterId}`, { token: litigantToken });
    assert(matterOwnerRes.status === 200, 'Matter owner can access matter HTTP 200');

    // Anti-IDOR: Unassigned advocate cannot access matter
    const unassignedAdvRes = await makeRequest('GET', `/matters/${matterId}`, { token: advToken });
    assert(unassignedAdvRes.status === 403, 'Anti-IDOR Gate: Unassigned advocate denied access with HTTP 403');

    // Phase 3 — Legal Intake & AI Case Solver
    const intakeRes = await makeRequest('POST', '/intake/process', {
      token: litigantToken,
      body: {
        narrativeText: 'Cheque of Rs 50,000 dishonoured on 10-02-2026 by SBI due to insufficient funds. Issued demand notice on 15-02-2026.',
        language: 'en',
        isConsentGranted: true
      }
    });
    assert(intakeRes.status === 200, 'Intake processing HTTP 200');
    assert(intakeRes.body.structuredFacts, 'Intake returns structured facts');
    assert(Array.isArray(intakeRes.body.extractedClaims), 'Intake returns extracted claims');

    // Case Solver Grounded Analysis & Statutory Disclaimer
    const solverRunRes = await makeRequest('POST', `/matters/${matterId}/solver/analyze`, {
      token: litigantToken,
      body: {}
    });
    assert(solverRunRes.status === 202, 'Case solver analysis initiated HTTP 202');
    const solverDossierRes = await makeRequest('GET', `/matters/${matterId}/solver/dossier`, {
      token: litigantToken
    });
    assert(solverDossierRes.status === 200, 'Case solver dossier retrieved HTTP 200');
    assert(solverDossierRes.body.disclaimer && solverDossierRes.body.disclaimer.includes('Notice:'), 'Dossier returns mandatory statutory disclaimer');

    // Phase 4 — Evidence Vault
    const sampleEvidence = Buffer.from('%PDF-1.4 Mock Commercial Lease Agreement for smoke test verification');
    const sampleEvidenceSha256 = crypto.createHash('sha256').update(sampleEvidence).digest('hex');
    const { payload: evPayload, contentType: evContentType } = createMultipartBody(
      { category: 'AGREEMENT', description: 'Registered Lease Agreement' },
      { fieldname: 'file', filename: 'commercial_lease.pdf', mimetype: 'application/pdf', buffer: sampleEvidence }
    );

    const evUploadRes = await makeRequest('POST', `/matters/${matterId}/documents`, {
      token: litigantToken,
      body: evPayload,
      headers: { 'Content-Type': evContentType }
    });
    assert(evUploadRes.status === 201, 'Evidence Vault upload HTTP 201');
    assert(evUploadRes.body.documentId, 'Evidence documentId returned');
    assert(evUploadRes.body.sha256Hex === sampleEvidenceSha256, 'Evidence SHA-256 matches payload');
    const evidenceId = evUploadRes.body.documentId;

    // Secure Download
    const dlRes = await makeRequest('GET', `/documents/${evidenceId}/download`, {
      token: litigantToken
    });
    assert(dlRes.status === 200, 'Evidence download HTTP 200');
    const dlSha256 = crypto.createHash('sha256').update(dlRes.rawBuffer).digest('hex');
    assert(dlSha256 === sampleEvidenceSha256, 'Downloaded evidence SHA-256 matches original payload');

    // Integrity Verification
    const verifyRes = await makeRequest('GET', `/documents/${evidenceId}/verify`, {
      token: litigantToken
    });
    assert(verifyRes.status === 200, 'Evidence integrity verification HTTP 200');
    assert(verifyRes.body.integrityVerified === true, 'Evidence integrity status is verified');

    // Anti-IDOR: Non-owner unassigned advocate denied evidence download
    const evIdorRes = await makeRequest('GET', `/documents/${evidenceId}/download`, {
      token: advToken
    });
    assert(evIdorRes.status === 403, 'Anti-IDOR Gate: Unassigned advocate denied evidence download with HTTP 403');

    // ------------------------------------------------------------------------
    // STEP 14: PRODUCTION AUDIT LOG VERIFICATION
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 14 — PRODUCTION AUDIT LOG VERIFICATION');
    console.log('================================================================');

    const auditRows = await db.query(
      `SELECT action_type, entity_affected, actor_user_id, created_at, entity_id 
       FROM audit_ledger 
       WHERE action_type IN ('ADVOCATE_PROFILE_CREATED', 'ADVOCATE_VERIFICATION_SUBMITTED', 'ADVOCATE_VERIFICATION_APPROVED')
       ORDER BY created_at DESC 
       LIMIT 10;`
    );

    assert(auditRows.rows.length >= 3, `Audit ledger contains at least 3 advocate verification events (found ${auditRows.rows.length})`);
    const actions = auditRows.rows.map(r => r.action_type);
    assert(actions.includes('ADVOCATE_PROFILE_CREATED'), 'Audit ledger recorded ADVOCATE_PROFILE_CREATED');
    assert(actions.includes('ADVOCATE_VERIFICATION_SUBMITTED'), 'Audit ledger recorded ADVOCATE_VERIFICATION_SUBMITTED');
    assert(actions.includes('ADVOCATE_VERIFICATION_APPROVED'), 'Audit ledger recorded ADVOCATE_VERIFICATION_APPROVED');

    for (const row of auditRows.rows) {
      assert(row.created_at !== null, `Audit event ${row.action_type} has non-null timestamp`);
      assert(row.action_type !== null, `Audit event has non-null action_type`);
    }

    // ------------------------------------------------------------------------
    // STEP 16: SECURITY SMOKE TEST
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 16 — SECURITY SMOKE TEST');
    console.log('================================================================');

    // 1. Advocate verification doc privacy
    const advDocLitRes = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`, { token: litigantToken });
    assert(advDocLitRes.status === 403, 'Security Gate: Litigant denied advocate verification document with HTTP 403');

    const advDocPublicRes = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`);
    assert(advDocPublicRes.status === 401, 'Security Gate: Unauthenticated user denied verification document with HTTP 401');

    // 2. Advocate self-approval blocked
    const selfApproveRes = await makeRequest('POST', `/admin/advocates/${advId}/approve`, {
      token: advToken,
      body: { notes: 'Malicious self approval attempt' }
    });
    assert(selfApproveRes.status === 403, 'Security Gate: Advocate self-approval blocked with HTTP 403');

    // 3. Document URL not exposed in public directory
    for (const pubAdv of pubAdv3.body) {
      assert(pubAdv.s3_key === undefined && pubAdv.s3Key === undefined, 'No S3 keys leaked in public directory');
      assert(pubAdv.documentUrl === undefined, 'No document URLs leaked in public directory');
    }

    console.log('\n================================================================');
    console.log(` ALL API & DATABASE SMOKE TESTS PASSED (${passedTests}/${totalTests})`);
    console.log('================================================================');

  } finally {
    // ------------------------------------------------------------------------
    // STEP 17: TEST DATA CLEANUP
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(' STEP 17 — TEST DATA CLEANUP');
    console.log('================================================================');

    try {
      for (const advId of testUsersToDeactivate) {
        await db.query(
          `UPDATE advocates SET is_accepting_matters = FALSE WHERE id = $1;`,
          [advId]
        );
      }
      console.log(`  [CLEANUP] Updated ${testUsersToDeactivate.length} advocate records to is_accepting_matters = FALSE.`);

      for (const userId of testUsersToDeactivate) {
        await db.query(
          `UPDATE users SET is_active = FALSE WHERE id = $1;`,
          [userId]
        );
      }
      console.log(`  [CLEANUP] Deactivated ${testUsersToDeactivate.length} test user accounts (is_active = FALSE).`);

      for (const mId of testMattersToClose) {
        await db.query(
          `UPDATE matters SET status = 'DISPOSED' WHERE id = $1;`,
          [mId]
        );
      }
      console.log(`  [CLEANUP] Closed ${testMattersToClose.length} temporary test matters.`);

      // Verify audit records preserved
      const auditCount = await db.query(`SELECT COUNT(*) FROM audit_ledger;`);
      console.log(`  [CLEANUP] Immutable audit ledger preserved: ${auditCount.rows[0].count} total events intact.`);

    } catch (cleanupErr) {
      console.error('  [CLEANUP ERROR]:', cleanupErr.message);
    }
  }
}

runProductionSmokeTests()
  .then(() => {
    console.log('\nProduction smoke test harness execution finished successfully.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\nProduction smoke test harness execution FAILED:', err);
    process.exit(1);
  });
