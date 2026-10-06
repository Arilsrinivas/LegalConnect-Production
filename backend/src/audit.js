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
  const query = matterId
    ? 'SELECT * FROM audit_ledger WHERE matter_id = $1 ORDER BY sequence_id ASC'
    : 'SELECT * FROM audit_ledger ORDER BY sequence_id ASC';
  const params = matterId ? [matterId] : [];
  const rows = (await db.query(query, params)).rows;

  let isValid = true;
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1];
    const curr = rows[i];
    if (curr.previous_state_hash !== prev.current_state_hash) {
      isValid = false;
      break;
    }
  }

  return { verified: isValid, totalRecords: rows.length };
}

module.exports = {
  recordAuditEvent,
  verifyAuditLedgerIntegrity
};