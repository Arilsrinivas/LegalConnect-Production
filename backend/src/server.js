/**
 * LegalConnect Production Backend Server
 * Standard: Express 5 • PostgreSQL 16 • OpenAPI 3.1
 */

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const { getDatabase } = require('./db');

const {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  generateToken,
  getRefreshCookieOptions,
  createSession,
  rotateSession,
  revokeSession,
  authLimiter,
  authenticate,
  requireRole,
  requireVerifiedAdvocate,
  authorizeMatterAccess,
  authorizeDocumentAccess
} = require('./auth');
const { recordAuditEvent } = require('./audit');

const intake = require('./modules/intake');
const advocates = require('./modules/advocates');
const matters = require('./modules/matters');
const casegraph = require('./modules/casegraph');
const evidence = require('./modules/evidence');
const casesolver = require('./modules/casesolver');
const authoritative = require('./modules/authoritative');
const appointments = require('./modules/appointments');
const notifications = require('./modules/notifications');
const payments = require('./modules/payments');
const cnr = require('./modules/cnr');
const admin = require('./modules/admin');
const conversation = require('./modules/conversation');
const { createApiRateLimiter } = require('./middleware/rateLimiter');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB vault limit
});

const app = express();

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const items = cookieHeader.split(';');
  for (const item of items) {
    const [name, ...rest] = item.trim().split('=');
    if (name) {
      cookies[name] = decodeURIComponent(rest.join('='));
    }
  }
  return cookies;
}

// Middleware
const configuredCorsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

const corsOptions = config.isProduction
  ? {
      origin: configuredCorsOrigins.length ? configuredCorsOrigins : false,
      credentials: true
    }
  : {
      origin: true,
      credentials: true
    };

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  req.cookies = parseCookies(req.headers.cookie);
  next();
});

// Request ID Injection
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

function requireAuthRateLimit(req, res, next) {
  const key = authLimiter.getKey(req);
  const check = authLimiter.check(key);
  if (!check.allowed) {
    res.setHeader('Retry-After', check.retryAfterSeconds);
    return res.status(429).json({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many authentication attempts. Please try again after 15 minutes.'
    });
  }
  next();
}

const intakeRagRateLimiter = createApiRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  name: 'intake-rag-api'
});


