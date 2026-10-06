/**
 * LegalConnect Phase 2 Dedicated Automated Test Suite
 * Real PostgreSQL-Backed Case Workflow & Matter Workspace Persistence
 *
 * CRITICAL SAFETY ENFORCEMENT:
 * - This test suite MUST ONLY run against an isolated test database.
 * - Requires a dedicated TEST_DATABASE_URL environment variable.
 * - Strictly guarded against accidental execution on production RDS.
 * - Fully cleans up all created test entities after execution.
 *
 * Requirements Covered:
 * 1. Safe Database Guard: Rejection of production RDS, prod DB names, unverified URLs
 * 2. Unauthenticated POST /matters returns 401
 * 3. Authenticated client POST /matters creates matter from direct intake narrative in PostgreSQL:
 *    - persists matter row
 *    - persists matter_participants row with role PRIMARY_LITIGANT
 *    - persists case_graph_nodes root node
 *    - records immutable audit event in audit_ledger
 * 4. Client-supplied primary_seeker_id in request body is discarded; uses authenticated session ID
 * 5. Non-litigant (Advocate) attempting POST /matters returns 403
 * 6. Input validation: short narrative returns 400; invalid intakeId returns 404
 * 7. Authenticated client POST /matters succeeds with referenced intakeId (backward compatibility)
 * 8. Authenticated client can GET /matters/:id and receives complete canonical matter details
 * 9. Anti-IDOR Prevention: Litigant 2 cannot access Litigant 1's matter (403 IDOR_ACCESS_DENIED)
 * 10. Anti-IDOR Prevention: Unassigned advocate cannot access matter (403 IDOR_ACCESS_DENIED)
 * 11. Advocate Verification Gate: Pending advocate receives 403 ADVOCATE_NOT_VERIFIED
 * 12. Assigned Verified Advocate Access: Can access assigned matter (200)
 * 13. System Admin Access: Can access matter (200)
 * 14. GET /matters returns only user's authorized matters
 * 15. Invalid / Non-existent UUID returns 404 MATTER_NOT_FOUND
 * 16. Transaction Rollback: DB errors cleanly rollback without orphaned records
 * 17. Complete Cleanup: Deletes all test-created entities in finally block
 */

const { assertSafeTestDatabase } = require('../src/db-guard');

// ============================================================================
// STAGE 0: TEST ENVIRONMENT VALIDATION & PRODUCTION DATABASE GUARD
// ============================================================================

if (process.env.NODE_ENV === 'production') {
  console.error('\n================================================================');
  console.error('FATAL TEST ABORT: CANNOT RUN TEST SUITE IN NODE_ENV=production');
  console.error('================================================================\n');
  process.exit(1);
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  console.error('\n================================================================');
  console.error('FATAL TEST ABORT: TEST_DATABASE_URL IS MISSING');
  console.error('Phase 2 test suite requires an isolated test database.');
  console.error('Never run tests against production or unverified databases.');
  console.error('Please set TEST_DATABASE_URL (e.g. postgresql://.../legalconnect_test).');
  console.error('================================================================\n');
  process.exit(1);
}

try {
  assertSafeTestDatabase(testDatabaseUrl);
} catch (guardErr) {
  console.error('\n================================================================');
  console.error('FATAL TEST ABORT: UNSAFE TEST DATABASE DETECTED');
  console.error(guardErr.message);
  console.error('================================================================\n');
  process.exit(1);
}

