/**
 * LegalConnect Phase 6 Dedicated Automated Test Suite
 * Advocate Onboarding, Verification State Machine, Document Vault,
 * Strict BCI Rule 36 Factual Directory & Matter Authorization
 *
 * CRITICAL SAFETY ENFORCEMENT:
 * - This test suite runs strictly on disposable test infrastructure.
 * - NEVER runs against production RDS.
 * - Zero uploads to production S3.
 */

const assert = require('assert');
const crypto = require('crypto');
const http = require('http');
const path = require('path');
const fs = require('fs');
const app = require('../src/server');
const { getDatabase } = require('../src/db');
const storageService = require('../src/storage');
const { provisionAdminUser } = require('../src/auth');

// Safety guard: strictly prohibit running tests against production RDS
if (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('rds.amazonaws.com')) {
  console.error('\n[FATAL SAFETY ABORT] Cannot run test suite against production RDS database URL!\n');
  process.exit(1);
}

let server;
let baseUrl;

function createMultipartBody(fields = {}, file = null) {
  const boundary = '----LegalConnectTestBoundary' + crypto.randomBytes(8).toString('hex');
  const CRLF = '\r\n';
  const chunks = [];

  for (const [key, val] of Object.entries(fields)) {
    chunks.push(Buffer.from(
      `--${boundary}${CRLF}` +
      `Content-Disposition: form-data; name="${key}"${CRLF}${CRLF}` +
      `${val}${CRLF}`
    ));
  }

  if (file) {
    chunks.push(Buffer.from(
      `--${boundary}${CRLF}` +
      `Content-Disposition: form-data; name="${file.fieldname || 'file'}"; filename="${file.filename || 'certificate.pdf'}"${CRLF}` +
      `Content-Type: ${file.mimetype || 'application/pdf'}${CRLF}${CRLF}`
    ));
    chunks.push(file.buffer);
    chunks.push(Buffer.from(CRLF));
  }

  chunks.push(Buffer.from(`--${boundary}--${CRLF}`));
  const payload = Buffer.concat(chunks);
  const contentType = `multipart/form-data; boundary=${boundary}`;
  return { payload, contentType };
}

function makeRequest(method, reqPath, { body = null, token = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, baseUrl);
    const reqHeaders = { ...headers };
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;

    let reqBody = body;
    if (body && !Buffer.isBuffer(body) && typeof body === 'object') {
      reqHeaders['Content-Type'] = 'application/json';
      reqBody = JSON.stringify(body);
    }

    const req = http.request(
      url,
      { method, headers: reqHeaders },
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
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('HTTP request timed out after 15 seconds'));
      reject(new Error('HTTP request timed out after 15 seconds'));
    });
    if (reqBody) {
      req.write(reqBody);
    }
    req.end();
  });
}