// 1. SYSTEM READINESS & HEALTH
app.get(['/health', '/v1/health'], (req, res) => {
  res.status(200).json({
    status: 'ok',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get(['/ready', '/v1/ready'], async (req, res) => {
  try {
    const db = await getDatabase();
    await db.query('SELECT 1;');
    res.status(200).json({ status: 'ready', database: db.type, timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'not_ready', error: err.message });
  }
});

// 2. AUTHENTICATION & USER MANAGEMENT
app.post(['/auth/register', '/v1/auth/register'], requireAuthRateLimit, async (req, res) => {
  try {
    const { fullName, email, phoneNumber, password, preferredLanguage = 'en' } = req.body;
    // CRITICAL SECURITY FIX: Never trust client-supplied role for public signup. Always force LITIGANT.
    const role = 'LITIGANT';

    if (!fullName || !email || !password || !phoneNumber) {
      return res.status(400).json({ code: 'INVALID_REGISTRATION', message: 'fullName, email, password, and phoneNumber are required' });
    }

    const passCheck = validatePasswordStrength(password);
    if (!passCheck.isValid) {
      return res.status(400).json({ code: 'WEAK_PASSWORD', message: passCheck.message });
    }

    const db = await getDatabase();
    const normalizedEmail = email.toLowerCase().trim();

    // Check if account already exists
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ code: 'USER_ALREADY_EXISTS', message: 'An account with this email already exists' });
    }

    const phoneHash = crypto.createHash('sha256').update(phoneNumber).digest('hex');
    const maskedPhone = phoneNumber.slice(0, 3) + 'XXXXX' + phoneNumber.slice(-2);

    const userRes = await db.query(
      `INSERT INTO users (role, full_name, email, phone_number_masked, phone_hash, preferred_language)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, role, full_name, email, phone_number_masked, preferred_language, created_at;`,
      [role, fullName, normalizedEmail, maskedPhone, phoneHash, preferredLanguage]
    );
    const user = userRes.rows[0];

    const { salt, hash } = await hashPassword(password);
    await db.query(
      `INSERT INTO auth_credentials (user_id, password_hash, salt) VALUES ($1, $2, $3);`,
      [user.id, hash, salt]
    );

    // Create session & HTTP-only refresh cookie
    const session = await createSession({
      userId: user.id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      db
    });
    res.cookie('legalconnect_refresh', session.rawRefreshToken, getRefreshCookieOptions());

    const token = generateToken(user);

    await recordAuditEvent({
      matterId: null,
      actorUserId: user.id,
      actionType: 'AUTH_REGISTER_SUCCESS',
      entityAffected: 'users',
      entityId: user.id,
      currentState: { id: user.id, role: user.role, email: user.email },
      clientIp: req.ip || '127.0.0.1'
    });

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('[AUTH ERROR] Registration failed:', err);
    res.status(500).json({ code: 'REGISTRATION_FAILED', message: 'Registration failed due to an internal error. Please try again.' });
  }
});

// Controlled Advocate Onboarding Flow (Role = ADVOCATE, verification = PENDING)
app.post(['/auth/register-advocate', '/v1/auth/register-advocate'], requireAuthRateLimit, async (req, res) => {
  try {
    const {
      fullName,
      email,
      phoneNumber,
      password,
      barEnrolmentNo,
      barState = 'Karnataka',
      enrolmentYear = 2020,
      primaryCourt = 'District Court',
      admittedCourts = [],
      academicDegrees = ['LL.B'],
      practiceAreas = [],
      languagesSpoken = ['en'],
      preferredLanguage = 'en'
    } = req.body;

    if (!fullName || !email || !password || !phoneNumber || !barEnrolmentNo || !barState) {
      return res.status(400).json({
        code: 'INVALID_ADVOCATE_REGISTRATION',
        message: 'fullName, email, password, phoneNumber, barEnrolmentNo, and barState are required'
      });
    }

    const passCheck = validatePasswordStrength(password);
    if (!passCheck.isValid) {
      return res.status(400).json({ code: 'WEAK_PASSWORD', message: passCheck.message });
    }

    const db = await getDatabase();
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ code: 'USER_ALREADY_EXISTS', message: 'An account with this email already exists' });
    }

    const existingBar = await db.query('SELECT id FROM advocates WHERE bar_enrolment_no = $1', [barEnrolmentNo]);
    if (existingBar.rows.length > 0) {
      return res.status(409).json({ code: 'BAR_ENROLMENT_EXISTS', message: 'An advocate with this Bar enrolment number is already registered' });
    }

    const phoneHash = crypto.createHash('sha256').update(phoneNumber).digest('hex');
    const maskedPhone = phoneNumber.slice(0, 3) + 'XXXXX' + phoneNumber.slice(-2);
    const enrolmentDate = req.body.enrolmentDate || `${enrolmentYear}-01-01`;

    const result = await db.withTransaction(async (client) => {
      // 1. Create user with role ADVOCATE
      const userRes = await client.query(
        `INSERT INTO users (role, full_name, email, phone_number_masked, phone_hash, preferred_language)
         VALUES ('ADVOCATE', $1, $2, $3, $4, $5)
         RETURNING id, role, full_name, email, phone_number_masked, preferred_language, created_at;`,
        [fullName, normalizedEmail, maskedPhone, phoneHash, preferredLanguage]
      );
      const user = userRes.rows[0];

      // 2. Hash & store credentials
      const { salt, hash } = await hashPassword(password);
      await client.query(
        `INSERT INTO auth_credentials (user_id, password_hash, salt) VALUES ($1, $2, $3);`,
        [user.id, hash, salt]
      );

      // 3. Create advocate profile with verification_status = PENDING
      const advRes = await client.query(
        `INSERT INTO advocates
         (id, bar_enrolment_no, bar_state, enrolment_date, primary_court, admitted_courts, academic_degrees, practice_areas, languages_spoken, verification_status, is_accepting_matters)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING', FALSE)
         RETURNING *;`,
        [user.id, barEnrolmentNo, barState, enrolmentDate, primaryCourt, admittedCourts, academicDegrees, practiceAreas, languagesSpoken]
      );

      return { user, advocate: advRes.rows[0] };
    });

    const session = await createSession({
      userId: result.user.id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      db
    });
    res.cookie('legalconnect_refresh', session.rawRefreshToken, getRefreshCookieOptions());

    const token = generateToken(result.user);

    await recordAuditEvent({
      matterId: null,
      actorUserId: result.user.id,
      actionType: 'AUTH_REGISTER_SUCCESS',
      entityAffected: 'users',
      entityId: result.user.id,
      currentState: { id: result.user.id, role: 'ADVOCATE', email: result.user.email, barEnrolmentNo, verificationStatus: 'PENDING' },
      clientIp: req.ip || '127.0.0.1'
    });

    await recordAuditEvent({
      matterId: null,
      actorUserId: result.user.id,
      actionType: 'ADVOCATE_PROFILE_CREATED',
      entityAffected: 'advocates',
      entityId: result.user.id,
      currentState: { advocateId: result.user.id, barEnrolmentNo, barState, verificationStatus: 'PENDING' },
      clientIp: req.ip || '127.0.0.1'
    });

    res.status(201).json({
      user: result.user,
      advocate: result.advocate,
      token,
      message: 'Advocate account created. Bar Council verification pending appraisal.'
    });
  } catch (err) {
    console.error('[AUTH ERROR] Advocate registration failed:', err);
    res.status(500).json({ code: 'ADVOCATE_REGISTRATION_FAILED', message: 'Advocate registration failed due to an internal error. Please try again.' });
  }
});

