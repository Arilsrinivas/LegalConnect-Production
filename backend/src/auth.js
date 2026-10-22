/**
 * LegalConnect Authentication & Authorization
 * Strict RBAC & Anti-IDOR Object-Level Authorization
 * Hardened Phase 1: Async Scrypt, Rotating Sessions, Rate Limiting & Admin Provisioning
 */

const crypto = require('crypto');
const util = require('util');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { getDatabase } = require('./db');

const scryptAsync = util.promisify(crypto.scrypt);

const COMMON_WEAK_PASSWORDS = new Set([
  'password', 'password1', 'password12', 'password123', '12345678', '123456789',
  '1234567890', 'qwerty123', 'admin123', 'letmein123', 'welcome123',
  'iloveyou', 'sunshine', 'princess', 'football', 'monkey123'
]);

function validatePasswordStrength(password) {
  if (!password || typeof password !== 'string') {
    return { isValid: false, message: 'Password is required and must be a string' };
  }
  if (password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long' };
  }
  if (password.length > 128) {
    return { isValid: false, message: 'Password must not exceed 128 characters' };
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase().trim())) {
    return { isValid: false, message: 'Password is too common or easily guessable. Please choose a stronger password.' };
  }
  return { isValid: true };
}

async function hashPassword(password, salt = null) {
  const generatedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, generatedSalt, 64);
  return { salt: generatedSalt, hash: derivedKey.toString('hex') };
}

async function verifyPassword(password, salt, storedHash) {
  try {
    const derivedKey = await scryptAsync(password, salt, 64);
    return crypto.timingSafeEqual(derivedKey, Buffer.from(storedHash, 'hex'));
  } catch (err) {
    return false;
  }
}

const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || config.JWT_EXPIRES_IN || '15m';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function generateToken(user, expiresIn = ACCESS_TOKEN_EXPIRES_IN) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name || user.fullName
    },
    config.JWT_SECRET,
    { expiresIn }
  );
}

function generateRefreshToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: REFRESH_TOKEN_TTL_MS
  };
}

async function createSession({ userId, ipAddress = null, userAgent = null, db = null }) {
  const database = db || (await getDatabase());
  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  const res = await database.query(
    `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, expires_at, created_at;`,
    [userId, tokenHash, expiresAt, ipAddress || '127.0.0.1', userAgent || 'Unknown']
  );

  return {
    sessionId: res.rows[0].id,
    rawRefreshToken,
    expiresAt
  };
}

async function rotateSession({ rawRefreshToken, ipAddress = null, userAgent = null, db = null }) {
  const database = db || (await getDatabase());
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return { status: 'INVALID_TOKEN' };
  }

  const presentedHash = hashRefreshToken(rawRefreshToken);
  const sessionRes = await database.query(
    `SELECT id, user_id, expires_at, revoked_at FROM user_sessions WHERE refresh_token_hash = $1;`,
    [presentedHash]
  );

  if (sessionRes.rows.length === 0) {
    return { status: 'INVALID_TOKEN' };
  }

  const session = sessionRes.rows[0];

  // Reuse Detection: If this session was already revoked, someone is replaying an old refresh token.
  // Invalidate all active sessions for this user to mitigate compromise.
  if (session.revoked_at !== null) {
    await database.query(
      `UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL;`,
      [session.user_id]
    );
    return { status: 'REUSE_DETECTED', userId: session.user_id };
  }

  // Check expiration
  if (new Date(session.expires_at) <= new Date()) {
    await database.query(
      `UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = $1;`,
      [session.id]
    );
    return { status: 'EXPIRED', userId: session.user_id };
  }

  // Verify user is active
  const userRes = await database.query(
    `SELECT id, role, full_name, email, is_active FROM users WHERE id = $1;`,
    [session.user_id]
  );

  if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
    await database.query(
      `UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = $1;`,
      [session.id]
    );
    return { status: 'USER_INACTIVE', userId: session.user_id };
  }

  const user = userRes.rows[0];

  // Revoke the old token (single-use rotation)
  await database.query(
    `UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP, last_used_at = CURRENT_TIMESTAMP WHERE id = $1;`,
    [session.id]
  );

  // Issue new rotating session
  const newRawRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRawRefreshToken);
  const newExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await database.query(
    `INSERT INTO user_sessions (user_id, refresh_token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5);`,
    [user.id, newTokenHash, newExpiresAt, ipAddress || '127.0.0.1', userAgent || 'Unknown']
  );

  const newAccessToken = generateToken(user);

  return {
    status: 'SUCCESS',
    user: {
      id: user.id,
      role: user.role,
      fullName: user.full_name,
      email: user.email
    },
    newRawRefreshToken,
    newAccessToken,
    expiresAt: newExpiresAt
  };
}