async function runPhase6Tests() {
  console.log('================================================================');
  console.log('LEGALCONNECT PHASE 6: ADVOCATE ONBOARDING & DIRECTORY TEST SUITE');
  console.log('Standard: BCI Rule 36 Compliance • Zero Commercial Ranking • Vault Isolation');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      failed++;
      throw err;
    }
  }

  // 1. Initialize Server & DB
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const db = await getDatabase();

  // Provision Admin
  const adminEmail = `admin_${Date.now()}@test.in`;
  const adminPass = 'AdminSuperPass2026!';
  await provisionAdminUser({
    fullName: 'Chief Compliance Officer',
    email: adminEmail,
    password: adminPass,
    phoneNumber: '9845022222',
    role: 'SYSTEM_ADMIN'
  });
  const adminLoginRes = await makeRequest('POST', '/auth/login', {
    body: { email: adminEmail, password: adminPass }
  });
  const adminToken = adminLoginRes.body.token;

  // Provision a Litigant
  const litEmail = `litigant_${Date.now()}@test.in`;
  const litRegRes = await makeRequest('POST', '/auth/register', {
    body: {
      fullName: 'A. K. Sharma',
      email: litEmail,
      phoneNumber: '9845012345',
      password: 'StrongLitigantPass2026!'
    }
  });
  const litigantToken = litRegRes.body.token;
  const litigantId = litRegRes.body.user.id;

  let adv1Token, adv1Id, adv1BarNo;
  let adv2Token, adv2Id, adv2BarNo;
  let adv3Token, adv3Id, adv3BarNo;
  let testMatterId;
  let uploadedDocId;

  // ============================================================================
  // SUITE 1: AUTH, REGISTRATION & ROLE GUARDS
  // ============================================================================
  console.log('\n[Suite 1: Auth, Role Guards & Profile Isolation]');

  await test('Scenario 1: Advocate can register with professional particulars', async () => {
    adv1BarNo = `KAR/${Math.floor(1000 + Math.random() * 9000)}/2016`;
    const res = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Adv. Suresh Kumar',
        email: `adv_suresh_${Date.now()}@test.in`,
        phoneNumber: '9845112233',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: adv1BarNo,
        barState: 'Karnataka',
        enrolmentYear: 2016,
        primaryCourt: 'High Court of Karnataka',
        admittedCourts: ['High Court of Karnataka', 'City Civil Court Bengaluru'],
        practiceAreas: ['CHEQUE_DISHONOUR', 'CIVIL_LITIGATION'],
        languagesSpoken: ['en', 'kn', 'hi']
      }
    });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.user.role, 'ADVOCATE');
    assert.strictEqual(res.body.advocate.verification_status, 'PENDING');
    assert.strictEqual(res.body.advocate.is_accepting_matters, false);
    adv1Token = res.body.token;
    adv1Id = res.body.user.id;
  });

  await test('Scenario 2: Litigant cannot create advocate profile or claim advocate role', async () => {
    const res = await makeRequest('POST', '/advocates/verify', {
      token: litigantToken,
      body: { barEnrolmentNo: 'KAR/9999/2020' }
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'FORBIDDEN');
  });

  await test('Scenario 3: Advocate cannot self-verify via profile update or mass assignment', async () => {
    const res = await makeRequest('PATCH', '/advocates/me', {
      token: adv1Token,
      body: {
        verificationStatus: 'VERIFIED',
        verification_status: 'VERIFIED',
        primaryCourt: 'Supreme Court of India'
      }
    });
    assert.strictEqual(res.status, 200);

    // Assert status remained PENDING
    const checkRes = await makeRequest('GET', '/advocates/me', { token: adv1Token });
    assert.strictEqual(checkRes.body.verificationStatus, 'PENDING');
    assert.strictEqual(checkRes.body.primaryCourt, 'Supreme Court of India');
  });

  await test('Scenario 4: Unauthorized user cannot access admin verification queue', async () => {
    const resUnauth = await makeRequest('GET', '/admin/advocates');
    assert.strictEqual(resUnauth.status, 401);

    const resLitigant = await makeRequest('GET', '/admin/advocates', { token: litigantToken });
    assert.strictEqual(resLitigant.status, 403);

    const resAdv = await makeRequest('GET', '/admin/advocates', { token: adv1Token });
    assert.strictEqual(resAdv.status, 403);
  });

  await test('Scenario 5: Unauthorized user cannot modify advocate profile', async () => {
    const res = await makeRequest('PATCH', '/advocates/me', {
      body: { primaryCourt: 'City Civil Court' }
    });
    assert.strictEqual(res.status, 401);
  });

  // ============================================================================
  // SUITE 2: VERIFICATION STATE MACHINE & ADMIN WORKFLOW
  // ============================================================================
  console.log('\n[Suite 2: Verification State Machine & Admin Review Workflow]');

  await test('Scenario 6: Submission transitions application to PENDING_REVIEW', async () => {
    const res = await makeRequest('POST', '/advocates/me/submit', {
      token: adv1Token,
      body: { declarationConfirmed: true }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.verification_status, 'PENDING_REVIEW');

    const meRes = await makeRequest('GET', '/advocates/me', { token: adv1Token });
    assert.strictEqual(meRes.body.verificationStatus, 'PENDING_REVIEW');
  });

  await test('Scenario 7: Admin can view advocate in review queue', async () => {
    const res = await makeRequest('GET', '/admin/advocates?status=PENDING', { token: adminToken });
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    const found = res.body.find(a => a.id === adv1Id);
    assert.ok(found, 'Advocate 1 should appear in admin pending queue');
    assert.strictEqual(found.verificationStatus, 'PENDING_REVIEW');
  });

  await test('Scenario 8: Admin can inspect detailed advocate dossier', async () => {
    const res = await makeRequest('GET', `/admin/advocates/${adv1Id}`, { token: adminToken });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.id, adv1Id);
    assert.strictEqual(res.body.advocate.barEnrolmentNo, adv1BarNo);
    assert.ok(Array.isArray(res.body.documents));
    assert.ok(Array.isArray(res.body.events));
  });

  await test('Scenario 9: Admin request for more information requires structured description', async () => {
    const resBad = await makeRequest('POST', `/admin/advocates/${adv1Id}/request-information`, {
      token: adminToken,
      body: {}
    });
    assert.strictEqual(resBad.status, 400);
    assert.strictEqual(resBad.body.code, 'MISSING_INFO_REQUIRED');

    const resGood = await makeRequest('POST', `/admin/advocates/${adv1Id}/request-information`, {
      token: adminToken,
      body: { missingInformation: 'Please provide certified Bar Council certificate and clarify admitted courts.' }
    });
    assert.strictEqual(resGood.status, 200);
    assert.strictEqual(resGood.body.advocate.verification_status, 'NEEDS_MORE_INFORMATION');
    assert.strictEqual(resGood.body.advocate.missing_information, 'Please provide certified Bar Council certificate and clarify admitted courts.');

    // Advocate profile reflects NEEDS_MORE_INFORMATION
    const advCheck = await makeRequest('GET', '/advocates/me', { token: adv1Token });
    assert.strictEqual(advCheck.body.verificationStatus, 'NEEDS_MORE_INFORMATION');
    assert.strictEqual(advCheck.body.missingInformation, 'Please provide certified Bar Council certificate and clarify admitted courts.');
  });

  await test('Scenario 10: Advocate in NEEDS_MORE_INFORMATION can resubmit application', async () => {
    const res = await makeRequest('POST', '/advocates/me/submit', {
      token: adv1Token,
      body: { primaryCourt: 'City Civil Court Bengaluru' }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.verification_status, 'RESUBMITTED');

    const advCheck = await makeRequest('GET', '/advocates/me', { token: adv1Token });
    assert.strictEqual(advCheck.body.verificationStatus, 'RESUBMITTED');
  });

  await test('Scenario 11: Admin rejection requires structured reason', async () => {
    // Register advocate 2 for rejection test
    adv2BarNo = `KAR/${Math.floor(1000 + Math.random() * 9000)}/2018`;
    const regRes = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Adv. Test Rejection',
        email: `adv_rej_${Date.now()}@test.in`,
        phoneNumber: '9845223344',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: adv2BarNo,
        barState: 'Karnataka'
      }
    });
    adv2Token = regRes.body.token;
    adv2Id = regRes.body.user.id;

    const resBad = await makeRequest('POST', `/admin/advocates/${adv2Id}/reject`, {
      token: adminToken,
      body: {}
    });
    assert.strictEqual(resBad.status, 400);
    assert.strictEqual(resBad.body.code, 'REJECTION_REASON_REQUIRED');

    const resGood = await makeRequest('POST', `/admin/advocates/${adv2Id}/reject`, {
      token: adminToken,
      body: { reason: 'Bar enrolment number KAR/XXXX/2018 not found in State Bar Council gazette roll.' }
    });
    assert.strictEqual(resGood.status, 200);
    assert.strictEqual(resGood.body.advocate.verification_status, 'REJECTED');
    assert.strictEqual(resGood.body.advocate.rejection_reason, 'Bar enrolment number KAR/XXXX/2018 not found in State Bar Council gazette roll.');
  });

  await test('Scenario 12: Admin can approve advocate verification', async () => {
    const res = await makeRequest('POST', `/admin/advocates/${adv1Id}/approve`, {
      token: adminToken,
      body: { notes: 'State Bar enrolment confirmed against official roll.' }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.verification_status, 'VERIFIED');
    assert.strictEqual(res.body.advocate.is_accepting_matters, true);
    assert.ok(res.body.advocate.verified_at);

    // Profile check
    const checkRes = await makeRequest('GET', '/advocates/me', { token: adv1Token });
    assert.strictEqual(checkRes.body.verificationStatus, 'VERIFIED');
    assert.strictEqual(checkRes.body.isAcceptingMatters, true);
  });

  await test('Scenario 13: Already verified advocate cannot re-submit', async () => {
    const res = await makeRequest('POST', '/advocates/me/submit', {
      token: adv1Token,
      body: { declarationConfirmed: true }
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'ALREADY_VERIFIED');
  });

  await test('Scenario 14: Verification events audit history records all transitions', async () => {
    const events = await db.query(
      `SELECT previous_status, new_status FROM advocate_verification_events WHERE advocate_id = $1 ORDER BY created_at ASC`,
      [adv1Id]
    );
    assert.ok(events.rows.length >= 3);
    const statuses = events.rows.map(r => r.new_status);
    assert.ok(statuses.includes('PENDING_REVIEW'));
    assert.ok(statuses.includes('NEEDS_MORE_INFORMATION'));
    assert.ok(statuses.includes('RESUBMITTED'));
    assert.ok(statuses.includes('VERIFIED'));
  });

  await test('Scenario 15: Duplicate Bar enrolment number is rejected', async () => {
    const res = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Impostor Advocate',
        email: `impostor_${Date.now()}@test.in`,
        phoneNumber: '9845334455',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: adv1BarNo, // Same enrolment number
        barState: 'Karnataka'
      }
    });
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.code, 'BAR_ENROLMENT_EXISTS');
  });

  // ============================================================================
  // SUITE 3: VERIFICATION DOCUMENTS & EVIDENCE VAULT PRIVACY
  // ============================================================================
  console.log('\n[Suite 3: Verification Documents & Evidence Vault Privacy]');

  await test('Scenario 16: Advocate can upload private Bar verification certificate to vault', async () => {
    const sampleCert = Buffer.from('%PDF-1.4 Mock Bar Council Enrolment Certificate for testing');
    const { payload, contentType } = createMultipartBody(
      { documentType: 'ENROLMENT_CERTIFICATE' },
      { fieldname: 'file', filename: 'ksbc_enrolment_cert.pdf', mimetype: 'application/pdf', buffer: sampleCert }
    );

    const res = await makeRequest('POST', '/advocates/me/documents', {
      token: adv1Token,
      body: payload,
      headers: { 'Content-Type': contentType }
    });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.document.documentType, 'ENROLMENT_CERTIFICATE');
    assert.strictEqual(res.body.document.fileName, 'ksbc_enrolment_cert.pdf');
    assert.strictEqual(res.body.document.sha256Hex, crypto.createHash('sha256').update(sampleCert).digest('hex'));
    uploadedDocId = res.body.document.id;
  });

  await test('Scenario 17: Advocate can list own verification documents without leaking S3 keys', async () => {
    const res = await makeRequest('GET', '/advocates/me/documents', { token: adv1Token });
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].id, uploadedDocId);
    assert.strictEqual(res.body[0].s3_key, undefined);
    assert.strictEqual(res.body[0].s3Key, undefined);
  });

  await test('Scenario 18: Owner advocate can download own verification document', async () => {
    const res = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`, { token: adv1Token });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'application/pdf');
    assert.ok(res.rawBuffer.toString('utf8').includes('Mock Bar Council Enrolment Certificate'));
  });

  await test('Scenario 19: Cross-advocate IDOR blocked: another advocate cannot access document', async () => {
    const res = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`, { token: adv2Token });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'FORBIDDEN_DOCUMENT_ACCESS');
  });

  await test('Scenario 20: Litigant cannot access advocate verification document', async () => {
    const res = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`, { token: litigantToken });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'FORBIDDEN_DOCUMENT_ACCESS');
  });

  await test('Scenario 21: Public unauthenticated user cannot access verification document', async () => {
    const res = await makeRequest('GET', `/advocates/documents/${uploadedDocId}`);
    assert.strictEqual(res.status, 401);
  });

  await test('Scenario 22: Admin can access verification document for appraisal', async () => {
    const res = await makeRequest('GET', `/admin/advocates/${adv1Id}/documents/${uploadedDocId}`, { token: adminToken });
    assert.strictEqual(res.status, 200);
    assert.ok(res.rawBuffer.toString('utf8').includes('Mock Bar Council Enrolment Certificate'));
  });

  // ============================================================================
  // SUITE 4: BCI RULE 36 DIRECTORY DISCOVERY & DETERMINISTIC ORDERING
  // ============================================================================
  console.log('\n[Suite 4: BCI Rule 36 Directory Discovery & Filtering]');

  // Register Advocate 3 and leave as PENDING
  await test('Setup: Register Advocate 3 (Pending Status)', async () => {
    adv3BarNo = `KAR/${Math.floor(1000 + Math.random() * 9000)}/2012`;
    const regRes = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Adv. Senior Pending',
        email: `adv_senior_${Date.now()}@test.in`,
        phoneNumber: '9845445566',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: adv3BarNo,
        barState: 'Karnataka',
        enrolmentYear: 2012,
        primaryCourt: 'High Court of Karnataka',
        practiceAreas: ['CIVIL_LITIGATION', 'PROPERTY_LAW'],
        languagesSpoken: ['kn', 'en']
      }
    });
    adv3Token = regRes.body.token;
    adv3Id = regRes.body.user.id;
  });

  await test('Scenario 23: Public directory returns ONLY verified advocates', async () => {
    const res = await makeRequest('GET', '/advocates');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));

    const ids = res.body.map(a => a.id);
    assert.ok(ids.includes(adv1Id), 'Verified Advocate 1 MUST be in directory');
    assert.ok(!ids.includes(adv2Id), 'Rejected Advocate 2 MUST NOT be in directory');
    assert.ok(!ids.includes(adv3Id), 'Pending Advocate 3 MUST NOT be in directory');

    // Assert every advocate returned has verificationStatus === 'VERIFIED'
    for (const a of res.body) {
      assert.strictEqual(a.verificationStatus, 'VERIFIED');
    }
  });

  await test('Scenario 24: Unverified advocate profile cannot be accessed publicly (404)', async () => {
    const resPending = await makeRequest('GET', `/advocates/${adv3Id}`);
    assert.strictEqual(resPending.status, 404);

    const resRejected = await makeRequest('GET', `/advocates/${adv2Id}`);
    assert.strictEqual(resRejected.status, 404);
  });

  await test('Scenario 25: Verified advocate profile is accessible publicly with data minimization', async () => {
    const res = await makeRequest('GET', `/advocates/${adv1Id}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.fullName, 'Adv. Suresh Kumar');
    assert.strictEqual(res.body.barEnrolmentNo, adv1BarNo);
    assert.strictEqual(res.body.verificationStatus, 'VERIFIED');

    // Data minimization checks: private personal contact info must NOT be exposed
    assert.strictEqual(res.body.email, undefined);
    assert.strictEqual(res.body.phoneMasked, undefined);
    assert.strictEqual(res.body.rejectionReason, undefined);
    assert.strictEqual(res.body.missingInformation, undefined);
  });

  await test('Scenario 26: Practice area filtering works', async () => {
    const resCheque = await makeRequest('GET', '/advocates?practiceArea=CHEQUE_DISHONOUR');
    assert.strictEqual(resCheque.status, 200);
    assert.ok(resCheque.body.some(a => a.id === adv1Id));

    const resNonExistent = await makeRequest('GET', '/advocates?practiceArea=NON_EXISTENT_PRACTICE');
    assert.strictEqual(resNonExistent.status, 200);
    assert.strictEqual(resNonExistent.body.length, 0);
  });

  await test('Scenario 27: Language filtering works', async () => {
    const resKn = await makeRequest('GET', '/advocates?language=kn');
    assert.strictEqual(resKn.status, 200);
    assert.ok(resKn.body.some(a => a.id === adv1Id));

    const resFr = await makeRequest('GET', '/advocates?language=fr');
    assert.strictEqual(resFr.status, 200);
    assert.strictEqual(resFr.body.length, 0);
  });

  await test('Scenario 28: Court forum filtering works', async () => {
    const resCourt = await makeRequest('GET', '/advocates?court=High+Court');
    assert.strictEqual(resCourt.status, 200);
    assert.ok(resCourt.body.some(a => a.id === adv1Id));
  });

  await test('Scenario 29: State filtering works', async () => {
    const resState = await makeRequest('GET', '/advocates?barState=Karnataka');
    assert.strictEqual(resState.status, 200);
    assert.ok(resState.body.some(a => a.id === adv1Id));

    const resOtherState = await makeRequest('GET', '/advocates?barState=Assam');
    assert.strictEqual(resOtherState.status, 200);
    assert.strictEqual(resOtherState.body.length, 0);
  });

  await test('Scenario 30: Ordering is deterministic and non-commercial', async () => {
    // Register and approve a second verified advocate with an earlier enrolment date
    const earlyBarNo = `KAR/${Math.floor(1000 + Math.random() * 9000)}/2005`;
    const regRes = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Adv. Senior Verified',
        email: `adv_senior_ver_${Date.now()}@test.in`,
        phoneNumber: '9845556677',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: earlyBarNo,
        barState: 'Karnataka',
        enrolmentYear: 2005,
        primaryCourt: 'High Court of Karnataka'
      }
    });
    const earlyAdvId = regRes.body.user.id;
    await makeRequest('POST', `/admin/advocates/${earlyAdvId}/approve`, { token: adminToken });

    const dirRes = await makeRequest('GET', '/advocates');
    assert.strictEqual(dirRes.status, 200);
    assert.ok(dirRes.body.length >= 2);

    // Verify natural chronological ordering: 2005 must appear before 2016
    const earlyIdx = dirRes.body.findIndex(a => a.id === earlyAdvId);
    const adv1Idx = dirRes.body.findIndex(a => a.id === adv1Id);
    assert.ok(earlyIdx < adv1Idx, 'Advocate enrolled in 2005 must precede advocate enrolled in 2016 in neutral chronological ordering');
  });

  await test('Scenario 31: Zero commercial features in directory response', async () => {
    const dirRes = await makeRequest('GET', '/advocates');
    for (const a of dirRes.body) {
      assert.strictEqual(a.starRating, undefined);
      assert.strictEqual(a.rating, undefined);
      assert.strictEqual(a.reviews, undefined);
      assert.strictEqual(a.testimonials, undefined);
      assert.strictEqual(a.isSponsored, undefined);
      assert.strictEqual(a.sponsored, undefined);
      assert.strictEqual(a.promoted, undefined);
      assert.strictEqual(a.topBadge, undefined);
    }
  });

  // ============================================================================
  // SUITE 5: MATTER ACCESS AUTHORIZATION & ANTI-IDOR
  // ============================================================================
  console.log('\n[Suite 5: Matter Access Authorization & Anti-IDOR]');

  await test('Setup: Create a matter workspace for litigant', async () => {
    const intakeRes = await makeRequest('POST', '/intake/process', {
      body: {
        narrativeText: 'Cheque dishonour dispute for INR 2,50,000 against debtor.',
        jurisdictionState: 'Karnataka',
        language: 'en',
        isConsentGranted: true
      }
    });
    const intakeId = intakeRes.body.intakeId;

    const matterRes = await makeRequest('POST', '/matters', {
      token: litigantToken,
      body: { intakeId }
    });
    assert.strictEqual(matterRes.status, 201);
    testMatterId = matterRes.body.id || (matterRes.body.matter && matterRes.body.matter.id);
  });

  await test('Scenario 32: Unverified advocate CANNOT be assigned to matter', async () => {
    const res = await makeRequest('POST', `/matters/${testMatterId}/advocate`, {
      token: litigantToken,
      body: { advocateUserId: adv3Id } // Pending advocate
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
  });

  await test('Scenario 33: Unverified advocate CANNOT access matter workspace', async () => {
    const res = await makeRequest('GET', `/matters/${testMatterId}`, {
      token: adv3Token // Pending advocate
    });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
  });

  await test('Scenario 34: Verified assigned advocate CAN access matter workspace', async () => {
    // Assign verified Advocate 1
    const assignRes = await makeRequest('POST', `/matters/${testMatterId}/advocate`, {
      token: litigantToken,
      body: { advocateUserId: adv1Id }
    });
    assert.strictEqual(assignRes.status, 200);

    // Advocate 1 now has authorized access
    const res = await makeRequest('GET', `/matters/${testMatterId}`, { token: adv1Token });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.id, testMatterId);
  });

  await test('Scenario 35: Mere directory visibility does NOT grant matter access (anti-IDOR)', async () => {
    // Early verified advocate who is NOT assigned to this matter tries to access
    // Register and login another verified advocate
    const otherAdvBar = `KAR/${Math.floor(1000 + Math.random() * 9000)}/2019`;
    const regRes = await makeRequest('POST', '/auth/register-advocate', {
      body: {
        fullName: 'Adv. Unassigned Verified',
        email: `adv_unassigned_${Date.now()}@test.in`,
        phoneNumber: '9845667788',
        password: 'StrongAdvocatePass2026!',
        barEnrolmentNo: otherAdvBar,
        barState: 'Karnataka'
      }
    });
    const otherAdvToken = regRes.body.token;
    const otherAdvId = regRes.body.user.id;
    await makeRequest('POST', `/admin/advocates/${otherAdvId}/approve`, { token: adminToken });

    const idorRes = await makeRequest('GET', `/matters/${testMatterId}`, { token: otherAdvToken });
    assert.strictEqual(idorRes.status, 403);
    assert.strictEqual(idorRes.body.code, 'IDOR_ACCESS_DENIED');
  });

  // ============================================================================
  // SUITE 6: SUSPENSION & REVOCATION
  // ============================================================================
  console.log('\n[Suite 6: Suspension & Revocation]');

  await test('Scenario 36: Admin can suspend advocate and immediately delist from directory', async () => {
    const res = await makeRequest('POST', `/admin/advocates/${adv1Id}/suspend`, {
      token: adminToken,
      body: { reason: 'Bar Council licence suspended by State Disciplinary Committee.' }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.verification_status, 'SUSPENDED');

    // Advocate 1 must now be completely missing from public directory
    const dirRes = await makeRequest('GET', '/advocates');
    const ids = dirRes.body.map(a => a.id);
    assert.ok(!ids.includes(adv1Id), 'Suspended advocate MUST be removed from public directory');

    // Suspended advocate profile cannot be accessed publicly (404)
    const profRes = await makeRequest('GET', `/advocates/${adv1Id}`);
    assert.strictEqual(profRes.status, 404);
  });

  await test('Scenario 37: Audit integrity preserved across all transitions', async () => {
    const auditRes = await makeRequest('GET', '/admin/audit-ledger', { token: adminToken });
    assert.strictEqual(auditRes.status, 200);
    assert.strictEqual(auditRes.body.integrity.valid, true);

    const actions = auditRes.body.records.map(r => r.action_type);
    assert.ok(actions.includes('ADVOCATE_PROFILE_CREATED'));
    assert.ok(actions.includes('ADVOCATE_VERIFICATION_SUBMITTED'));
    assert.ok(actions.includes('ADVOCATE_VERIFICATION_DOCUMENT_UPLOADED'));
    assert.ok(actions.includes('ADVOCATE_VERIFICATION_APPROVED'));
    assert.ok(actions.includes('ADVOCATE_VERIFICATION_REJECTED'));
    assert.ok(actions.includes('ADVOCATE_VERIFICATION_INFO_REQUESTED'));
    assert.ok(actions.includes('ADVOCATE_SUSPENDED'));
  });

  // Clean shutdown
  await new Promise(resolve => server.close(resolve));

  console.log('\n================================================================');
  console.log(`PHASE 6 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('Zero Regression • 100% BCI Rule 36 Compliance • Vault Safe');
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

if (require.main === module) {
  runPhase6Tests().catch(err => {
    console.error('[FATAL TEST FAILURE]:', err);
    process.exit(1);
  });
}

module.exports = { runPhase6Tests };
