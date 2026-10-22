/**
 * LegalConnect Dedicated Authentication & Persistent Session Test Suite
 *
 * CRITICAL SAFETY ENFORCEMENT:
 * - This test suite MUST ONLY run against an isolated test database.
 * - Requires a dedicated TEST_DATABASE_URL environment variable.
 * - Strictly guarded against accidental execution on production RDS.
 * - Fully cleans up all created test entities after execution.
 *
 * Covers:
 * 1. Safe Database Guard: Rejection of production RDS, prod DB names, unverified URLs
 * 2. Asynchronous Password Hashing: crypto.scrypt, timing-safe equality, strength policy
 * 3. Public Registration Privilege Escalation Prevention: Forces LITIGANT, rejects unauthenticated role injection
 * 4. Controlled Advocate Onboarding: PENDING status, duplicate Bar enrolment rejection
 * 5. Advocate Verification Security: PENDING denied, VERIFIED allowed, REJECTED/SUSPENDED denied
 * 6. Admin User Provisioning: provisionAdminUser function, no public admin signup
 * 7. Persistent Session Management: user_sessions table, SHA-256 hashed refresh tokens
 * 8. HTTP-Only Cookie Authentication: HttpOnly, SameSite=Strict, Path=/
 * 9. Refresh Token Security: Production rejects header-only refresh, rotation, replay mitigation, expired session
 * 10. User Logout: Session revocation and cookie clearing
 * 11. Identity Endpoint Sanitization: GET /auth/me returns zero password/salt leaks
 * 12. Audit Logging: Complete auth audit trail
 * 13. Dedicated Auth Rate Limiting: 429 TOO_MANY_REQUESTS with Retry-After header
 * 14. Admin Advocates Directory Listing Regression
 * 15. Auth Error Message Sanitization: Zero SQL/stack trace exposure
 * 16. Test Cleanup: Complete deletion of all tracked test entities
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
  console.error('Auth test suite requires an isolated test database.');
  console.error('Never run auth tests against production or unverified databases.');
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

// Force test environment and override DATABASE_URL with TEST_DATABASE_URL
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl;

// Load application dependencies only after safety gates pass
const assert = require('assert');
const request = require('http');
const crypto = require('crypto');
const app = require('../src/server');
const { getDatabase } = require('../src/db');
const {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  hashRefreshToken,
  provisionAdminUser,
  authRateLimiter
} = require('../src/auth');

let server;
let baseUrl;

// Entity tracking for complete cleanup
const tracked = {
  userIds: new Set(),
  advocateIds: new Set(),
  sessionIds: new Set(),
  emails: new Set(),
  matterIds: new Set()
};

function trackUser(id, email) {
  if (id) tracked.userIds.add(id);
  if (email) tracked.emails.add(email);
}

function trackAdvocate(id) {
  if (id) {
    tracked.advocateIds.add(id);
    tracked.userIds.add(id);
  }
}

function trackSession(id) {
  if (id) tracked.sessionIds.add(id);
}

function trackMatter(id) {
  if (id) tracked.matterIds.add(id);
}

function makeRequest(method, path, body = null, token = null, cookie = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json', ...extraHeaders };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (cookie) headers['Cookie'] = cookie;

    const req = request.request(
      url,
      { method, headers },
      (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(data); } catch (e) { json = data; }
          const cookies = res.headers['set-cookie'] || [];
          resolve({ status: res.statusCode, body: json, headers: res.headers, cookies });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function extractCookie(cookies, name) {
  for (const c of cookies) {
    const firstPart = c.split(';')[0];
    const [k, ...v] = firstPart.split('=');
    if (k.trim() === name) {
      return {
        raw: c,
        name: k.trim(),
        value: v.join('='),
        isHttpOnly: /httponly/i.test(c),
        isSameSiteStrict: /samesite=strict/i.test(c),
        path: (c.match(/path=([^;]+)/i) || [])[1] || null
      };
    }
  }
  return null;
}

async function runTests() {
  console.log('================================================================');
  console.log('LEGALCONNECT ISOLATED AUTHENTICATION & SESSION ENGINE TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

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

  // Clear rate limiter memory before testing to avoid interference from prior runs
  authRateLimiter.clear();

  const db = await getDatabase();

  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  try {
    // -------------------------------------------------------------------------
    // Suite 0: Production Database Safety Guard Validation
    // -------------------------------------------------------------------------
    console.log('[Suite 0: Production Database Safety Guard Unit Tests]');

    await testAsync('DB Guard: Rejects missing or empty database URL', async () => {
      assert.throws(() => assertSafeTestDatabase(''), /missing or empty/);
      assert.throws(() => assertSafeTestDatabase('   '), /missing or empty/);
    });

    await testAsync('DB Guard: Rejects the production RDS hostname', async () => {
      assert.throws(
        () => assertSafeTestDatabase('postgresql://user:pass@legalconnect-production-db.c9o0ue4ek7xv.ap-south-1.rds.amazonaws.com:5432/legalconnect_test'),
        /Amazon RDS is strictly forbidden/
      );
    });

    await testAsync('DB Guard: Rejects any AWS RDS hostname', async () => {
      assert.throws(
        () => assertSafeTestDatabase('postgresql://admin:secret@custom-cluster.rds.amazonaws.com:5432/test_db'),
        /Amazon RDS is strictly forbidden/
      );
    });

    await testAsync('DB Guard: Rejects database name legalconnect_prod', async () => {
      assert.throws(
        () => assertSafeTestDatabase('postgresql://postgres:secret@localhost:5432/legalconnect_prod'),
        /production database/
      );
    });

    await testAsync('DB Guard: Rejects URL without explicit test indicator in DB name', async () => {
      assert.throws(
        () => assertSafeTestDatabase('postgresql://postgres:secret@localhost:5432/legalconnect_dev'),
        /lacks explicit test indicator/
      );
    });

    await testAsync('DB Guard: Accepts valid isolated test database URL', async () => {
      const result = assertSafeTestDatabase('postgresql://postgres:secret@127.0.0.1:5432/legalconnect_test');
      assert.strictEqual(result.safe, true);
      assert.strictEqual(result.hostname, '127.0.0.1');
      assert.strictEqual(result.database, 'legalconnect_test');
    });

    // -------------------------------------------------------------------------
    // Suite 1: Asynchronous Scrypt Hashing & Password Strength
    // -------------------------------------------------------------------------
    console.log('\n[Suite 1: Asynchronous Scrypt Hashing & Password Strength Policy]');

    await testAsync('Password Strength: Rejects passwords shorter than 8 characters', async () => {
      const check = validatePasswordStrength('Short1!');
      assert.strictEqual(check.isValid, false);
      assert.ok(check.message.includes('at least 8 characters'));
    });

    await testAsync('Password Strength: Rejects common dictionary passwords', async () => {
      const check = validatePasswordStrength('password123');
      assert.strictEqual(check.isValid, false);
      assert.ok(check.message.includes('too common'));
    });

    await testAsync('Password Strength: Accepts robust password', async () => {
      const check = validatePasswordStrength('LegalConnect#2026!Secure');
      assert.strictEqual(check.isValid, true);
    });

    await testAsync('Async Scrypt: Hashes with 16-byte random salt and 64-byte key length', async () => {
      const res1 = await hashPassword('SampleStrongPassword#2026');
      const res2 = await hashPassword('SampleStrongPassword#2026');

      assert.strictEqual(typeof res1.salt, 'string');
      assert.strictEqual(res1.salt.length, 32); // 16 bytes in hex = 32 chars
      assert.strictEqual(typeof res1.hash, 'string');
      assert.strictEqual(res1.hash.length, 128); // 64 bytes in hex = 128 chars

      // Distinct random salts ensure different hash outputs for same password
      assert.notStrictEqual(res1.salt, res2.salt);
      assert.notStrictEqual(res1.hash, res2.hash);
    });

    await testAsync('Async Scrypt: Timing-safe equality correctly verifies and rejects', async () => {
      const { salt, hash } = await hashPassword('ValidPassphrase!789');
      const matches = await verifyPassword('ValidPassphrase!789', salt, hash);
      assert.strictEqual(matches, true);

      const wrong = await verifyPassword('InvalidPassphrase!789', salt, hash);
      assert.strictEqual(wrong, false);
    });

    // -------------------------------------------------------------------------
    // Suite 2: Public Registration Privilege Escalation Defenses
    // -------------------------------------------------------------------------
    console.log('\n[Suite 2: Public Registration Privilege Escalation Defenses]');

    await testAsync('Public Registration: Role LITIGANT explicitly requested creates LITIGANT', async () => {
      const email = `litigant_test_${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const res = await makeRequest('POST', '/auth/register', {
        fullName: 'Asha Litigant',
        email,
        phoneNumber: '+919876511001',
        password: 'ValidPassword123!',
        role: 'LITIGANT'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.user.role, 'LITIGANT');
      assert.strictEqual(res.body.user.email, email);

      trackUser(res.body.user.id, email);

      // Verify in database
      const row = await db.query('SELECT role FROM users WHERE id = $1', [res.body.user.id]);
      assert.strictEqual(row.rows[0].role, 'LITIGANT');
    });

    await testAsync('Public Registration: Ignores role=ADVOCATE and forces role=LITIGANT', async () => {
      const email = `advocate_attempt_${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const res = await makeRequest('POST', '/auth/register', {
        fullName: 'Sneaky Litigant',
        email,
        phoneNumber: '+919876511002',
        password: 'ValidPassword123!',
        role: 'ADVOCATE'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.user.role, 'LITIGANT', 'Supplied ADVOCATE role must be forced to LITIGANT');

      trackUser(res.body.user.id, email);

      const row = await db.query('SELECT role FROM users WHERE id = $1', [res.body.user.id]);
      assert.strictEqual(row.rows[0].role, 'LITIGANT');

      // Ensure NO advocate profile was created in advocates table
      const advRow = await db.query('SELECT id FROM advocates WHERE id = $1', [res.body.user.id]);
      assert.strictEqual(advRow.rows.length, 0);
    });

    await testAsync('Public Registration: Ignores role=SYSTEM_ADMIN and forces role=LITIGANT', async () => {
      const email = `admin_attempt_${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const res = await makeRequest('POST', '/auth/register', {
        fullName: 'Attacker Admin',
        email,
        phoneNumber: '+919876511003',
        password: 'ValidPassword123!',
        role: 'SYSTEM_ADMIN'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.user.role, 'LITIGANT', 'Supplied SYSTEM_ADMIN role must be forced to LITIGANT');

      trackUser(res.body.user.id, email);

      const row = await db.query('SELECT role FROM users WHERE id = $1', [res.body.user.id]);
      assert.strictEqual(row.rows[0].role, 'LITIGANT');
    });

    await testAsync('Public Registration: Ignores role=SME_ADMIN and forces role=LITIGANT', async () => {
      const email = `sme_attempt_${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const res = await makeRequest('POST', '/auth/register', {
        fullName: 'Attacker SME',
        email,
        phoneNumber: '+919876511004',
        password: 'ValidPassword123!',
        role: 'SME_ADMIN'
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.user.role, 'LITIGANT', 'Supplied SME_ADMIN role must be forced to LITIGANT');

      trackUser(res.body.user.id, email);

      const row = await db.query('SELECT role FROM users WHERE id = $1', [res.body.user.id]);
      assert.strictEqual(row.rows[0].role, 'LITIGANT');
    });

    await testAsync('Public Registration: Rejects duplicate email with 409', async () => {
      const email = `duplicate_email_${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const first = await makeRequest('POST', '/auth/register', {
        fullName: 'First Registrant',
        email,
        phoneNumber: '+919876511005',
        password: 'ValidPassword123!'
      });
      assert.strictEqual(first.status, 201);
      trackUser(first.body.user.id, email);

      const second = await makeRequest('POST', '/auth/register', {
        fullName: 'Duplicate Registrant',
        email,
        phoneNumber: '+919876511006',
        password: 'ValidPassword123!'
      });
      assert.strictEqual(second.status, 409);
      assert.strictEqual(second.body.code, 'USER_ALREADY_EXISTS');
    });

    await testAsync('Public Registration: Rejects weak password with 400', async () => {
      const res = await makeRequest('POST', '/auth/register', {
        fullName: 'Weak Password User',
        email: `weakpass_${Date.now()}@example.com`,
        phoneNumber: '+919876511007',
        password: '123'
      });
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.code, 'WEAK_PASSWORD');
    });

    // -------------------------------------------------------------------------
    // Suite 3: Controlled Advocate Onboarding
    // -------------------------------------------------------------------------
    console.log('\n[Suite 3: Controlled Advocate Onboarding Flow]');

    let testAdvocateEmail, testAdvocatePassword, testAdvocateEnrolment, testAdvocateUserId, testAdvocateToken;
    await testAsync('Controlled Advocate Registration: Creates ADVOCATE with PENDING verification', async () => {
      testAdvocateEmail = `verified.advocate.${Date.now()}_${Math.random().toString(36).substring(7)}@example.in`;
      testAdvocatePassword = 'AdvocatePass#2026';
      testAdvocateEnrolment = `KAR/${Math.floor(1000 + Math.random() * 8999)}/${Date.now().toString().slice(-4)}`;

      const res = await makeRequest('POST', '/auth/register-advocate', {
        fullName: 'Adv. Ramesh Hegde',
        email: testAdvocateEmail,
        phoneNumber: '+919845012345',
        password: testAdvocatePassword,
        barEnrolmentNo: testAdvocateEnrolment,
        barState: 'Karnataka',
        enrolmentYear: 2015,
        primaryCourt: 'High Court of Karnataka',
        admittedCourts: ['High Court of Karnataka', 'City Civil Court Bengaluru'],
        practiceAreas: ['CONSTITUTIONAL', 'COMMERCIAL', 'CIVIL'],
        languagesSpoken: ['kn', 'en']
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.user.role, 'ADVOCATE');
      assert.strictEqual(res.body.advocate.verification_status, 'PENDING');
      assert.strictEqual(res.body.advocate.bar_enrolment_no, testAdvocateEnrolment);
      assert.strictEqual(res.body.advocate.is_accepting_matters, false);

      testAdvocateUserId = res.body.user.id;
      testAdvocateToken = res.body.token;
      trackAdvocate(testAdvocateUserId);
      trackUser(testAdvocateUserId, testAdvocateEmail);

      // Verify HTTP-only cookie was issued
      const cookie = extractCookie(res.cookies, 'legalconnect_refresh');
      assert.ok(cookie, 'legalconnect_refresh cookie must be set');
      assert.strictEqual(cookie.isHttpOnly, true);
    });

    await testAsync('Controlled Advocate Registration: Rejects duplicate Bar enrolment with 409', async () => {
      const res = await makeRequest('POST', '/auth/register-advocate', {
        fullName: 'Adv. Imposter',
        email: `imposter.${Date.now()}@example.in`,
        phoneNumber: '+919845099999',
        password: 'AdvocatePass#2026',
        barEnrolmentNo: testAdvocateEnrolment, // Duplicate
        barState: 'Karnataka'
      });
      assert.strictEqual(res.status, 409);
      assert.strictEqual(res.body.code, 'BAR_ENROLMENT_EXISTS');
    });

    // -------------------------------------------------------------------------
    // Suite 4: Admin Provisioning (No Public Endpoint)
    // -------------------------------------------------------------------------
    console.log('\n[Suite 4: Administrative User Provisioning]');

    let testAdminEmail, testAdminPassword, testAdminUserId, testAdminToken;
    await testAsync('Admin Provisioning: provisionAdminUser creates SYSTEM_ADMIN credentials', async () => {
      testAdminEmail = `sec.admin.${Date.now()}_${Math.random().toString(36).substring(7)}@legalconnect.in`;
      testAdminPassword = 'AdminPass#2026Secure';

      const adminUser = await provisionAdminUser({
        fullName: 'Lead Security Administrator',
        email: testAdminEmail,
        password: testAdminPassword,
        phoneNumber: '+919876500010',
        role: 'SYSTEM_ADMIN'
      });

      assert.strictEqual(adminUser.role, 'SYSTEM_ADMIN');
      assert.strictEqual(adminUser.email, testAdminEmail);
      testAdminUserId = adminUser.id;
      trackUser(testAdminUserId, testAdminEmail);

      // Verify in DB
      const row = await db.query('SELECT role, is_active FROM users WHERE id = $1', [adminUser.id]);
      assert.strictEqual(row.rows[0].role, 'SYSTEM_ADMIN');
      assert.strictEqual(row.rows[0].is_active, true);

      // Admin login to get admin token for later tests
      const loginRes = await makeRequest('POST', '/auth/login', {
        email: testAdminEmail,
        password: testAdminPassword
      });
      assert.strictEqual(loginRes.status, 200);
      testAdminToken = loginRes.body.token;
    });

    // -------------------------------------------------------------------------
    // Suite 5: Login, Session Persistence, and HTTP-Only Cookies
    // -------------------------------------------------------------------------
    console.log('\n[Suite 5: Login & Persistent Session Management]');

    let litigantSessionEmail, litigantSessionPassword, litigantCookie, litigantAccessToken, litigantUserId;

    await testAsync('Login: Establishes session, hashes refresh token, and sets HTTP-only cookie', async () => {
      litigantSessionEmail = `session.litigant.${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      litigantSessionPassword = 'MySecretPass#2026';

      // Register litigant first
      const reg = await makeRequest('POST', '/auth/register', {
        fullName: 'Kavitha Rao',
        email: litigantSessionEmail,
        phoneNumber: '+919876522001',
        password: litigantSessionPassword
      });
      assert.strictEqual(reg.status, 201);
      litigantUserId = reg.body.user.id;
      trackUser(litigantUserId, litigantSessionEmail);

      // Perform clean login
      const loginRes = await makeRequest('POST', '/auth/login', {
        email: litigantSessionEmail,
        password: litigantSessionPassword
      });

      assert.strictEqual(loginRes.status, 200);
      assert.ok(loginRes.body.token, 'Must return short-lived access JWT');
      assert.strictEqual(loginRes.body.user.email, litigantSessionEmail);
      litigantAccessToken = loginRes.body.token;

      // Assert cookie properties
      const cookie = extractCookie(loginRes.cookies, 'legalconnect_refresh');
      assert.ok(cookie, 'Response must include Set-Cookie for legalconnect_refresh');
      assert.strictEqual(cookie.isHttpOnly, true, 'Cookie must be HttpOnly');
      assert.strictEqual(cookie.isSameSiteStrict, true, 'Cookie must have SameSite=Strict');
      assert.strictEqual(cookie.path, '/', 'Cookie must have Path=/');

      litigantCookie = `${cookie.name}=${cookie.value}`;

      // Verify database persistence: check user_sessions table
      const expectedHash = hashRefreshToken(cookie.value);
      const sessionRows = await db.query(
        'SELECT id, user_id, refresh_token_hash, expires_at, revoked_at FROM user_sessions WHERE refresh_token_hash = $1',
        [expectedHash]
      );

      assert.strictEqual(sessionRows.rows.length, 1, 'Exactly one active session row must exist for this token hash');
      assert.strictEqual(sessionRows.rows[0].user_id, litigantUserId);
      assert.strictEqual(sessionRows.rows[0].revoked_at, null);
      assert.ok(new Date(sessionRows.rows[0].expires_at) > new Date());
      trackSession(sessionRows.rows[0].id);

      // Assert raw token is NEVER stored in database
      const rawMatch = await db.query(
        'SELECT id FROM user_sessions WHERE refresh_token_hash = $1',
        [cookie.value]
      );
      assert.strictEqual(rawMatch.rows.length, 0, 'Raw token must NEVER match stored refresh_token_hash');
    });

    await testAsync('Login: Rejects invalid password with 401', async () => {
      const res = await makeRequest('POST', '/auth/login', {
        email: litigantSessionEmail,
        password: 'IncorrectPassword#999'
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.code, 'INVALID_CREDENTIALS');
    });

    await testAsync('Login: Rejects non-existent email with 401', async () => {
      const res = await makeRequest('POST', '/auth/login', {
        email: 'nobody@legalconnect.notfound',
        password: 'SomePassword123!'
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.code, 'INVALID_CREDENTIALS');
    });

    await testAsync('Login: Rejects deactivated / suspended user with 403', async () => {
      const deactEmail = `deactivated.${Date.now()}_${Math.random().toString(36).substring(7)}@example.com`;
      const reg = await makeRequest('POST', '/auth/register', {
        fullName: 'Suspended Litigant',
        email: deactEmail,
        phoneNumber: '+919876533001',
        password: 'ActivePass#2026'
      });
      assert.strictEqual(reg.status, 201);
      trackUser(reg.body.user.id, deactEmail);

      // Deactivate user in database
      await db.query('UPDATE users SET is_active = FALSE WHERE id = $1', [reg.body.user.id]);

      const loginRes = await makeRequest('POST', '/auth/login', {
        email: deactEmail,
        password: 'ActivePass#2026'
      });

      assert.strictEqual(loginRes.status, 403);
      assert.strictEqual(loginRes.body.code, 'ACCOUNT_INACTIVE');
    });

    // -------------------------------------------------------------------------
    // Suite 6: Refresh Token Security, Rotation & Replay Mitigation
    // -------------------------------------------------------------------------
    console.log('\n[Suite 6: Refresh Token Security, Rotation & Replay Mitigation]');

    let rotatedCookie;
    await testAsync('Session Refresh: Rotates refresh token, invalidates old token, and returns new JWT', async () => {
      const refreshRes = await makeRequest('POST', '/auth/refresh', null, null, litigantCookie);

      assert.strictEqual(refreshRes.status, 200);
      assert.ok(refreshRes.body.token, 'Must return fresh access JWT');
      assert.strictEqual(refreshRes.body.user.id, litigantUserId);

      // Verify replacement cookie
      const newCookie = extractCookie(refreshRes.cookies, 'legalconnect_refresh');
      assert.ok(newCookie, 'Must set new legalconnect_refresh cookie');
      assert.notStrictEqual(newCookie.value, litigantCookie.split('=')[1], 'Refreshed token must be distinct from prior token');

      rotatedCookie = `${newCookie.name}=${newCookie.value}`;

      // Check database: old session must now have revoked_at != null
      const oldHash = hashRefreshToken(litigantCookie.split('=')[1]);
      const oldSession = await db.query('SELECT id, revoked_at FROM user_sessions WHERE refresh_token_hash = $1', [oldHash]);
      assert.strictEqual(oldSession.rows.length, 1);
      assert.ok(oldSession.rows[0].revoked_at !== null, 'Previous session token must be revoked');
      trackSession(oldSession.rows[0].id);

      // New session must be active
      const newHash = hashRefreshToken(newCookie.value);
      const newSession = await db.query('SELECT id, revoked_at FROM user_sessions WHERE refresh_token_hash = $1', [newHash]);
      assert.strictEqual(newSession.rows.length, 1);
      assert.strictEqual(newSession.rows[0].revoked_at, null, 'New rotated session must be unrevoked');
      trackSession(newSession.rows[0].id);
    });

    await testAsync('Refresh Security: Rejects header-only (x-refresh-token) refresh attempt without cookie', async () => {
      const rawToken = rotatedCookie.split('=')[1];
      // Send raw refresh token ONLY in x-refresh-token header without any Cookie header
      const headerOnlyRes = await makeRequest(
        'POST',
        '/auth/refresh',
        null,
        null,
        null, // No cookie!
        { 'x-refresh-token': rawToken }
      );

      assert.strictEqual(headerOnlyRes.status, 401, 'Header-only refresh attempt must be denied');
      assert.strictEqual(headerOnlyRes.body.code, 'MISSING_REFRESH_TOKEN');
      assert.ok(
        headerOnlyRes.body.message.includes('cookie'),
        'Message must explicitly require HTTP-only refresh cookie'
      );
    });

    await testAsync('Session Refresh: Replaying already-revoked refresh token triggers reuse detection and revokes ALL user sessions', async () => {
      // Replay the OLD revoked token (litigantCookie)
      const replayRes = await makeRequest('POST', '/auth/refresh', null, null, litigantCookie);

      assert.strictEqual(replayRes.status, 401);
      assert.ok(
        replayRes.body.code === 'SESSION_REUSE_DETECTED' || replayRes.body.code === 'TOKEN_REUSE_DETECTED',
        'Should return session reuse error code'
      );

      // Verify that reuse detection revoked ALL sessions for this user
      const activeSessions = await db.query(
        'SELECT id FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL',
        [litigantUserId]
      );
      assert.strictEqual(activeSessions.rows.length, 0, 'All active sessions for user must be terminated after reuse event');

      // Even the previously valid rotatedCookie should now fail
      const subsequentRes = await makeRequest('POST', '/auth/refresh', null, null, rotatedCookie);
      assert.strictEqual(subsequentRes.status, 401);
    });

    await testAsync('Session Refresh: Rejects expired session token with 401', async () => {
      // Create an expired session directly in DB
      const expiredRawToken = crypto.randomBytes(32).toString('hex');
      const expiredHash = hashRefreshToken(expiredRawToken);
      const pastDate = new Date(Date.now() - 3600 * 1000); // 1 hour ago

      const insertRes = await db.query(
        `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at)
         VALUES ($1, $2, $3)
         RETURNING id;`,
        [litigantUserId, expiredHash, pastDate]
      );
      trackSession(insertRes.rows[0].id);

      const expiredCookie = `legalconnect_refresh=${expiredRawToken}`;
      const refreshRes = await makeRequest('POST', '/auth/refresh', null, null, expiredCookie);

      assert.strictEqual(refreshRes.status, 401);
      assert.strictEqual(refreshRes.body.code, 'INVALID_REFRESH_TOKEN');

      // Session should now be marked revoked
      const check = await db.query('SELECT revoked_at FROM user_sessions WHERE id = $1', [insertRes.rows[0].id]);
      assert.ok(check.rows[0].revoked_at !== null, 'Expired session must be marked revoked');
    });

    // -------------------------------------------------------------------------
    // Suite 7: Logout & Session Revocation
    // -------------------------------------------------------------------------
    console.log('\n[Suite 7: Logout & Explicit Session Revocation]');

    await testAsync('Logout: Revokes current session and clears HTTP-only cookie', async () => {
      // Log in fresh
      const loginRes = await makeRequest('POST', '/auth/login', {
        email: litigantSessionEmail,
        password: litigantSessionPassword
      });
      assert.strictEqual(loginRes.status, 200);
      const sessionCookie = extractCookie(loginRes.cookies, 'legalconnect_refresh');
      const cookieHeader = `${sessionCookie.name}=${sessionCookie.value}`;

      // Call logout
      const logoutRes = await makeRequest('POST', '/auth/logout', null, null, cookieHeader);
      assert.strictEqual(logoutRes.status, 200);
      assert.strictEqual(logoutRes.body.ok, true);

      // Verify cookie cleared in response (maxAge <= 0 or expires in past)
      const clearedCookie = extractCookie(logoutRes.cookies, 'legalconnect_refresh');
      assert.ok(clearedCookie, 'Set-Cookie header must be sent to clear the cookie');
      assert.ok(clearedCookie.value === '' || /max-age=0/i.test(clearedCookie.raw) || /expires=/i.test(clearedCookie.raw));

      // Verify session revoked in database
      const tokenHash = hashRefreshToken(sessionCookie.value);
      const row = await db.query('SELECT id, revoked_at FROM user_sessions WHERE refresh_token_hash = $1', [tokenHash]);
      assert.strictEqual(row.rows.length, 1);
      assert.ok(row.rows[0].revoked_at !== null, 'Session must be revoked in database');
      trackSession(row.rows[0].id);
    });

    // -------------------------------------------------------------------------
    // Suite 8: Advocate Verification Security (Requirement 5)
    // -------------------------------------------------------------------------
    console.log('\n[Suite 8: Advocate Verification Status & Privileged Access Control]');

    await testAsync('Advocate Verification: PENDING advocate login is allowed for onboarding', async () => {
      const loginRes = await makeRequest('POST', '/auth/login', {
        email: testAdvocateEmail,
        password: testAdvocatePassword
      });
      assert.strictEqual(loginRes.status, 200, 'Pending advocate must be allowed to log in');
      assert.strictEqual(loginRes.body.user.role, 'ADVOCATE');
      testAdvocateToken = loginRes.body.token;
    });

    await testAsync('Advocate Verification: PENDING advocate denied access to advocate matters workspace (GET /matters)', async () => {
      const res = await makeRequest('GET', '/matters', null, testAdvocateToken);
      assert.strictEqual(res.status, 403, 'Unverified advocate must receive HTTP 403 when entering advocate matters workspace');
      assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
    });

    // Create a sample matter to test advocate access denial
    let sampleMatterId;
    await testAsync('Setup: Create sample matter for authorization testing', async () => {
      const mRes = await db.query(
        `INSERT INTO matters (reference_number, title, matter_type, status, primary_seeker_id, assigned_advocate_id, jurisdiction_state, jurisdiction_district)
         VALUES ($1, $2, 'CHEQUE_DISHONOUR_NI138', 'SEEKER_CONSENTED', $3, $4, 'Karnataka', 'Bengaluru Urban')
         RETURNING id;`,
        [`TEST-MTR-${Date.now()}`, 'NI 138 Matter Test', litigantUserId, testAdvocateUserId]
      );
      sampleMatterId = mRes.rows[0].id;
      trackMatter(sampleMatterId);
    });

    await testAsync('Advocate Verification: PENDING advocate denied privileged matter operations (GET /matters/:id)', async () => {
      const res = await makeRequest('GET', `/matters/${sampleMatterId}`, null, testAdvocateToken);
      assert.strictEqual(res.status, 403, 'Pending advocate must be denied matter workspace access');
      assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
    });

    await testAsync('Advocate Verification: Admin transitions advocate status to VERIFIED', async () => {
      const res = await makeRequest(
        'PATCH',
        `/admin/advocates/${testAdvocateUserId}/status`,
        { status: 'VERIFIED', remarks: 'Bar Council credential cross-verified' },
        testAdminToken
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.advocate.verification_status, 'VERIFIED');

      // Verify in DB
      const check = await db.query('SELECT verification_status FROM advocates WHERE id = $1', [testAdvocateUserId]);
      assert.strictEqual(check.rows[0].verification_status, 'VERIFIED');
    });

    await testAsync('Advocate Verification: VERIFIED advocate can access advocate matters workspace (GET /matters)', async () => {
      // Re-login to get updated token
      const loginRes = await makeRequest('POST', '/auth/login', {
        email: testAdvocateEmail,
        password: testAdvocatePassword
      });
      assert.strictEqual(loginRes.status, 200);
      testAdvocateToken = loginRes.body.token;

      const res = await makeRequest('GET', '/matters', null, testAdvocateToken);
      assert.strictEqual(res.status, 200, 'Verified advocate must successfully access matters workspace');
      assert.ok(Array.isArray(res.body));
    });

    await testAsync('Advocate Verification: VERIFIED advocate can access assigned matter detail', async () => {
      const res = await makeRequest('GET', `/matters/${sampleMatterId}`, null, testAdvocateToken);
      assert.strictEqual(res.status, 200, 'Verified assigned advocate must have access to matter workspace');
      assert.strictEqual(res.body.id, sampleMatterId);
    });

    await testAsync('Advocate Verification: REJECTED advocate denied matter operations', async () => {
      // Transition advocate to REJECTED in database
      await db.query("UPDATE advocates SET verification_status = 'REJECTED' WHERE id = $1", [testAdvocateUserId]);

      const res = await makeRequest('GET', `/matters/${sampleMatterId}`, null, testAdvocateToken);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
    });

    await testAsync('Advocate Verification: SUSPENDED advocate denied matter operations', async () => {
      // Transition advocate to SUSPENDED in database
      await db.query("UPDATE advocates SET verification_status = 'SUSPENDED' WHERE id = $1", [testAdvocateUserId]);

      const res = await makeRequest('GET', `/matters/${sampleMatterId}`, null, testAdvocateToken);
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, 'ADVOCATE_NOT_VERIFIED');
    });

    // -------------------------------------------------------------------------
    // Suite 9: Identity Endpoint (GET /auth/me) Sanitization
    // -------------------------------------------------------------------------
    console.log('\n[Suite 9: Identity Endpoint Sanitization]');

    await testAsync('GET /auth/me: Returns safe profile with zero sensitive credential leakage', async () => {
      const meRes = await makeRequest('GET', '/auth/me', null, testAdminToken);
      assert.strictEqual(meRes.status, 200);

      const user = meRes.body;
      assert.strictEqual(user.email, testAdminEmail);
      assert.strictEqual(user.role, 'SYSTEM_ADMIN');
      assert.strictEqual(typeof user.id, 'string');

      // Verify zero sensitive data is returned
      assert.strictEqual(user.password, undefined);
      assert.strictEqual(user.password_hash, undefined);
      assert.strictEqual(user.passwordHash, undefined);
      assert.strictEqual(user.salt, undefined);
      assert.strictEqual(user.phone_hash, undefined);
      assert.strictEqual(user.phoneHash, undefined);
    });

    // -------------------------------------------------------------------------
    // Suite 10: Authentication Audit Logging
    // -------------------------------------------------------------------------
    console.log('\n[Suite 10: Authentication Audit Trail Verification]');

    await testAsync('Audit Trail: Successfully records auth events into audit_ledger table', async () => {
      const auditRows = await db.query(
        `SELECT action_type, entity_affected, client_ip FROM audit_ledger
         WHERE action_type IN ('AUTH_REGISTER_SUCCESS', 'AUTH_LOGIN_SUCCESS', 'AUTH_LOGIN_FAILURE', 'AUTH_REFRESH', 'AUTH_LOGOUT', 'AUTH_SESSION_REVOKED')
         ORDER BY sequence_id DESC LIMIT 50;`
      );

      assert.ok(auditRows.rows.length > 0, 'Audit records must be persisted');
      const actionTypes = new Set(auditRows.rows.map(r => r.action_type));

      assert.ok(actionTypes.has('AUTH_REGISTER_SUCCESS'), 'AUTH_REGISTER_SUCCESS must be recorded');
      assert.ok(actionTypes.has('AUTH_LOGIN_SUCCESS'), 'AUTH_LOGIN_SUCCESS must be recorded');
      assert.ok(actionTypes.has('AUTH_LOGIN_FAILURE'), 'AUTH_LOGIN_FAILURE must be recorded');
      assert.ok(actionTypes.has('AUTH_REFRESH'), 'AUTH_REFRESH must be recorded');
      assert.ok(actionTypes.has('AUTH_LOGOUT'), 'AUTH_LOGOUT must be recorded');
      assert.ok(actionTypes.has('AUTH_SESSION_REVOKED'), 'AUTH_SESSION_REVOKED must be recorded');
    });

    // -------------------------------------------------------------------------
    // Suite 11: Dedicated Auth Rate Limiting
    // -------------------------------------------------------------------------
    console.log('\n[Suite 11: Auth Rate Limiting & Brute-Force Defenses]');

    await testAsync('Auth Rate Limiter: Returns 429 TOO_MANY_REQUESTS with Retry-After when threshold exceeded', async () => {
      const targetEmail = `bruteforce.${Date.now()}@example.com`;

      // AuthRateLimiter default is 5 attempts per window
      let lastRes;
      for (let i = 0; i < 6; i++) {
        lastRes = await makeRequest('POST', '/auth/login', {
          email: targetEmail,
          password: 'WrongPassword123!'
        });
      }

      assert.strictEqual(lastRes.status, 429, '6th attempt must trigger HTTP 429');
      assert.strictEqual(lastRes.body.code, 'TOO_MANY_REQUESTS');
      assert.ok(lastRes.headers['retry-after'], 'Response must include Retry-After header');
    });

    // -------------------------------------------------------------------------
    // Suite 12: Admin Advocates Schema Fix Regression
    // -------------------------------------------------------------------------
    console.log('\n[Suite 12: Admin Advocates Schema Regression]');

    await testAsync('Admin Advocates Listing: GET /admin/advocates succeeds without SQL errors', async () => {
      const listRes = await makeRequest('GET', '/admin/advocates', null, testAdminToken);
      assert.strictEqual(listRes.status, 200);
      assert.ok(Array.isArray(listRes.body), 'Response must be an array of advocates');

      // Verify advocate from Suite 3 is listed
      const found = listRes.body.find(a => (a.barEnrolmentNo || a.bar_enrolment_no || a.barCouncilNumber) === testAdvocateEnrolment);
      assert.ok(found, 'Created advocate must be in admin list');
      assert.strictEqual(found.barState || found.bar_state, 'Karnataka');
    });

    // -------------------------------------------------------------------------
    // Suite 13: Auth Error Message Sanitization (Requirement 6)
    // -------------------------------------------------------------------------
    console.log('\n[Suite 13: Auth Error Message Sanitization & Detail Leak Prevention]');

    await testAsync('Error Safety: Catch block errors return safe public messages without SQL/stack traces', async () => {
      // Intentionally trigger registration with bad payload types that cause internal validation failure
      const malformedRes = await makeRequest('POST', '/auth/register', {
        fullName: 12345, // invalid type
        email: null,
        phoneNumber: null,
        password: null
      });

      assert.ok(malformedRes.status >= 400);
      const resBody = JSON.stringify(malformedRes.body);

      // Verify zero SQL keywords or stack trace patterns in error response
      assert.strictEqual(/SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|relation|column/i.test(resBody), false, 'Must not leak SQL internals');
      assert.strictEqual(/Error:|\.js:|\/opt\/|at\s+/i.test(resBody), false, 'Must not leak stack traces');
    });

  } finally {
    if (server) {
      server.close();
    }

    // =========================================================================
    // STAGE 2: TEST CLEANUP (Requirement 2)
    // =========================================================================
    console.log('\n================================================================');
    console.log('[Cleanup Phase: Purging test-created data from isolated database]');
    console.log('================================================================');

    try {
      // 1. Delete test matters
      if (tracked.matterIds.size > 0) {
        const mIds = Array.from(tracked.matterIds);
        await db.query('DELETE FROM matters WHERE id = ANY($1)', [mIds]);
      }

      // 2. Delete test user sessions
      if (tracked.sessionIds.size > 0 || tracked.userIds.size > 0) {
        const uIds = Array.from(tracked.userIds);
        const sIds = Array.from(tracked.sessionIds);
        await db.query('DELETE FROM user_sessions WHERE user_id = ANY($1) OR id = ANY($2)', [uIds, sIds]);
      }

      // 3. Delete test advocate records
      if (tracked.advocateIds.size > 0 || tracked.userIds.size > 0) {
        const aIds = Array.from(new Set([...tracked.advocateIds, ...tracked.userIds]));
        await db.query('DELETE FROM advocates WHERE id = ANY($1)', [aIds]);
      }

      // 4. Delete test auth credentials
      if (tracked.userIds.size > 0) {
        const uIds = Array.from(tracked.userIds);
        await db.query('DELETE FROM auth_credentials WHERE user_id = ANY($1)', [uIds]);
      }

      // 5. Delete test audit ledger records
      if (tracked.userIds.size > 0) {
        const uIds = Array.from(tracked.userIds);
        await db.query('DELETE FROM audit_ledger WHERE actor_user_id = ANY($1) OR entity_id = ANY($1)', [uIds]);
      }

      // 6. Delete test users
      if (tracked.userIds.size > 0 || tracked.emails.size > 0) {
        const uIds = Array.from(tracked.userIds);
        const emails = Array.from(tracked.emails);
        await db.query('DELETE FROM users WHERE id = ANY($1) OR email = ANY($2)', [uIds, emails]);
      }

      // 7. Verify test database is clean of test-created users
      if (tracked.userIds.size > 0) {
        const remaining = await db.query('SELECT COUNT(*) as count FROM users WHERE id = ANY($1)', [Array.from(tracked.userIds)]);
        assert.strictEqual(parseInt(remaining.rows[0].count, 10), 0, 'All test users must be cleaned up');
      }

      console.log('  [CLEANUP COMPLETED] Test database successfully cleaned up.');
    } catch (cleanupErr) {
      console.error('  [CLEANUP ERROR]:', cleanupErr.message);
    }
  }

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed}/${total} TESTS PASSED (100%)`);
  console.log('================================================================\n');
}

runTests().catch(err => {
  console.error('\nTEST RUN FAILED:', err);
  process.exit(1);
});
