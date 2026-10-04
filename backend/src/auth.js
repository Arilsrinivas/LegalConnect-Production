/**
 * LegalConnect Authentication & Authorization
 * Strict RBAC & Anti-IDOR Object-Level Authorization
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { getDatabase } = require('./db');

function hashPassword(password, salt = null) {
  const generatedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, generatedSalt, 64).toString('hex');
  return { salt: generatedSalt, hash };
}

function verifyPassword(password, salt, storedHash) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(storedHash, 'hex'));
}

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name
    },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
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
    const userRes = await db.query('SELECT id, role, full_name, email, is_active FROM users WHERE id = $1', [decoded.id]);
    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      return res.status(401).json({ code: 'USER_INACTIVE_OR_NOT_FOUND', message: 'Account is inactive or not found' });
    }

    req.user = userRes.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ code: 'INVALID_TOKEN', message: 'Invalid or expired token', details: [err.message] });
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

// Strict Anti-IDOR Authorization for Matter Access
async function authorizeMatterAccess(req, res, next) {
  try {
    const matterId = req.params.id || req.params.matterId || req.body.matterId;
    if (!matterId) return next();

    if (req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN') {
      return next();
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
    return res.status(500).json({ code: 'AUTH_CHECK_FAILED', message: err.message });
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
    return res.status(500).json({ code: 'AUTH_CHECK_FAILED', message: err.message });
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  authenticate,
  requireRole,
  authorizeMatterAccess,
  authorizeDocumentAccess
};