app.post(['/auth/login', '/v1/auth/login'], requireAuthRateLimit, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ code: 'MISSING_CREDENTIALS', message: 'Email and password are required' });
    }

    const db = await getDatabase();
    const normalizedEmail = email.toLowerCase().trim();

    const userRes = await db.query(
      `SELECT u.id, u.role, u.full_name, u.email, u.is_active, c.password_hash, c.salt
       FROM users u
       JOIN auth_credentials c ON u.id = c.user_id
       WHERE u.email = $1;`,
      [normalizedEmail]
    );

    const emailHash = crypto.createHash('sha256').update(normalizedEmail).digest('hex');

    if (userRes.rows.length === 0) {
      await recordAuditEvent({
        matterId: null,
        actorUserId: null,
        actionType: 'AUTH_LOGIN_FAILURE',
        entityAffected: 'users',
        currentState: { emailHash, reason: 'USER_NOT_FOUND' },
        clientIp: req.ip || '127.0.0.1'
      });
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const user = userRes.rows[0];

    if (!user.is_active) {
      await recordAuditEvent({
        matterId: null,
        actorUserId: user.id,
        actionType: 'AUTH_LOGIN_FAILURE',
        entityAffected: 'users',
        entityId: user.id,
        currentState: { emailHash, reason: 'USER_INACTIVE' },
        clientIp: req.ip || '127.0.0.1'
      });
      return res.status(403).json({ code: 'ACCOUNT_INACTIVE', message: 'Account is inactive or suspended. Please contact support.' });
    }

    const isMatch = await verifyPassword(password, user.salt, user.password_hash);
    if (!isMatch) {
      await recordAuditEvent({
        matterId: null,
        actorUserId: user.id,
        actionType: 'AUTH_LOGIN_FAILURE',
        entityAffected: 'users',
        entityId: user.id,
        currentState: { emailHash, reason: 'BAD_PASSWORD' },
        clientIp: req.ip || '127.0.0.1'
      });
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    // Success: reset rate limit for this user
    authLimiter.reset(authLimiter.getKey(req, normalizedEmail));

    // Create session & HTTP-only refresh cookie
    const session = await createSession({
      userId: user.id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      db
    });
    res.cookie('legalconnect_refresh', session.rawRefreshToken, getRefreshCookieOptions());

    const token = generateToken(user);

    await recordAuditEvent({
      matterId: null,
      actorUserId: user.id,
      actionType: 'AUTH_LOGIN_SUCCESS',
      entityAffected: 'users',
      entityId: user.id,
      currentState: { id: user.id, role: user.role, email: user.email },
      clientIp: req.ip || '127.0.0.1'
    });

    res.status(200).json({
      user: {
        id: user.id,
        role: user.role,
        fullName: user.full_name,
        email: user.email
      },
      token
    });
  } catch (err) {
    console.error('[AUTH ERROR] Login failed:', err);
    res.status(500).json({ code: 'LOGIN_FAILED', message: 'Login failed due to an internal error. Please try again.' });
  }
});

