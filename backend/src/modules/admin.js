/**
 * LegalConnect Admin & SME Compliance Console
 */

const { getDatabase } = require('../db');
const { verifyAuditLedgerIntegrity } = require('../audit');

async function setAdvocateVerification(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body; // VERIFIED, REJECTED, SUSPENDED

    if (!['VERIFIED', 'REJECTED', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ code: 'INVALID_STATUS', message: 'Status must be VERIFIED, REJECTED, or SUSPENDED' });
    }

    const db = await getDatabase();
    const result = await db.query(
      `UPDATE advocates 
       SET verification_status = $1, verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *;`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Advocate not found' });
    }

    return res.status(200).json({ message: 'Advocate verification status updated', advocate: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'ADMIN_UPDATE_FAILED', message: err.message });
  }
}

async function listAuditLedger(req, res) {
  try {
    const { matterId } = req.query;
    const db = await getDatabase();

    const query = matterId
      ? 'SELECT * FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id DESC LIMIT 100;'
      : 'SELECT * FROM audit_ledger ORDER BY sequence_id DESC LIMIT 100;';
    const params = matterId ? [matterId] : [];

    const result = await db.query(query, params);
    const integrity = await verifyAuditLedgerIntegrity(matterId);

    return res.status(200).json({
      integrity,
      records: result.rows
    });
  } catch (err) {
    return res.status(500).json({ code: 'AUDIT_LEDGER_QUERY_FAILED', message: err.message });
  }
}

async function getSystemStats(req, res) {
  try {
    const db = await getDatabase();
    const usersCount = (await db.query('SELECT COUNT(*) FROM users;')).rows[0].count;
    const advocatesCount = (await db.query('SELECT COUNT(*) FROM advocates WHERE verification_status = \'VERIFIED\';')).rows[0].count;
    const mattersCount = (await db.query('SELECT COUNT(*) FROM matters;')).rows[0].count;
    const evidenceDocsCount = (await db.query('SELECT COUNT(*) FROM evidence_documents;')).rows[0].count;

    return res.status(200).json({
      totalUsers: parseInt(usersCount, 10),
      verifiedAdvocates: parseInt(advocatesCount, 10),
      activeMatters: parseInt(mattersCount, 10),
      evidenceDocumentsIngested: parseInt(evidenceDocsCount, 10),
      uptimeSeconds: process.uptime()
    });
  } catch (err) {
    return res.status(500).json({ code: 'STATS_FAILED', message: err.message });
  }
}

module.exports = {
  setAdvocateVerification,
  listAuditLedger,
  getSystemStats
};