async function revokeSession({ rawRefreshToken, db = null }) {
  const database = db || (await getDatabase());
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return false;
  }
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const res = await database.query(
    `UPDATE user_sessions
     SET revoked_at = CURRENT_TIMESTAMP, last_used_at = CURRENT_TIMESTAMP
     WHERE refresh_token_hash = $1 AND revoked_at IS NULL
     RETURNING user_id;`,
    [tokenHash]
  );
  return res.rows.length > 0;
}

class AuthRateLimiter {
  constructor({ windowMs = 15 * 60 * 1000, maxAttempts = 5 } = {}) {
    this.windowMs = windowMs;
    this.maxAttempts = maxAttempts;
    this.attempts = new Map();
    this.cleanupTimer = setInterval(() => this.cleanup(), 5 * 60 * 1000).unref();
  }

  getKey(req, email = null) {
    const ip = req.ip || (req.headers && req.headers['x-forwarded-for']) || (req.socket && req.socket.remoteAddress) || '127.0.0.1';
    const normalizedEmail = (email || (req.body && req.body.email) || '').toLowerCase().trim();
    return `${ip}:${normalizedEmail || 'general'}`;
  }

  check(key) {
    const now = Date.now();
    const record = this.attempts.get(key);
    if (!record) {
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: this.maxAttempts - 1 };
    }
    if (now > record.resetAt) {
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: this.maxAttempts - 1 };
    }
    record.count += 1;
    if (record.count > this.maxAttempts) {
      const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
      return { allowed: false, retryAfterSeconds };
    }
    return { allowed: true, remaining: this.maxAttempts - record.count };
  }

  reset(key) {
    this.attempts.delete(key);
  }

  clear() {
    this.attempts.clear();
  }

  cleanup() {
    const now = Date.now();
    for (const [key, record] of this.attempts.entries()) {
      if (now > record.resetAt) {
        this.attempts.delete(key);
      }
    }
  }
}

const authLimiter = new AuthRateLimiter();

async function provisionAdminUser({ fullName, email, password, phoneNumber = '+919876500000', role = 'SYSTEM_ADMIN' }) {
  if (!['SYSTEM_ADMIN', 'SME_ADMIN'].includes(role)) {
    throw new Error('provisionAdminUser can only provision SYSTEM_ADMIN or SME_ADMIN roles');
  }
  const db = await getDatabase();
  const phoneHash = crypto.createHash('sha256').update(phoneNumber).digest('hex');
  const maskedPhone = phoneNumber.slice(0, 3) + 'XXXXX' + phoneNumber.slice(-2);
  const { salt, hash } = await hashPassword(password);

  const userRes = await db.query(
    `INSERT INTO users (role, full_name, email, phone_number_masked, phone_hash, preferred_language)
     VALUES ($1, $2, $3, $4, $5, 'en')
     ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, full_name = EXCLUDED.full_name, is_active = TRUE
     RETURNING id, role, full_name, email, is_active;`,
    [role, fullName, email.toLowerCase().trim(), maskedPhone, phoneHash]
  );
  const user = userRes.rows[0];

  await db.query(
    `INSERT INTO auth_credentials (user_id, password_hash, salt)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, salt = EXCLUDED.salt;`,
    [user.id, hash, salt]
  );

  return user;
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // Ephemeral signed download token support (e.g. for pre-signed private document URLs)
      if (req.query && req.query.token) {
        const storageService = require('./storage');
        const valid = storageService.verifySignedDownloadToken(req.query.token);
        if (!valid) {
          return res.status(403).json({ code: 'EXPIRED_OR_INVALID_TOKEN', message: 'Signed download access token is invalid or expired.' });
        }
        req.isEphemeralToken = true;
        req.user = { id: 'ephemeral', role: 'EPHEMERAL_DOWNLOAD' };
        return next();
      }
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Missing or malformed Authorization header' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.JWT_SECRET);

    const db = await getDatabase();
    const userRes = await db.query(
      `SELECT u.id, u.role, u.full_name, u.email, u.is_active, a.verification_status
       FROM users u
       LEFT JOIN advocates a ON u.id = a.id
       WHERE u.id = $1`,
      [decoded.id]
    );
    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      return res.status(401).json({ code: 'USER_INACTIVE_OR_NOT_FOUND', message: 'Account is inactive or not found' });
    }

    const userData = userRes.rows[0];
    req.user = {
      id: userData.id,
      role: userData.role,
      full_name: userData.full_name,
      email: userData.email,
      is_active: userData.is_active,
      verification_status: userData.verification_status || (userData.role === 'ADVOCATE' ? 'PENDING' : null),
      verificationStatus: userData.verification_status || (userData.role === 'ADVOCATE' ? 'PENDING' : null)
    };
    next();
  } catch (err) {
    return res.status(401).json({ code: 'INVALID_TOKEN', message: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: `Operation requires one of the following roles: ${roles.join(', ')}`
      });
    }
    next();
  };
}