app.post(['/auth/refresh', '/v1/auth/refresh'], async (req, res) => {
  try {
    let rawRefreshToken = (req.cookies && req.cookies.legalconnect_refresh) || null;

    // Reject header-only refresh attempts in production.
    // Non-production test/automated fallback is strictly gated by an explicit environment flag
    // and CANNOT be enabled if config.isProduction or NODE_ENV === 'production'.
    if (!rawRefreshToken && !config.isProduction && process.env.NODE_ENV !== 'production' && process.env.ALLOW_TEST_HEADER_REFRESH === 'true') {
      rawRefreshToken = req.headers['x-refresh-token'] || null;
    }

    if (!rawRefreshToken) {
      return res.status(401).json({ code: 'MISSING_REFRESH_TOKEN', message: 'No refresh token provided in HTTP-only cookie' });
    }

    const db = await getDatabase();
    const result = await rotateSession({
      rawRefreshToken,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      db
    });

    if (result.status === 'REUSE_DETECTED') {
      res.clearCookie('legalconnect_refresh', getRefreshCookieOptions());
      await recordAuditEvent({
        matterId: null,
        actorUserId: result.userId,
        actionType: 'AUTH_SESSION_REVOKED',
        entityAffected: 'user_sessions',
        currentState: { reason: 'REUSE_DETECTED', userId: result.userId },
        clientIp: req.ip || '127.0.0.1'
      });
      return res.status(401).json({
        code: 'SESSION_REUSE_DETECTED',
        message: 'Security notice: Session invalidated due to concurrent or repeated token reuse. Please log in again.'
      });
    }

    if (result.status === 'EXPIRED' || result.status === 'INVALID_TOKEN' || result.status === 'USER_INACTIVE') {
      res.clearCookie('legalconnect_refresh', getRefreshCookieOptions());
      return res.status(401).json({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has expired or is invalid. Please log in again.'
      });
    }

    // Success: issue new rotated refresh cookie
    res.cookie('legalconnect_refresh', result.newRawRefreshToken, getRefreshCookieOptions());

    await recordAuditEvent({
      matterId: null,
      actorUserId: result.user.id,
      actionType: 'AUTH_REFRESH',
      entityAffected: 'user_sessions',
      currentState: { userId: result.user.id },
      clientIp: req.ip || '127.0.0.1'
    });

    res.status(200).json({
      user: result.user,
      token: result.newAccessToken
    });
  } catch (err) {
    console.error('[AUTH ERROR] Token refresh failed:', err);
    res.status(500).json({ code: 'REFRESH_FAILED', message: 'Session refresh failed due to an internal error. Please log in again.' });
  }
});

app.post(['/auth/logout', '/v1/auth/logout'], async (req, res) => {
  try {
    let rawRefreshToken = (req.cookies && req.cookies.legalconnect_refresh) || null;
    if (!rawRefreshToken && !config.isProduction && process.env.NODE_ENV !== 'production' && process.env.ALLOW_TEST_HEADER_REFRESH === 'true') {
      rawRefreshToken = req.headers['x-refresh-token'] || null;
    }
    let actorId = null;

    if (rawRefreshToken) {
      const db = await getDatabase();
      await revokeSession({ rawRefreshToken, db });
    }

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], config.JWT_SECRET);
        actorId = decoded.id;
      } catch (e) {
        // Ignore expired or malformed access token on logout
      }
    }

    res.clearCookie('legalconnect_refresh', getRefreshCookieOptions());

    await recordAuditEvent({
      matterId: null,
      actorUserId: actorId,
      actionType: 'AUTH_LOGOUT',
      entityAffected: 'user_sessions',
      currentState: { status: 'LOGGED_OUT' },
      clientIp: req.ip || '127.0.0.1'
    });

    res.status(200).json({ ok: true, message: 'Logged out successfully' });
  } catch (err) {
    console.error('[AUTH ERROR] Logout failed:', err);
    res.status(500).json({ code: 'LOGOUT_FAILED', message: 'Logout failed due to an internal error.' });
  }
});

app.get(['/auth/me', '/v1/auth/me'], authenticate, (req, res) => {
  const profile = {
    id: req.user.id,
    role: req.user.role,
    fullName: req.user.full_name,
    email: req.user.email,
    isActive: req.user.is_active,
    ...(req.user.role === 'ADVOCATE' ? { verificationStatus: req.user.verification_status } : {})
  };
  res.status(200).json({
    ...profile,
    user: profile
  });
});


