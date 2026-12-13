/**
 * LegalConnect Application-Layer Envelope Encryption (AES-256-GCM)
 * Protects sensitive extracted evidence text & legal narratives at rest in PostgreSQL.
 */

const crypto = require('crypto');
const config = require('../config');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_CACHE = new Map();

function deriveMasterKey() {
  const secret =
    process.env.ENCRYPTION_KEY_SECRET ||
    config.JWT_SECRET ||
    'legalconnect-dev-envelope-key-not-for-prod';
  if (KEY_CACHE.has(secret)) return KEY_CACHE.get(secret);
  const key = crypto.scryptSync(secret, 'legalconnect-envelope-salt-v1', 32);
  KEY_CACHE.set(secret, key);
  return key;
}

/**
 * Encrypts plaintext string into authenticated AES-256-GCM payload: `v1:<iv>:<tag>:<ciphertext>`
 */
function encryptField(plaintext) {
  if (plaintext === null || plaintext === undefined) return '';
  const text = String(plaintext);
  const key = deriveMasterKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts `v1:<iv>:<tag>:<ciphertext>` back into UTF-8 plaintext.
 * If legacy unencrypted text is passed, returns it safely.
 */
function decryptField(payload) {
  if (!payload || typeof payload !== 'string') return '';
  if (!payload.startsWith('v1:')) return payload;
  const parts = payload.split(':');
  if (parts.length !== 4) return payload;
  try {
    const [, ivHex, tagHex, dataHex] = parts;
    const key = deriveMasterKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch (err) {
    throw new Error('ENVELOPE_DECRYPTION_FAILED: Integrity check or master key mismatch.');
  }
}

module.exports = {
  encryptField,
  decryptField
};