function requireVerifiedAdvocate(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
  }
  if (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN') {
    return next();
  }
  if (req.user.role !== 'ADVOCATE') {
    return res.status(403).json({
      code: 'FORBIDDEN',
      message: 'Operation requires ADVOCATE role'
    });
  }
  if (req.user.verification_status !== 'VERIFIED') {
    return res.status(403).json({
      code: 'ADVOCATE_NOT_VERIFIED',
      message: `Verified advocate status required. Current status: ${req.user.verification_status || 'PENDING'}`
    });
  }
  next();
}

// Strict Anti-IDOR Authorization for Matter Access
async function authorizeMatterAccess(req, res, next) {
  try {
    const matterId = req.params.matterId || req.params.id || req.body?.matterId;
    if (!matterId) return next();

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_REGEX.test(matterId)) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }

    if (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN') {
      return next();
    }

    // Security Gate: Advocates must be VERIFIED to enter any matter workspace or execute matter workflows
    if (req.user.role === 'ADVOCATE' && req.user.verification_status !== 'VERIFIED') {
      return res.status(403).json({
        code: 'ADVOCATE_NOT_VERIFIED',
        message: `Advocate workspace and matter access requires VERIFIED status. Current status: ${req.user.verification_status || 'PENDING'}`
      });
    }

    const db = await getDatabase();
    const matterRes = await db.query(
      'SELECT id, primary_seeker_id, assigned_advocate_id FROM matters WHERE id = $1',
      [matterId]
    );

    if (matterRes.rows.length === 0) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }

    const matter = matterRes.rows[0];
    if (matter.primary_seeker_id === req.user.id || matter.assigned_advocate_id === req.user.id) {
      return next();
    }

    // Check participants
    const partRes = await db.query(
      'SELECT id FROM matter_participants WHERE matter_id = $1 AND user_id = $2',
      [matterId, req.user.id]
    );

    if (partRes.rows.length > 0) {
      return next();
    }

    return res.status(403).json({
      code: 'IDOR_ACCESS_DENIED',
      message: 'Access denied: You are not an authorized participant in this matter workspace'
    });
  } catch (err) {
    console.error('[AUTH ERROR] authorizeMatterAccess failed:', err);
    return res.status(500).json({ code: 'AUTH_CHECK_FAILED', message: 'Authorization check failed' });
  }
}

// Strict Anti-IDOR Authorization for Evidence Document Access
async function authorizeDocumentAccess(req, res, next) {
  try {
    if (req.isEphemeralToken) {
      return next();
    }
    const documentId = req.params.documentId || req.params.id;
    if (!documentId) return next();

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_REGEX.test(documentId)) {
      return res.status(404).json({ code: 'DOCUMENT_NOT_FOUND', message: 'Evidence document not found' });
    }

    if (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN') {
      return next();
    }

    const db = await getDatabase();
    const docRes = await db.query(
      'SELECT id, matter_id, uploaded_by_user_id FROM evidence_documents WHERE id = $1',
      [documentId]
    );

    if (docRes.rows.length === 0) {
      return res.status(404).json({ code: 'DOCUMENT_NOT_FOUND', message: 'Evidence document not found' });
    }

    const doc = docRes.rows[0];
    if (doc.uploaded_by_user_id === req.user.id) {
      return next();
    }

    // Delegate to matter access verification
    req.params.matterId = doc.matter_id;
    return authorizeMatterAccess(req, res, next);
  } catch (err) {
    console.error('[AUTH ERROR] authorizeDocumentAccess failed:', err);
    return res.status(500).json({ code: 'AUTH_CHECK_FAILED', message: 'Authorization check failed' });
  }
}

module.exports = {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  generateToken,
  generateRefreshToken,
  hashRefreshToken,
  getRefreshCookieOptions,
  createSession,
  rotateSession,
  revokeSession,
  authLimiter,
  authRateLimiter: authLimiter,
  provisionAdminUser,
  authenticate,
  requireRole,
  requireVerifiedAdvocate,
  authorizeMatterAccess,
  authorizeDocumentAccess
};