// 3. MULTILINGUAL INTAKE & DPDP CONSENT
app.post(['/intake/process', '/v1/intake/process'], intakeRagRateLimiter, intake.handleIntakeProcess);
app.post(['/consent', '/v1/consent'], authenticate, intake.handleRecordConsent);
app.get(['/consent/rights', '/v1/consent/rights'], authenticate, intake.handleDataPrincipalSummary);

// 4. VERIFIED ADVOCATES (BCI RULE 36 FACTUAL DIRECTORY) & ONBOARDING
app.get(['/advocates', '/v1/advocates'], advocates.listAdvocates);
app.get(['/advocates/me', '/v1/advocates/me'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), advocates.getMyProfile);
app.patch(['/advocates/me', '/v1/advocates/me'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), advocates.updateMyProfile);
app.post(['/advocates/me/submit', '/v1/advocates/me/submit'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), advocates.submitVerification);
app.get(['/advocates/me/documents', '/v1/advocates/me/documents'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), advocates.listMyVerificationDocuments);
app.post(['/advocates/me/documents', '/v1/advocates/me/documents'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), upload.single('file'), advocates.uploadVerificationDocument);
app.get(['/advocates/documents/:documentId', '/v1/advocates/documents/:documentId'], authenticate, advocates.getVerificationDocumentContent);
app.get(['/advocates/:id', '/v1/advocates/:id'], advocates.getAdvocateProfile);
app.post(['/advocates/verify', '/v1/advocates/verify'], authenticate, requireRole('ADVOCATE', 'SYSTEM_ADMIN'), advocates.submitVerification);

// 5. MATTERS & CASE WORKSPACES
app.get(['/matters', '/v1/matters'], authenticate, matters.listUserMatters);
app.post(['/matters', '/v1/matters'], authenticate, matters.createMatter);
app.get(['/matters/:id', '/v1/matters/:id'], authenticate, authorizeMatterAccess, matters.getMatterDetail);
app.patch(['/matters/:id/status', '/v1/matters/:id/status'], authenticate, authorizeMatterAccess, matters.transitionMatterStatus);
app.get(['/matters/:id/timeline', '/v1/matters/:id/timeline'], authenticate, authorizeMatterAccess, matters.getMatterTimeline);
app.get(['/matters/:id/messages', '/v1/matters/:id/messages'], authenticate, authorizeMatterAccess, matters.listMessages);
app.post(['/matters/:id/messages', '/v1/matters/:id/messages'], authenticate, authorizeMatterAccess, matters.postMessage);
app.post(['/matters/:id/advocate', '/v1/matters/:id/advocate'], authenticate, authorizeMatterAccess, matters.assignAdvocateToMatter);
app.get(['/matters/:id/clarifications', '/v1/matters/:id/clarifications'], authenticate, authorizeMatterAccess, intake.getClarifications);
app.post(['/matters/:id/clarifications', '/v1/matters/:id/clarifications'], authenticate, authorizeMatterAccess, intake.submitClarifications);
app.get(['/matters/:id/intake', '/v1/matters/:id/intake'], authenticate, authorizeMatterAccess, intake.getMatterIntake);

