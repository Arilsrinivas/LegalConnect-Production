/**
 * LegalConnect Master Automated Test Suite
 * Asserts Auth, IDOR Prevention, Multilingual Intake, BCI Rule 36, BSA Sec 63, CaseGraph, and Case Solver
 */

const assert = require('assert');
const request = require('http');
const app = require('../src/server');
const { getDatabase } = require('../src/db');
const { hashPassword, verifyPassword, provisionAdminUser } = require('../src/auth');
const { parseGrievanceNarrative } = require('../src/modules/intake');
const { CNR_REGEX, decodeCnrNumber } = require('../src/modules/cnr');

let server;
let baseUrl;

function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = request.request(
      url,
      { method, headers },
      (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(data); } catch (e) { json = data; }
          resolve({ status: res.statusCode, body: json, headers: res.headers });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('LEGALCONNECT BACKEND TEST RUNNER');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      throw err;
    }
  }

  async function testAsync(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      throw err;
    }
  }

  // 1. Unit Tests
  console.log('[Suite 1: Cryptographic Authentication & Scrypt Hashing]');
  await testAsync('Scrypt Password Hashing and Timing-Safe Verification', async () => {
    const { salt, hash } = await hashPassword('SecurePass123!');
    assert.strictEqual(typeof salt, 'string');
    assert.strictEqual(typeof hash, 'string');
    assert.strictEqual(await verifyPassword('SecurePass123!', salt, hash), true);
    assert.strictEqual(await verifyPassword('WrongPass', salt, hash), false);
  });

  console.log('\n[Suite 2: Multilingual Grievance Narrative Intake Parsing]');
  test('Kannada Employment Dispute Classification', () => {
    const text = 'ನನ್ನ ಮಾಲೀಕರು 3 ತಿಂಗಳ ಸಂಬಳ ನೀಡಿಲ್ಲ ಮತ್ತು ರಿಲೀವಿಂಗ್ ಲೆಟರ್ ತಡೆಹಿಡಿದಿದ್ದಾರೆ.';
    const res = parseGrievanceNarrative(text, 'kn');
    assert.strictEqual(res.matterType, 'EMPLOYMENT_DISPUTE');
    assert.ok(res.governingStatutes.includes('Payment of Wages Act, 1936'));
  });

  test('Hindi Tenancy Dispute Classification', () => {
    const text = 'मकान मालिक ने सिक्योरिटी डिपॉजिट वापस नहीं किया और घर खाली करने को कह रहे हैं।';
    const res = parseGrievanceNarrative(text, 'hi');
    assert.strictEqual(res.matterType, 'TENANCY_DISPUTE');
  });

  test('English Cheque Dishonour NI 138 Classification', () => {
    const text = 'Cheque issued for loan repayment was returned unpaid by bank for insufficient funds.';
    const res = parseGrievanceNarrative(text, 'en');
    assert.strictEqual(res.matterType, 'CHEQUE_DISHONOUR_NI138');
    assert.ok(res.governingStatutes.some(s => s.includes('Negotiable Instruments Act')));
  });

  console.log('\n[Suite 3: eCourts 16-Character CNR Regex & Parser]');
  test('Valid 16-character CNR Number Validation', () => {
    const validCnr = 'KABE01-002491-2026';
    assert.strictEqual(CNR_REGEX.test(validCnr), true);
    const decoded = decodeCnrNumber(validCnr);
    assert.strictEqual(decoded.stateCode, 'KA');
    assert.strictEqual(decoded.districtCode, 'BE');
    assert.strictEqual(decoded.courtComplexCode, '01');
    assert.strictEqual(decoded.registrationSerial, '002491');
    assert.strictEqual(decoded.filingYear, '2026');
  });

  test('Invalid CNR Number Rejection', () => {
    assert.strictEqual(CNR_REGEX.test('INVALID-CNR'), false);
    assert.strictEqual(CNR_REGEX.test('KA-01-2026'), false);
  });

  // 2. Integration Tests via HTTP
  await getDatabase();
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  console.log(`\n[Suite 4: API Integration Tests against port ${port}]`);

  await testAsync('GET /health returns HTTP 200 with ok status', async () => {
    const res = await makeRequest('GET', '/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
    assert.strictEqual(res.body.version, '1.0.0');
  });

  await testAsync('POST /intake/process rejects ingestion if DPDP consent is false', async () => {
    const res = await makeRequest('POST', '/intake/process', {
      narrativeText: 'Sample grievance narrative without affirmative consent',
      isConsentGranted: false
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'DPDP_CONSENT_REQUIRED');
  });

  let intakeId;
  await testAsync('POST /intake/process successfully parses narrative with DPDP consent', async () => {
    const res = await makeRequest('POST', '/intake/process', {
      narrativeText: 'Employer withheld 3 months salary and relieving documentation.',
      language: 'en',
      isConsentGranted: true
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.matterType, 'EMPLOYMENT_DISPUTE');
    assert.ok(res.body.intakeId);
    intakeId = res.body.intakeId;
  });

  // User 1 Registration (Litigant 1)
  let user1Token;
  let user1Id;
  await testAsync('POST /auth/register creates user account and returns JWT', async () => {
    const res = await makeRequest('POST', '/auth/register', {
      fullName: 'Suresh Kumar Litigant',
      email: `suresh_${Date.now()}@example.com`,
      phoneNumber: '9845012345',
      password: 'StrongLitigantPass2026!',
      role: 'LITIGANT'
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.token);
    user1Token = res.body.token;
    user1Id = res.body.user.id;
  });

  // User 2 Registration (Litigant 2 - for IDOR testing)
  let user2Token;
  await testAsync('POST /auth/register creates second user for IDOR testing', async () => {
    const res = await makeRequest('POST', '/auth/register', {
      fullName: 'Unauthorized Litigant Two',
      email: `other_${Date.now()}@example.com`,
      phoneNumber: '9845099999',
      password: 'StrongPassTwo2026!',
      role: 'LITIGANT'
    });
    assert.strictEqual(res.status, 201);
    user2Token = res.body.token;
  });

  // Create Matter
  let matterId;
  await testAsync('POST /matters creates workspace from intake', async () => {
    const res = await makeRequest('POST', '/matters', {
      intakeId,
      title: 'Salary Recovery Workspace'
    }, user1Token);
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.id);
    assert.strictEqual(res.body.status, 'SEEKER_CONSENTED');
    matterId = res.body.id;
  });

  // STRICT IDOR TEST: User 2 attempts to read User 1's matter
  await testAsync('STRICT IDOR: Unauthorized user receives HTTP 403 trying to access another matter', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}`, null, user2Token);
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'IDOR_ACCESS_DENIED');
  });

  // Authorized User 1 reads matter
  await testAsync('Authorized user successfully accesses own matter workspace', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.id, matterId);
  });

  // CaseGraph Mutation
  let claimNodeId;
  await testAsync('POST /matters/:id/graph/nodes adds CLAIM node to CaseGraph', async () => {
    const res = await makeRequest('POST', `/matters/${matterId}/graph/nodes`, {
      nodeType: 'CLAIM',
      label: 'Salary Arrears Claim',
      properties: { amount: 150000, months: 3 }
    }, user1Token);
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.id);
    claimNodeId = res.body.id;
  });

  await testAsync('GET /matters/:id/graph returns nodes and edges topology', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}/graph`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.matterId, matterId);
    assert.ok(Array.isArray(res.body.nodes));
    assert.ok(res.body.nodes.length >= 2); // ROOT MATTER + CLAIM
  });

  // Case Solver Execution
  await testAsync('POST /matters/:id/solver/analyze executes 6-stage reasoning pipeline', async () => {
    const res = await makeRequest('POST', `/matters/${matterId}/solver/analyze`, {}, user1Token);
    assert.strictEqual(res.status, 202);
    assert.ok(res.body.runId);
  });

  await testAsync('GET /matters/:id/solver/dossier returns structured brief with disclaimer', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}/solver/dossier`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.ingredientsAnalysis);
    assert.ok(res.body.limitationAnalysis);
    assert.ok(res.body.disclaimer.includes('Pre-litigation analytical dossier'));
  });

  // BCI Rule 36 Verified Advocates Directory Query
  await testAsync('GET /advocates returns factual list without star ratings or sponsored ranking', async () => {
    const res = await makeRequest('GET', '/advocates');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    // Verify zero BCI violations in response fields
    for (const adv of res.body) {
      assert.strictEqual(adv.rating, undefined);
      assert.strictEqual(adv.stars, undefined);
      assert.strictEqual(adv.isSponsored, undefined);
    }
  });

  // Platform Tech Fee Billing (Itemized ₹99 + 18% GST = ₹116.82)
  await testAsync('POST /billing/tech-fee/checkout generates itemized ₹99 + GST intent', async () => {
    const res = await makeRequest('POST', '/billing/tech-fee/checkout', {
      matterId,
      amountInr: 99.00
    }, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.amountInr, 99.00);
    assert.strictEqual(res.body.gstInr, 17.82);
    assert.strictEqual(res.body.totalInr, 116.82);
    assert.ok(res.body.upiQrString.includes('am=116.82'));
  });

  // ================================================================
  // Suite 5: Authoritative Knowledge Engine & Source Registry
  // ================================================================
  await testAsync('GET /authoritative/sources returns approved official registries', async () => {
    const res = await makeRequest('GET', '/authoritative/sources');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    const codes = res.body.map(s => s.sourceCode);
    assert.ok(codes.includes('IN-INDIACODE'));
    assert.ok(codes.includes('IN-SC-ESCR'));
  });

  await testAsync('GET /authoritative/documents returns official statutory enactments', async () => {
    const res = await makeRequest('GET', '/authoritative/documents');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.ok(res.body.length > 0);
    assert.ok(res.body[0].contentSha256);
  });

  const docsRes = await makeRequest('GET', '/authoritative/documents');
  const sampleDocId = docsRes.body[0].id;

  await testAsync('GET /authoritative/documents/:id/provenance returns cryptographic chain', async () => {
    const res = await makeRequest('GET', `/authoritative/documents/${sampleDocId}/provenance`);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.document);
    assert.strictEqual(res.body.document.id, sampleDocId);
    assert.ok(res.body.provenanceVerification.sha256Valid);
  });

  await testAsync('POST /authoritative/currency-check verifies in-force vs repealed status', async () => {
    const res = await makeRequest('POST', '/authoritative/currency-check', { identifier: 'ACT_NI_1881_SEC_138' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.isFound, true);
    assert.strictEqual(res.body.currencyStatus, 'IN_FORCE');
    assert.strictEqual(res.body.isOutdated, false);
  });

  // ================================================================
  // Suite 6: CaseGraph Full Operating Layer
  // ================================================================
  await testAsync('GET /matters/:id/readiness computes case readiness percentage & gap analysis', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}/readiness`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.ok(typeof res.body.readinessScore === 'number');
    assert.ok(Array.isArray(res.body.missingEvidenceGaps));
    assert.ok(Array.isArray(res.body.strengths));
  });

  await testAsync('GET /matters/:id/evidence-matrix returns fact-evidence-claim linkage', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}/evidence-matrix`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.matterId, matterId);
    assert.ok(Array.isArray(res.body.matrix));
  });

  await testAsync('GET /matters/:id/next-actions returns prioritized procedural roadmap', async () => {
    const res = await makeRequest('GET', `/matters/${matterId}/next-actions`, null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.matterId, matterId);
    assert.ok(Array.isArray(res.body.actions));
  });

  let taskId;
  await testAsync('POST /matters/:id/tasks and PATCH status updates procedural task', async () => {
    const createRes = await makeRequest('POST', `/matters/${matterId}/tasks`, {
      title: 'Obtain Bank Memo and Return Slip',
      priority: 'HIGH',
      dueDays: 5
    }, user1Token);
    assert.strictEqual(createRes.status, 201);
    assert.ok(createRes.body.id);
    taskId = createRes.body.id;

    const listRes = await makeRequest('GET', `/matters/${matterId}/tasks`, null, user1Token);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.body.some(t => t.id === taskId));

    const patchRes = await makeRequest('PATCH', `/matters/${matterId}/tasks/${taskId}`, {
      status: 'COMPLETED'
    }, user1Token);
    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual(patchRes.body.status, 'COMPLETED');
  });

  let deadlineId;
  await testAsync('POST /matters/:id/deadlines tracks statutory limitation countdown', async () => {
    const createRes = await makeRequest('POST', `/matters/${matterId}/deadlines`, {
      title: 'Statutory Demand Notice Period (15 Days)',
      statutoryBasis: 'Section 138(c) Negotiable Instruments Act 1881',
      deadlineDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      reminderDaysBefore: 3
    }, user1Token);
    assert.strictEqual(createRes.status, 201);
    assert.ok(createRes.body.id);
    deadlineId = createRes.body.id;

    const listRes = await makeRequest('GET', `/matters/${matterId}/deadlines`, null, user1Token);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.body.some(d => d.id === deadlineId));
  });

  // Register Advocate via controlled onboarding endpoint and Admin via provisioning
  let advocateToken, advocateUserId, advocateProfileId;
  const advEmail = `advocate_${Date.now()}@example.com`;
  const uniqueEnrolment = `KAR/${Math.floor(1000 + Math.random() * 8999)}/${Date.now().toString().slice(-4)}`;
  const advReg = await makeRequest('POST', '/auth/register-advocate', {
    fullName: 'Adv. S. K. Rao',
    email: advEmail,
    phoneNumber: '9845011111',
    password: 'AdvocatePass2026!',
    barEnrolmentNo: uniqueEnrolment,
    barState: 'Karnataka',
    enrolmentYear: 2012,
    practiceAreas: ['CIVIL', 'COMMERCIAL', 'BANKING'],
    courtComplexes: ['Bengaluru City Civil Court', 'Karnataka High Court'],
    primaryCourt: 'Bengaluru City Civil Court',
    languagesSpoken: ['en', 'kn', 'hi']
  });
  assert.strictEqual(advReg.status, 201);
  advocateToken = advReg.body.token;
  advocateUserId = advReg.body.user.id;
  advocateProfileId = advReg.body.advocate.id;

  let adminToken;
  const adminEmail = `admin_${Date.now()}@example.com`;
  await provisionAdminUser({
    fullName: 'Chief Compliance Officer',
    email: adminEmail,
    password: 'AdminSuperPass2026!',
    phoneNumber: '9845022222',
    role: 'SYSTEM_ADMIN'
  });
  const adminLogin = await makeRequest('POST', '/auth/login', {
    email: adminEmail,
    password: 'AdminSuperPass2026!'
  });
  assert.strictEqual(adminLogin.status, 200);
  adminToken = adminLogin.body.token;

  // Admin verifies advocate
  await testAsync('Admin sets advocate verification status to VERIFIED', async () => {
    const res = await makeRequest('PATCH', `/admin/advocates/${advocateProfileId}/status`, {
      status: 'VERIFIED',
      remarks: 'KSBC digital register cross-verified'
    }, adminToken);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.advocate.verification_status, 'VERIFIED');
  });

  // Litigant assigns verified advocate to matter
  await testAsync('POST /matters/:id/advocate assigns verified advocate to matter workspace', async () => {
    const res = await makeRequest('POST', `/matters/${matterId}/advocate`, {
      advocateUserId
    }, user1Token);
    assert.strictEqual(res.status, 200);
  });

  // Lawyer Instructions & Litigant Signing
  let instructionId;
  await testAsync('POST /matters/:id/instructions and litigant signing', async () => {
    const createRes = await makeRequest('POST', `/matters/${matterId}/instructions`, {
      advocateUserId,
      scopeOfRepresentation: 'Pre-litigation statutory notice drafting and representation before City Civil Court',
      specificInstructions: 'Issue Section 138 notice demanding ₹1,50,000 within statutory 15 days.'
    }, user1Token);
    assert.strictEqual(createRes.status, 201);
    assert.ok(createRes.body.id);
    instructionId = createRes.body.id;

    const signRes = await makeRequest('POST', `/matters/${matterId}/instructions/${instructionId}/sign`, {}, user1Token);
    assert.strictEqual(signRes.status, 200);
    assert.strictEqual(signRes.body.instruction.status, 'ACKNOWLEDGED');
  });

  // Case Solver Advocate Formal Review
  await testAsync('POST /matters/:id/solver/dossier/review records advocate formal adoption', async () => {
    const res = await makeRequest('POST', `/matters/${matterId}/solver/dossier/review`, {
      dossierId: `DOSSIER_${matterId}`,
      reviewStatus: 'APPROVED_WITH_MODIFICATIONS',
      advocateNotes: 'Verified against original cheque counterfoil. Proceed with Section 138 statutory demand notice.'
    }, advocateToken);
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.review.id);

    const listRes = await makeRequest('GET', `/matters/${matterId}/solver/reviews`, null, user1Token);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.body.length > 0);
    assert.strictEqual(listRes.body[0].reviewStatus, 'APPROVED_WITH_MODIFICATIONS');
  });

  // Evidence Requests & Fulfillment
  let evidenceRequestId;
  await testAsync('POST /matters/:id/evidence-requests and fulfillment workflow', async () => {
    const createRes = await makeRequest('POST', `/matters/${matterId}/evidence-requests`, {
      requestedFromUserId: user1Id,
      itemTitle: 'Original Cheque Counterfoil & Bank Return Memo',
      reasonAndStatutoryNeed: 'Mandatory ingredient under Section 138(b) of Negotiable Instruments Act, 1881',
      mandatoryByDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
    }, advocateToken);
    assert.strictEqual(createRes.status, 201);
    assert.ok(createRes.body.id);
    evidenceRequestId = createRes.body.id;

    const listRes = await makeRequest('GET', `/matters/${matterId}/evidence-requests`, null, user1Token);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.body.some(r => r.id === evidenceRequestId));
  });

  // Dual-Mode Razorpay / UPI Payments & Refund
  let paymentOrderRef;
  await testAsync('POST /payments/order creates order with idempotency protection', async () => {
    const idempotencyKey = `idem_${Date.now()}`;
    const res1 = await makeRequest('POST', '/payments/order', {
      matterId,
      amountInr: 99.00,
      idempotencyKey
    }, user1Token);
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.body.totalInr, 116.82);
    paymentOrderRef = res1.body.orderReference;

    // Replay same idempotencyKey
    const res2 = await makeRequest('POST', '/payments/order', {
      matterId,
      amountInr: 99.00,
      idempotencyKey
    }, user1Token);
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.body.idempotentReplay, true);
    assert.strictEqual(res2.body.orderReference, paymentOrderRef);
  });

  await testAsync('POST /payments/verify rejects fraudulent cryptographic signature', async () => {
    const res = await makeRequest('POST', '/payments/verify', {
      orderReference: paymentOrderRef,
      razorpayOrderId: 'order_mock_123',
      razorpayPaymentId: 'pay_mock_123',
      razorpaySignature: 'fraudulent_signature_hash'
    }, user1Token);
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'INVALID_SIGNATURE');
  });

  await testAsync('POST /payments/verify accepts valid signature and captures order', async () => {
    const res = await makeRequest('POST', '/payments/verify', {
      orderReference: paymentOrderRef,
      razorpayOrderId: 'order_mock_123',
      razorpayPaymentId: 'pay_mock_valid_123',
      razorpaySignature: 'mock_valid_signature'
    }, user1Token);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.order.status, 'CAPTURED');
  });

  await testAsync('POST /payments/refund executes partial refund state machine', async () => {
    const res = await makeRequest('POST', '/payments/refund', {
      orderReference: paymentOrderRef,
      amountInr: 50.00,
      reason: 'Administrative fee reconciliation'
    }, adminToken);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.orderStatus, 'PARTIALLY_REFUNDED');
    assert.strictEqual(Number(res.body.refund.amount_inr), 50.00);
  });

  // Omnichannel Notifications
  await testAsync('GET /notifications lists user in-app alerts', async () => {
    const res = await makeRequest('GET', '/notifications', null, user1Token);
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
  });

  await testAsync('GET /notifications/logs verifies zero privileged legal leakage', async () => {
    const res = await makeRequest('GET', '/notifications/logs', null, adminToken);
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    // Verify no unmasked confidential case facts in sanitized summary
    for (const log of res.body) {
      assert.ok(!log.sanitized_summary.includes('Aadhaar'));
      assert.ok(!log.sanitized_summary.includes('ConfidentialPrivileged'));
    }
  });

  // DPDP Privacy Rights & Admin Stats
  let grievanceId;
  await testAsync('POST /privacy/requests exercises Data Principal DPDP 2023 rights', async () => {
    const res = await makeRequest('POST', '/privacy/requests', {
      grievanceType: 'DATA_PORTABILITY_EXPORT',
      grievanceText: 'Request export of all personal data and matter records under DPDP Act 2023 Section 11',
      matterId
    }, user1Token);
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.request.id);
    grievanceId = res.body.request.id;
  });

  await testAsync('GET /admin/privacy-requests and resolve by DPO', async () => {
    const listRes = await makeRequest('GET', '/admin/privacy-requests', null, adminToken);
    assert.strictEqual(listRes.status, 200);
    assert.ok(listRes.body.some(g => g.id === grievanceId));

    const resolveRes = await makeRequest('POST', `/admin/privacy-requests/${grievanceId}/resolve`, {
      status: 'RESOLVED',
      dpoNotes: 'Encrypted machine-readable JSON archive dispatched to verified litigant email.',
      resolutionSummary: 'Data portability export completed within statutory window.'
    }, adminToken);
    assert.strictEqual(resolveRes.status, 200);
    assert.strictEqual(resolveRes.body.request.status, 'RESOLVED');
  });

  await testAsync('GET /admin/stats returns real system metrics and audit sequences', async () => {
    const res = await makeRequest('GET', '/admin/stats', null, adminToken);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.totalUsers >= 4);
    assert.ok(res.body.verifiedAdvocates >= 1);
    assert.ok(res.body.activeMatters >= 1);
    assert.ok(res.body.immutableAuditEvents >= 5);
  });

  server.close();

  console.log('\n================================================================');
  console.log(`ALL BACKEND TESTS PASSED (${passed}/${total})`);
  console.log('================================================================\n');

  if (require.main === module) {
    process.exit(0);
  }
}

if (require.main === module) {
  runTests().catch(err => {
    console.error('Test execution failed:', err);
    process.exit(1);
  });
}

module.exports = { runTests };