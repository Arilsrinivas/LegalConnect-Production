/**
 * LegalConnect Immutable Audit Ledger
 * SHA-256 Sequence State Hashing
 */

const crypto = require('crypto');
const { getDatabase } = require('./db');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function recordAuditEvent({
  matterId = null,
  actorUserId = null,
  actionType,
  entityAffected,
  entityId = null,
  previousState = null,
  currentState = {},
  clientIp = '127.0.0.1'
}) {
  const db = await getDatabase();
  const safeActorUserId = (actorUserId && UUID_REGEX.test(actorUserId)) ? actorUserId : null;
  const safeMatterId = (matterId && UUID_REGEX.test(matterId)) ? matterId : null;
  const safeEntityId = (entityId && UUID_REGEX.test(entityId)) ? entityId : null;

  // Retrieve previous hash from the latest audit ledger record
  let previousHash = null;
  if (safeMatterId) {
    const lastRec = await db.query(
      'SELECT current_state_hash FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id DESC LIMIT 1',
      [safeMatterId]
    );
    if (lastRec.rows.length > 0) {
      previousHash = lastRec.rows[0].current_state_hash;
    }
  }

  if (!previousHash) {
    const globalLast = await db.query(
      'SELECT current_state_hash FROM audit_ledger ORDER BY sequence_id DESC LIMIT 1'
    );
    previousHash = globalLast.rows.length > 0 ? globalLast.rows[0].current_state_hash : '0000000000000000000000000000000000000000000000000000000000000000';
  }

  const payloadString = JSON.stringify(currentState);
  const currentHash = crypto
    .createHash('sha256')
    .update(previousHash + actionType + entityAffected + (entityId || '') + payloadString)
    .digest('hex');

  const res = await db.query(
    `INSERT INTO audit_ledger 
     (matter_id, actor_user_id, action_type, entity_affected, entity_id, previous_state_hash, current_state_hash, client_ip)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING sequence_id, current_state_hash, created_at;`,
    [safeMatterId, safeActorUserId, actionType, entityAffected, safeEntityId, previousHash, currentHash, clientIp]
  );

  return res.rows[0];
}

async function verifyAuditLedgerIntegrity(matterId = null) {
  const db = await getDatabase();
  if (matterId) {
    const rows = (await db.query(
      'SELECT * FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id ASC',
      [matterId]
    )).rows;
    let isValid = true;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i].previous_state_hash !== rows[i - 1].current_state_hash) {
        isValid = false;
        break;
      }
    }
    return { verified: isValid, valid: isValid, totalRecords: rows.length };
  }

  // When verifying entire audit ledger, check hash continuity per matter chain
  const matterIdsRes = await db.query(
    'SELECT DISTINCT matter_id FROM audit_ledger WHERE matter_id IS NOT NULL'
  );
  let isValid = true;
  for (const m of matterIdsRes.rows) {
    const mRows = (await db.query(
      'SELECT * FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id ASC',
      [m.matter_id]
    )).rows;
    for (let i = 1; i < mRows.length; i++) {
      if (mRows[i].previous_state_hash !== mRows[i - 1].current_state_hash) {
        isValid = false;
        break;
      }
    }
    if (!isValid) break;
  }

  const allCountRes = await db.query('SELECT COUNT(*) as count FROM audit_ledger');
  const totalRecords = parseInt(allCountRes.rows[0].count, 10);
  return { verified: isValid, valid: isValid, totalRecords };
}

module.exports = {
  recordAuditEvent,
  verifyAuditLedgerIntegrity
};