// 6. CASEGRAPH KNOWLEDGE TOPOLOGY & OPERATIONS
app.get(['/matters/:id/graph', '/v1/matters/:id/graph'], authenticate, authorizeMatterAccess, casegraph.getCaseGraphTopology);
app.post(['/matters/:id/graph/nodes', '/v1/matters/:id/graph/nodes'], authenticate, authorizeMatterAccess, casegraph.addNode);
app.post(['/matters/:id/graph/edges', '/v1/matters/:id/graph/edges'], authenticate, authorizeMatterAccess, casegraph.addEdge);
app.get(['/matters/:id/readiness', '/v1/matters/:id/readiness'], authenticate, authorizeMatterAccess, casegraph.calculateCaseReadiness);
app.get(['/matters/:id/evidence-matrix', '/v1/matters/:id/evidence-matrix'], authenticate, authorizeMatterAccess, casegraph.getEvidenceMatrix);
app.get(['/matters/:id/next-actions', '/v1/matters/:id/next-actions'], authenticate, authorizeMatterAccess, casegraph.getNextActions);
app.get(['/matters/:id/tasks', '/v1/matters/:id/tasks'], authenticate, authorizeMatterAccess, casegraph.listTasks);
app.post(['/matters/:id/tasks', '/v1/matters/:id/tasks'], authenticate, authorizeMatterAccess, casegraph.createTask);
app.patch(['/matters/:id/tasks/:taskId', '/v1/matters/:id/tasks/:taskId'], authenticate, authorizeMatterAccess, casegraph.updateTask);
app.get(['/matters/:id/deadlines', '/v1/matters/:id/deadlines'], authenticate, authorizeMatterAccess, casegraph.listDeadlines);
app.post(['/matters/:id/deadlines', '/v1/matters/:id/deadlines'], authenticate, authorizeMatterAccess, casegraph.createDeadline);
app.get(['/matters/:id/instructions', '/v1/matters/:id/instructions'], authenticate, authorizeMatterAccess, casegraph.listLawyerInstructions);
app.post(['/matters/:id/instructions', '/v1/matters/:id/instructions'], authenticate, authorizeMatterAccess, casegraph.createLawyerInstruction);
app.post(['/matters/:id/instructions/:instructionId/sign', '/v1/matters/:id/instructions/:instructionId/sign'], authenticate, authorizeMatterAccess, casegraph.signLawyerInstruction);

// 7. EVIDENCE VAULT & BSA 2023 SEC 63 CERTIFICATES
app.post(['/matters/:id/documents', '/v1/matters/:id/documents', '/matters/:id/evidence/upload', '/v1/matters/:id/evidence/upload', '/matters/:id/evidence', '/v1/matters/:id/evidence'], authenticate, authorizeMatterAccess, upload.single('file'), evidence.uploadEvidenceDocument);
app.get(['/matters/:id/documents', '/v1/matters/:id/documents', '/matters/:id/evidence', '/v1/matters/:id/evidence'], authenticate, authorizeMatterAccess, evidence.listEvidenceDocuments);
app.get(['/documents/:id', '/v1/documents/:id', '/evidence/:documentId', '/v1/evidence/:documentId'], authenticate, authorizeDocumentAccess, evidence.getDocumentDetails);
app.get(['/documents/:id/verify', '/v1/documents/:id/verify', '/evidence/:documentId/verify', '/v1/evidence/:documentId/verify'], authenticate, authorizeDocumentAccess, evidence.verifyDocumentHash);
app.post(['/documents/:id/verify', '/v1/documents/:id/verify', '/evidence/:documentId/verify', '/v1/evidence/:documentId/verify'], authenticate, authorizeDocumentAccess, evidence.verifyDocumentHash);
app.post(['/documents/:id/certificate', '/v1/documents/:id/certificate', '/evidence/:documentId/certificate', '/v1/evidence/:documentId/certificate'], authenticate, authorizeDocumentAccess, evidence.generateBsaCertificate);
app.get(['/documents/:id/download', '/v1/documents/:id/download', '/evidence/:documentId/download', '/v1/evidence/:documentId/download'], authenticate, authorizeDocumentAccess, evidence.downloadEvidenceDocument);
app.post(['/documents/:id/signed-token', '/v1/documents/:id/signed-token', '/evidence/:documentId/signed-token', '/v1/evidence/:documentId/signed-token'], authenticate, authorizeDocumentAccess, evidence.generateSignedDownloadToken);
app.delete(['/documents/:id', '/v1/documents/:id', '/evidence/:documentId', '/v1/evidence/:documentId'], authenticate, authorizeDocumentAccess, evidence.deleteEvidenceDocument);
app.get(['/matters/:id/evidence-requests', '/v1/matters/:id/evidence-requests'], authenticate, authorizeMatterAccess, evidence.listEvidenceRequests);
app.post(['/matters/:id/evidence-requests', '/v1/matters/:id/evidence-requests'], authenticate, authorizeMatterAccess, evidence.createEvidenceRequest);
app.post(['/matters/:id/evidence-requests/:requestId/fulfill', '/v1/matters/:id/evidence-requests/:requestId/fulfill'], authenticate, authorizeMatterAccess, evidence.fulfillEvidenceRequest);