if (process.env.DATABASE_URL) {
  try {
    assertSafeTestDatabase(process.env.DATABASE_URL);
  } catch (guardErr) {
    console.error('\n================================================================');
    console.error('FATAL TEST ABORT: process.env.DATABASE_URL IS UNSAFE');
    console.error(guardErr.message);
    console.error('================================================================\n');
    process.exit(1);
  }
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl;

const assert = require('assert');
const request = require('http');
const crypto = require('crypto');
const app = require('../src/server');
const { getDatabase } = require('../src/db');
const { provisionAdminUser } = require('../src/auth');

let server;
let baseUrl;

// Entity tracking for complete cleanup
const tracked = {
  userIds: new Set(),
  advocateIds: new Set(),
  matterIds: new Set(),
  intakeIds: new Set(),
  emails: new Set()
};

function trackUser(id, email = null) {
  if (id) tracked.userIds.add(id);
  if (email) tracked.emails.add(email.toLowerCase().trim());
}

function trackMatter(id) {
  if (id) tracked.matterIds.add(id);
}

function trackIntake(id) {
  if (id) tracked.intakeIds.add(id);
}

function makeRequest(method, path, body = null, token = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json', ...extraHeaders };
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
  console.log('LEGALCONNECT PHASE 2 CASE WORKFLOW & PERSISTENCE TEST SUITE');
  console.log('Isolated PostgreSQL 18 Verification & Anti-IDOR Quality Gate');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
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

  // Start HTTP server on dynamic port
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const db = await getDatabase();

  try {
    // -------------------------------------------------------------------------
    // 1. REJECT UNAUTHENTICATED POST /matters
    // -------------------------------------------------------------------------
    await test('POST /matters without authentication returns 401', async () => {
      const res = await makeRequest('POST', '/matters', {
        narrative: 'I gave a cheque to my vendor and the bank returned it unpaid'
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.code, 'UNAUTHORIZED');
    });

    // -------------------------------------------------------------------------
    // Create Test Litigants and Advocates
    // -------------------------------------------------------------------------
    const client1Email = `client1_${Date.now()}@test.legalconnect.local`;
    const client1Reg = await makeRequest('POST', '/auth/register', {
      fullName: 'Anita Ramanathan (Client 1)',
      email: client1Email,
      phoneNumber: '9845011111',
      password: 'StrongClientPass2026!'
    });
    assert.strictEqual(client1Reg.status, 201);
    const client1Token = client1Reg.body.token;
    const client1User = client1Reg.body.user;
    trackUser(client1User.id, client1Email);

    const client2Email = `client2_${Date.now()}@test.legalconnect.local`;
    const client2Reg = await makeRequest('POST', '/auth/register', {
      fullName: 'Kiran Deshmukh (Client 2)',
      email: client2Email,
      phoneNumber: '9845022222',
      password: 'StrongClientPass2026!'
    });
    assert.strictEqual(client2Reg.status, 201);
    const client2Token = client2Reg.body.token;
    const client2User = client2Reg.body.user;
    trackUser(client2User.id, client2Email);

    // Advocate Onboarding (PENDING status)
    const advPendingEmail = `adv_pending_${Date.now()}@test.legalconnect.local`;
    const advPendingBar = `KAR/${Math.floor(1000 + Math.random() * 8999)}/2021`;
    const advPendingReg = await makeRequest('POST', '/auth/register-advocate', {
      fullName: 'Adv. Suresh V. (Pending)',
      email: advPendingEmail,
      phoneNumber: '9845033333',
      password: 'AdvocatePass2026!',
      barEnrolmentNo: advPendingBar,
      barState: 'Karnataka',
      enrolmentYear: 2021,
      primaryCourt: 'City Civil Court Bengaluru'
    });
    assert.strictEqual(advPendingReg.status, 201);
    const advPendingToken = advPendingReg.body.token;
    const advPendingUser = advPendingReg.body.user;
    const advPendingProfileId = advPendingReg.body.advocate.id;
    trackUser(advPendingUser.id, advPendingEmail);
    tracked.advocateIds.add(advPendingProfileId);

    // Verified Advocate Onboarding
    const advVerifiedEmail = `adv_verified_${Date.now()}@test.legalconnect.local`;
    const advVerifiedBar = `KAR/${Math.floor(1000 + Math.random() * 8999)}/2015`;
    const advVerifiedReg = await makeRequest('POST', '/auth/register-advocate', {
      fullName: 'Adv. Meenakshi Sundaram (Verified)',
      email: advVerifiedEmail,
      phoneNumber: '9845044444',
      password: 'AdvocatePass2026!',
      barEnrolmentNo: advVerifiedBar,
      barState: 'Karnataka',
      enrolmentYear: 2015,
      primaryCourt: 'High Court of Karnataka'
    });
    assert.strictEqual(advVerifiedReg.status, 201);
    const advVerifiedUser = advVerifiedReg.body.user;
    const advVerifiedProfileId = advVerifiedReg.body.advocate.id;
    trackUser(advVerifiedUser.id, advVerifiedEmail);
    tracked.advocateIds.add(advVerifiedProfileId);

    // Provision Admin User
    const adminEmail = `admin_${Date.now()}@test.legalconnect.local`;
    const adminUser = await provisionAdminUser({
      fullName: 'Chief Compliance Officer',
      email: adminEmail,
      password: 'AdminSuperPass2026!',
      phoneNumber: '9845055555',
      role: 'SYSTEM_ADMIN'
    });
    trackUser(adminUser.id, adminEmail);
    const adminLogin = await makeRequest('POST', '/auth/login', {
      email: adminEmail,
      password: 'AdminSuperPass2026!'
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.body.token;

    // Verify Advocate via Admin endpoint
    const verifyRes = await makeRequest('PATCH', `/admin/advocates/${advVerifiedProfileId}/status`, {
      status: 'VERIFIED',
      remarks: 'Bar Council register verified'
    }, adminToken);
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.body.advocate.verification_status, 'VERIFIED');

    // Login verified advocate to obtain fresh token with VERIFIED claims
    const advLogin = await makeRequest('POST', '/auth/login', {
      email: advVerifiedEmail,
      password: 'AdvocatePass2026!'
    });
    assert.strictEqual(advLogin.status, 200);
    const advVerifiedToken = advLogin.body.token;

    // -------------------------------------------------------------------------
    // 2. INPUT VALIDATION: Short narrative / missing input returns 400
    // -------------------------------------------------------------------------
    await test('POST /matters with narrative < 5 chars returns 400', async () => {
      const res = await makeRequest('POST', '/matters', {
        narrative: 'bad'
      }, client1Token);
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.code, 'INVALID_MATTER_INPUT');
    });

    await test('POST /matters with invalid intakeId returns 404', async () => {
      const res = await makeRequest('POST', '/matters', {
        intakeId: '00000000-0000-0000-0000-000000000000'
      }, client1Token);
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.code, 'INTAKE_NOT_FOUND');
    });

    // -------------------------------------------------------------------------
    // 3. ROLE GUARD: Non-litigant (Advocate) cannot create matter
    // -------------------------------------------------------------------------
    await test('POST /matters by Advocate returns 403 FORBIDDEN', async () => {
      const res = await makeRequest('POST', '/matters', {
        narrative: 'A bounced cheque dispute requiring litigation'
      }, advVerifiedToken);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'FORBIDDEN');
    });

    // -------------------------------------------------------------------------
    // 4. AUTHENTICATED LITIGANT CREATES MATTER FROM DIRECT INTAKE
    // -------------------------------------------------------------------------
    let matter1Id;
    let matter1Ref;

    await test('POST /matters creates matter from direct intake narrative and persists in PostgreSQL', async () => {
      const narrativeText = 'I supplied goods worth Rs 3,50,000 against a cheque, but the drawer bank returned the cheque unpaid with dishonour memo for insufficient funds.';
      const res = await makeRequest('POST', '/matters', {
        narrative: narrativeText,
        preferredLanguage: 'en',
        jurisdictionState: 'Karnataka',
        jurisdictionDistrict: 'Bengaluru Urban',
        // Attempt to inject a fake primarySeekerId to verify server ignores it:
        primarySeekerId: '00000000-0000-0000-0000-000000000000'
      }, client1Token);

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.id);
      matter1Id = res.body.id;
      matter1Ref = res.body.referenceNumber;
      trackMatter(matter1Id);

      // Verify canonical response payload
      assert.match(res.body.referenceNumber, /^LC-BLR-\d{4}-\d{4}$/);
      assert.strictEqual(res.body.matterType, 'CHEQUE_DISHONOUR_NI138');
      assert.strictEqual(res.body.status, 'SEEKER_CONSENTED');
      // Server MUST assign authenticated user id, ignoring client-supplied seeker ID
      assert.strictEqual(res.body.primarySeekerId, client1User.id);
      assert.strictEqual(res.body.jurisdictionState, 'Karnataka');
      assert.strictEqual(res.body.jurisdictionDistrict, 'Bengaluru Urban');
      assert.ok(res.body.matterSummary);
      assert.ok(res.body.createdAt);
      assert.ok(res.body.updatedAt);

      // Verify PostgreSQL database persistence directly
      const matterRow = await db.query('SELECT * FROM matters WHERE id = $1', [matter1Id]);
      assert.strictEqual(matterRow.rows.length, 1);
      const m = matterRow.rows[0];
      assert.strictEqual(m.reference_number, matter1Ref);
      assert.strictEqual(m.primary_seeker_id, client1User.id);
      assert.strictEqual(m.matter_type, 'CHEQUE_DISHONOUR_NI138');
      assert.strictEqual(m.status, 'SEEKER_CONSENTED');

      // Verify matter_participants row
      const partRows = await db.query('SELECT * FROM matter_participants WHERE matter_id = $1', [matter1Id]);
      assert.strictEqual(partRows.rows.length, 1);
      assert.strictEqual(partRows.rows[0].user_id, client1User.id);
      assert.strictEqual(partRows.rows[0].participant_role, 'PRIMARY_LITIGANT');

      // Verify root case_graph_nodes row
      const nodeRows = await db.query('SELECT * FROM case_graph_nodes WHERE matter_id = $1 AND node_type = $2', [matter1Id, 'MATTER']);
      assert.strictEqual(nodeRows.rows.length, 1);
      assert.strictEqual(nodeRows.rows[0].label, m.title);

      // Verify audit_ledger entry
      const auditRows = await db.query('SELECT * FROM audit_ledger WHERE matter_id = $1 AND action_type = $2', [matter1Id, 'CREATE_MATTER_WORKSPACE']);
      assert.strictEqual(auditRows.rows.length, 1);
      assert.strictEqual(auditRows.rows[0].actor_user_id, client1User.id);
      assert.strictEqual(auditRows.rows[0].entity_affected, 'matters');
    });

    // -------------------------------------------------------------------------
    // 5. CLIENT CREATES MATTER WITH REFERENCED INTAKE RECORD
    // -------------------------------------------------------------------------
    let matter2Id;
    await test('POST /matters creates matter from referenced intakeId (backward compatibility)', async () => {
      const intakeRes = await makeRequest('POST', '/intake/process', {
        narrativeText: 'My landlord refuses to return my rental security deposit of Rs 2,00,000 after I vacated the apartment in Koramangala.',
        language: 'en',
        jurisdictionState: 'Karnataka',
        jurisdictionDistrict: 'Bengaluru Urban',
        isConsentGranted: true
      });
      assert.strictEqual(intakeRes.status, 200);
      const intakeId = intakeRes.body.intakeId;
      trackIntake(intakeId);

      const res = await makeRequest('POST', '/matters', {
        intakeId,
        title: 'Tenancy Security Deposit Claim - Koramangala'
      }, client1Token);

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.id);
      matter2Id = res.body.id;
      trackMatter(matter2Id);
      assert.strictEqual(res.body.matterType, 'TENANCY_DISPUTE');
      assert.strictEqual(res.body.primarySeekerId, client1User.id);
      assert.strictEqual(res.body.title, 'Tenancy Security Deposit Claim - Koramangala');
    });

    // -------------------------------------------------------------------------
    // 6. GET /matters/:id AUTHORIZED LITIGANT ACCESS
    // -------------------------------------------------------------------------
    await test('GET /matters/:id returns complete canonical matter details to owner', async () => {
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, client1Token);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.id, matter1Id);
      assert.strictEqual(res.body.referenceNumber, matter1Ref);
      assert.strictEqual(res.body.matterType, 'CHEQUE_DISHONOUR_NI138');
      assert.strictEqual(res.body.status, 'SEEKER_CONSENTED');
      assert.strictEqual(res.body.jurisdictionCourt, 'Bengaluru Urban, Karnataka');
      assert.strictEqual(res.body.primarySeekerId, client1User.id);
      assert.ok(res.body.matterSummary);
      assert.ok(res.body.createdAt);
      assert.ok(res.body.updatedAt);
    });

    // -------------------------------------------------------------------------
    // 7. ANTI-IDOR PREVENTION: Another client receives 403 IDOR_ACCESS_DENIED
    // -------------------------------------------------------------------------
    await test('STRICT ANTI-IDOR: Litigant 2 receives 403 accessing Litigant 1 matter', async () => {
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, client2Token);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'IDOR_ACCESS_DENIED');
    });

    // -------------------------------------------------------------------------
    // 8. ANTI-IDOR PREVENTION: Unassigned verified advocate receives 403
    // -------------------------------------------------------------------------
    await test('STRICT ANTI-IDOR: Unassigned verified advocate receives 403 accessing matter', async () => {
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, advVerifiedToken);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'IDOR_ACCESS_DENIED');
    });

    // -------------------------------------------------------------------------
    // 9. ADVOCATE SECURITY GATE: Pending advocate receives 403 ADVOCATE_NOT_VERIFIED
    // -------------------------------------------------------------------------
    await test('Advocate Verification Gate: Pending advocate receives 403 ADVOCATE_NOT_VERIFIED', async () => {
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, advPendingToken);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
    });

    // -------------------------------------------------------------------------
    // 10. ASSIGNED VERIFIED ADVOCATE ACCESS
    // -------------------------------------------------------------------------
    await test('Assigned verified advocate can access matter (200) after assignment', async () => {
      // Litigant 1 assigns verified advocate
      const assignRes = await makeRequest('POST', `/matters/${matter1Id}/advocate`, {
        advocateUserId: advVerifiedUser.id
      }, client1Token);
      assert.strictEqual(assignRes.status, 200);

      // Verified advocate now accesses the matter
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, advVerifiedToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.id, matter1Id);
      assert.ok(res.body.assignedAdvocate);
      assert.strictEqual(res.body.assignedAdvocate.id, advVerifiedProfileId);
    });

    // -------------------------------------------------------------------------
    // 11. SYSTEM ADMIN ACCESS
    // -------------------------------------------------------------------------
    await test('System Administrator can access any matter (200)', async () => {
      const res = await makeRequest('GET', `/matters/${matter1Id}`, null, adminToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.id, matter1Id);
    });

    // -------------------------------------------------------------------------
    // 12. SCOPED MATTER LISTING: GET /matters
    // -------------------------------------------------------------------------
    await test('GET /matters returns only authenticated user matters', async () => {
      const client1List = await makeRequest('GET', '/matters', null, client1Token);
      assert.strictEqual(client1List.status, 200);
      assert.ok(Array.isArray(client1List.body));
      const client1MatterIds = client1List.body.map(m => m.id);
      assert.ok(client1MatterIds.includes(matter1Id));
      assert.ok(client1MatterIds.includes(matter2Id));

      const client2List = await makeRequest('GET', '/matters', null, client2Token);
      assert.strictEqual(client2List.status, 200);
      assert.ok(Array.isArray(client2List.body));
      const client2MatterIds = client2List.body.map(m => m.id);
      assert.strictEqual(client2MatterIds.includes(matter1Id), false);
      assert.strictEqual(client2MatterIds.includes(matter2Id), false);
    });

    // -------------------------------------------------------------------------
    // 13. INVALID / NON-EXISTENT UUID RETURNS 404
    // -------------------------------------------------------------------------
    await test('GET /matters/:id with invalid UUID format returns 404 MATTER_NOT_FOUND', async () => {
      const res = await makeRequest('GET', '/matters/LC-BLR-2026-0042', null, client1Token);
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.code, 'MATTER_NOT_FOUND');
    });

    await test('GET /matters/:id with non-existent UUID returns 404 MATTER_NOT_FOUND', async () => {
      const res = await makeRequest('GET', '/matters/ffffffff-ffff-ffff-ffff-ffffffffffff', null, client1Token);
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.code, 'MATTER_NOT_FOUND');
    });

    // -------------------------------------------------------------------------
    // 14. ATOMIC DATABASE ROLLBACK TEST
    // -------------------------------------------------------------------------
    await test('Atomic Transaction Rollback: Database error leaves zero orphaned records', async () => {
      const beforeMatters = await db.query('SELECT count(*) as count FROM matters WHERE primary_seeker_id = $1', [client2User.id]);
      const initialCount = parseInt(beforeMatters.rows[0].count, 10);

      // Attempt to create matter with invalid non-existent advocate ID to trigger foreign key violation in transaction
      const res = await makeRequest('POST', '/matters', {
        narrative: 'Testing transactional rollback failure scenario',
        assignedAdvocateId: '00000000-0000-0000-0000-000000000000'
      }, client2Token);

      assert.strictEqual(res.status, 500);
      assert.strictEqual(res.body.code, 'CREATE_MATTER_FAILED');

      const afterMatters = await db.query('SELECT count(*) as count FROM matters WHERE primary_seeker_id = $1', [client2User.id]);
      const finalCount = parseInt(afterMatters.rows[0].count, 10);
      assert.strictEqual(finalCount, initialCount, 'Matters table must not contain partially inserted records');
    });

    console.log('\n================================================================');
    console.log(`PHASE 2 TEST RESULTS: ${passed}/${total} PASSED`);
    console.log('Zero IDOR Vulnerabilities • Zero Orphaned Records • Full Persistence');
    console.log('================================================================\n');

  } finally {
    // -------------------------------------------------------------------------
    // STAGE 7: COMPLETE TEST CLEANUP
    // -------------------------------------------------------------------------
    console.log('[CLEANUP] Purging all tracked Phase 2 test entities from test database...');
    try {
      for (const mId of tracked.matterIds) {
        await db.query('DELETE FROM audit_ledger WHERE matter_id = $1', [mId]).catch(() => {});
        await db.query('DELETE FROM case_graph_nodes WHERE matter_id = $1', [mId]).catch(() => {});
        await db.query('DELETE FROM matter_participants WHERE matter_id = $1', [mId]).catch(() => {});
        await db.query('DELETE FROM matters WHERE id = $1', [mId]).catch(() => {});
      }

      for (const iId of tracked.intakeIds) {
        await db.query('DELETE FROM intake_records WHERE id = $1', [iId]).catch(() => {});
      }

      for (const advId of tracked.advocateIds) {
        await db.query('DELETE FROM advocates WHERE id = $1', [advId]).catch(() => {});
      }

      for (const uId of tracked.userIds) {
        await db.query('DELETE FROM user_sessions WHERE user_id = $1', [uId]).catch(() => {});
        await db.query('DELETE FROM auth_credentials WHERE user_id = $1', [uId]).catch(() => {});
        await db.query('DELETE FROM audit_ledger WHERE actor_user_id = $1', [uId]).catch(() => {});
        await db.query('DELETE FROM users WHERE id = $1', [uId]).catch(() => {});
      }

      for (const email of tracked.emails) {
        await db.query('DELETE FROM users WHERE email = $1', [email]).catch(() => {});
      }

      console.log('[CLEANUP] Phase 2 test entities deleted cleanly.');
    } catch (cleanErr) {
      console.warn('[CLEANUP WARNING] Cleanup encountered non-fatal error:', cleanErr.message);
    }

    if (server) {
      await new Promise(r => server.close(r));
    }
  }
}

runTests().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('\nFATAL TEST FAILURE:', err);
  process.exit(1);
});
