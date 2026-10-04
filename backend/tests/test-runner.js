/**
 * LegalConnect Master Automated Test Suite
 * Asserts Auth, IDOR Prevention, Multilingual Intake, BCI Rule 36, BSA Sec 63, CaseGraph, and Case Solver
 */

const assert = require('assert');
const request = require('http');
const app = require('../src/server');
const { getDatabase } = require('../src/db');
const { hashPassword, verifyPassword } = require('../src/auth');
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
  test('Scrypt Password Hashing and Timing-Safe Verification', () => {
    const { salt, hash } = hashPassword('SecurePass123!');
    assert.strictEqual(typeof salt, 'string');
    assert.strictEqual(typeof hash, 'string');
    assert.strictEqual(verifyPassword('SecurePass123!', salt, hash), true);
    assert.strictEqual(verifyPassword('WrongPass', salt, hash), false);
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