// 8. CASE SOLVER
app.post(['/matters/:id/solver/analyze', '/v1/matters/:id/solver/analyze'], authenticate, authorizeMatterAccess, casesolver.runCaseSolver);
app.get(['/matters/:id/solver/dossier', '/v1/matters/:id/solver/dossier'], authenticate, authorizeMatterAccess, casesolver.getCaseDossier);
app.post(['/matters/:id/solver/dossier/review', '/v1/matters/:id/solver/dossier/review'], authenticate, authorizeMatterAccess, casesolver.reviewCaseSolverDossier);
app.get(['/matters/:id/solver/reviews', '/v1/matters/:id/solver/reviews'], authenticate, authorizeMatterAccess, casesolver.getMatterSolverReviews);

// 8b. HYBRID RAG LEGAL ASSISTANT & CONVERSATION MEMORY
app.post(['/matters/:id/assistant/ask', '/v1/matters/:id/assistant/ask'], authenticate, authorizeMatterAccess, intakeRagRateLimiter, conversation.askMatterAssistant);
app.get(['/matters/:id/assistant/history', '/v1/matters/:id/assistant/history'], authenticate, authorizeMatterAccess, conversation.getMatterConversationHistory);
app.post(['/rag/search', '/v1/rag/search'], intakeRagRateLimiter, conversation.searchAuthoritativeRag);

// 9. AUTHORITATIVE KNOWLEDGE ENGINE & CITATIONS
app.get(['/statutes', '/v1/statutes'], authoritative.listStatutes);
app.post(['/citations/verify', '/v1/citations/verify'], authoritative.verifyCitation);
app.get(['/authoritative/sources', '/v1/authoritative/sources'], authoritative.listApprovedSources);
app.post(['/authoritative/sources/:sourceCode/sync', '/v1/authoritative/sources/:sourceCode/sync'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), authoritative.syncSource);
app.get(['/authoritative/documents', '/v1/authoritative/documents'], authoritative.listAuthoritativeDocuments);
app.get(['/authoritative/documents/:id/provenance', '/v1/authoritative/documents/:id/provenance'], authoritative.getDocumentProvenance);
app.all(['/authoritative/currency-check', '/v1/authoritative/currency-check'], authoritative.checkStatutoryCurrency);
app.post(['/authoritative/validate-ingestion', '/v1/authoritative/validate-ingestion'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), authoritative.validateIngestionEndpoint);

// 10. APPOINTMENTS
app.post(['/appointments', '/v1/appointments'], authenticate, appointments.bookAppointment);
app.get(['/appointments', '/v1/appointments'], authenticate, appointments.listAppointments);

// 11. OMNICHANNEL NOTIFICATIONS
app.get(['/notifications', '/v1/notifications'], authenticate, notifications.listNotifications);
app.patch(['/notifications/:id/read', '/v1/notifications/:id/read'], authenticate, notifications.markAsRead);
app.post(['/notifications/read-all', '/v1/notifications/read-all'], authenticate, notifications.markAllAsRead);
app.get(['/notifications/logs', '/v1/notifications/logs'], authenticate, notifications.listNotificationLogs);

// 12. BILLING & RAZORPAY / UPI TECH FEE
app.post(['/payments/order', '/v1/payments/order', '/billing/tech-fee/checkout', '/v1/billing/tech-fee/checkout'], authenticate, payments.createPaymentOrder);
app.post(['/payments/verify', '/v1/payments/verify'], authenticate, payments.verifyPaymentSignature);
app.post(['/payments/webhook', '/v1/payments/webhook', '/billing/tech-fee/webhook', '/v1/billing/tech-fee/webhook'], payments.handlePaymentWebhook);
app.post(['/payments/refund', '/v1/payments/refund'], authenticate, payments.processRefund);
app.get(['/payments/orders/:orderReference', '/v1/payments/orders/:orderReference'], authenticate, payments.getPaymentOrderStatus);
app.get(['/payments/reconciliation', '/v1/payments/reconciliation'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), payments.reconcilePayments);
app.get(['/matters/:id/payments', '/v1/matters/:id/payments'], authenticate, authorizeMatterAccess, payments.listMatterPayments);

// 13. ECOURTS 16-CHAR CNR TRACKER
app.post(['/matters/:id/cnr/track', '/v1/matters/:id/cnr/track'], authenticate, authorizeMatterAccess, cnr.trackCnrNumber);
app.get(['/matters/:id/cnr/hearings', '/v1/matters/:id/cnr/hearings'], authenticate, authorizeMatterAccess, cnr.listMatterHearings);

