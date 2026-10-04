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
  hashPassword,
  verifyPassword,
  generateToken,
  authenticate,
  requireRole,
  authorizeMatterAccess,
  authorizeDocumentAccess
} = require('./auth');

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

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB vault limit
});

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request ID Injection
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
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
app.post(['/auth/register', '/v1/auth/register'], async (req, res) => {
  try {
    const { role = 'LITIGANT', fullName, email, phoneNumber, password, preferredLanguage = 'en' } = req.body;
    if (!fullName || !email || !password || !phoneNumber) {
      return res.status(400).json({ code: 'INVALID_REGISTRATION', message: 'fullName, email, password, and phoneNumber are required' });
    }

    const db = await getDatabase();
    const phoneHash = crypto.createHash('sha256').update(phoneNumber).digest('hex');
    const maskedPhone = phoneNumber.slice(0, 3) + 'XXXXX' + phoneNumber.slice(-2);

    const userRes = await db.query(
      `INSERT INTO users (role, full_name, email, phone_number_masked, phone_hash, preferred_language)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, role, full_name, email, phone_number_masked, preferred_language, created_at;`,
      [role, fullName, email.toLowerCase(), maskedPhone, phoneHash, preferredLanguage]
    );
    const user = userRes.rows[0];

    const { salt, hash } = hashPassword(password);
    await db.query(
      `INSERT INTO auth_credentials (user_id, password_hash, salt) VALUES ($1, $2, $3);`,
      [user.id, hash, salt]
    );

    const token = generateToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    res.status(500).json({ code: 'REGISTRATION_FAILED', message: err.message });
  }
});

app.post(['/auth/login', '/v1/auth/login'], async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ code: 'MISSING_CREDENTIALS', message: 'Email and password are required' });
    }

    const db = await getDatabase();
    const userRes = await db.query(
      `SELECT u.id, u.role, u.full_name, u.email, u.is_active, c.password_hash, c.salt
       FROM users u
       JOIN auth_credentials c ON u.id = c.user_id
       WHERE u.email = $1;`,
      [email.toLowerCase()]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const user = userRes.rows[0];
    if (!verifyPassword(password, user.salt, user.password_hash)) {
      return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const token = generateToken(user);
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
    res.status(500).json({ code: 'LOGIN_FAILED', message: err.message });
  }
});

app.get(['/auth/me', '/v1/auth/me'], authenticate, (req, res) => {
  res.status(200).json({ user: req.user });
});

// 3. MULTILINGUAL INTAKE & DPDP CONSENT
app.post(['/intake/process', '/v1/intake/process'], intake.handleIntakeProcess);
app.post(['/consent', '/v1/consent'], authenticate, intake.handleRecordConsent);
app.get(['/consent/rights', '/v1/consent/rights'], authenticate, intake.handleDataPrincipalSummary);

// 4. VERIFIED ADVOCATES (BCI RULE 36 FACTUAL DIRECTORY)
app.get(['/advocates', '/v1/advocates'], advocates.listAdvocates);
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
app.post(['/matters/:id/evidence/upload', '/v1/matters/:id/evidence/upload'], authenticate, authorizeMatterAccess, upload.single('file'), evidence.uploadEvidenceDocument);
app.get(['/evidence/:documentId/verify', '/v1/evidence/:documentId/verify'], authenticate, authorizeDocumentAccess, evidence.verifyDocumentHash);
app.post(['/evidence/:documentId/certificate', '/v1/evidence/:documentId/certificate'], authenticate, authorizeDocumentAccess, evidence.generateBsaCertificate);
app.get(['/evidence/:documentId/download', '/v1/evidence/:documentId/download'], authenticate, authorizeDocumentAccess, evidence.downloadEvidenceDocument);
app.post(['/evidence/:documentId/signed-token', '/v1/evidence/:documentId/signed-token'], authenticate, authorizeDocumentAccess, evidence.generateSignedDownloadToken);
app.delete(['/evidence/:documentId', '/v1/evidence/:documentId'], authenticate, authorizeDocumentAccess, evidence.deleteEvidenceDocument);
app.get(['/matters/:id/evidence-requests', '/v1/matters/:id/evidence-requests'], authenticate, authorizeMatterAccess, evidence.listEvidenceRequests);
app.post(['/matters/:id/evidence-requests', '/v1/matters/:id/evidence-requests'], authenticate, authorizeMatterAccess, evidence.createEvidenceRequest);
app.post(['/matters/:id/evidence-requests/:requestId/fulfill', '/v1/matters/:id/evidence-requests/:requestId/fulfill'], authenticate, authorizeMatterAccess, evidence.fulfillEvidenceRequest);

// 8. CASE SOLVER
app.post(['/matters/:id/solver/analyze', '/v1/matters/:id/solver/analyze'], authenticate, authorizeMatterAccess, casesolver.runCaseSolver);
app.get(['/matters/:id/solver/dossier', '/v1/matters/:id/solver/dossier'], authenticate, authorizeMatterAccess, casesolver.getCaseDossier);
app.post(['/matters/:id/solver/dossier/review', '/v1/matters/:id/solver/dossier/review'], authenticate, authorizeMatterAccess, casesolver.reviewCaseSolverDossier);
app.get(['/matters/:id/solver/reviews', '/v1/matters/:id/solver/reviews'], authenticate, authorizeMatterAccess, casesolver.getMatterSolverReviews);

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
app.patch(['/admin/advocates/:id/verification', '/v1/admin/advocates/:id/verification', '/admin/advocates/:id/status', '/v1/admin/advocates/:id/status'], authenticate, requireRole('SYSTEM_ADMIN', 'SME_ADMIN'), admin.setAdvocateVerification);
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
  '/billing', '/evidence', '/health', '/ready', '/statutes',
  '/citations', '/appointments', '/notifications', '/payments',
  '/authoritative', '/consent', '/privacy'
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