// 14. ADMIN CONSOLE & COMPLIANCE
app.get(['/admin/advocates', '/v1/admin/advocates'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.listAdvocatesAdmin);
app.get(['/admin/advocates/:id', '/v1/admin/advocates/:id'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.getAdvocateReviewDetails);
app.post(['/admin/advocates/:id/approve', '/v1/admin/advocates/:id/approve'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.approveAdvocate);
app.post(['/admin/advocates/:id/reject', '/v1/admin/advocates/:id/reject'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.rejectAdvocate);
app.post(['/admin/advocates/:id/request-information', '/v1/admin/advocates/:id/request-information'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.requestAdvocateInformation);
app.post(['/admin/advocates/:id/suspend', '/v1/admin/advocates/:id/suspend'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.suspendAdvocate);
app.patch(['/admin/advocates/:id/verification', '/v1/admin/advocates/:id/verification', '/admin/advocates/:id/status', '/v1/admin/advocates/:id/status'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.setAdvocateVerification);
app.get(['/admin/advocates/:id/documents/:documentId', '/v1/admin/advocates/:id/documents/:documentId'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), advocates.getVerificationDocumentContent);
app.get(['/admin/documents', '/v1/admin/documents'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.listDocumentsForModeration);
app.patch(['/admin/documents/:id/status', '/v1/admin/documents/:id/status'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.moderateDocument);
app.post(['/privacy/requests', '/v1/privacy/requests'], authenticate, admin.submitPrivacyRequest);
app.get(['/admin/privacy-requests', '/v1/admin/privacy-requests'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.listPrivacyRequests);
app.post(['/admin/privacy-requests/:id/resolve', '/v1/admin/privacy-requests/:id/resolve'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.resolvePrivacyRequest);
app.get(['/admin/security-events', '/v1/admin/security-events'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.listSecurityEvents);
app.get(['/admin/audit-ledger', '/v1/admin/audit-ledger'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.listAuditLedger);
app.get(['/admin/stats', '/v1/admin/stats'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.getSystemStats);

// Static Client Application Serving
const frontendCandidates = [
  path.join(__dirname, '..', '..', 'frontend'),
  path.join(__dirname, '..', 'frontend'),
  path.join(process.cwd(), 'frontend')
];
let resolvedFrontendDir = null;
for (const cand of frontendCandidates) {
  if (fs.existsSync(cand)) {
    resolvedFrontendDir = cand;
    break;
  }
}

const API_PREFIXES = [
  '/v1', '/auth', '/matters', '/intake', '/advocates', '/admin',
  '/billing', '/evidence', '/documents', '/health', '/ready', '/statutes',
  '/citations', '/appointments', '/notifications', '/payments',
  '/authoritative', '/consent', '/privacy', '/rag'
];

if (resolvedFrontendDir) {
  app.use(express.static(resolvedFrontendDir));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) {
      const isApi = API_PREFIXES.some(prefix => req.path === prefix || req.path.startsWith(prefix + '/'));
      if (!isApi) {
        return res.sendFile(path.join(resolvedFrontendDir, 'index.html'));
      }
    }
    next();
  });
}

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` });
});

// Error Handler
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    code: err.code || 'INTERNAL_ERROR',
    message: err.message || 'An unexpected error occurred',
    details: err.details || []
  });
});

let server = null;

async function startServer() {
  await getDatabase();
  server = app.listen(config.PORT, () => {
    console.log(`[LegalConnect Production Backend] Listening on port ${config.PORT}`);
  });
  return server;
}

async function gracefulShutdown(signal) {
  console.log(`[LegalConnect] Received ${signal}. Starting graceful shutdown...`);
  if (server) {
    server.close(async () => {
      console.log('[LegalConnect] HTTP server closed.');
      try {
        const db = await getDatabase();
        if (db && typeof db.close === 'function') {
          await db.close();
          console.log('[LegalConnect] Database connections closed.');
        }
      } catch (err) {
        console.error('[LegalConnect] Error closing database:', err.message);
      }
      process.exit(0);
    });

    // Force exit after 10s timeout
    setTimeout(() => {
      console.error('[LegalConnect] Graceful shutdown timeout (10s). Forcing process exit.');
      process.exit(1);
    }, 10000).unref();
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = app;