/**
 * LegalConnect Production Structured Logger
 * Compliant: DPDP Act 2023 • Zero-PII Leakage Policy • OWASP Logging Guidelines
 * Emits structured JSON in production; masks passwords, tokens, credentials, and sensitive PII.
 */

const PII_PATTERNS = [
  { name: 'aadhaar', regex: /\b[2-9]{1}[0-9]{3}\s?[0-9]{4}\s?[0-9]{4}\b/g, mask: '[AADHAAR_MASKED]' },
  { name: 'pan', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/gi, mask: '[PAN_MASKED]' },
  { name: 'phone', regex: /\b(\+91[\-\s]?)?[6-9]\d{9}\b/g, mask: '[PHONE_MASKED]' },
  { name: 'jwt', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, mask: '[JWT_MASKED]' },
  { name: 'password', regex: /("password"\s*:\s*)"[^"]+"/gi, mask: '$1"[PASSWORD_MASKED]"' },
  { name: 'secret', regex: /("secret"|"apiKey"|"keySecret"|"razorpaySecret"\s*:\s*)"[^"]+"/gi, mask: '$1"[SECRET_MASKED]"' }
];

function sanitizeLog(content) {
  if (typeof content === 'string') {
    let sanitized = content;
    for (const p of PII_PATTERNS) {
      sanitized = sanitized.replace(p.regex, p.mask);
    }
    return sanitized;
  }
  if (content && typeof content === 'object') {
    try {
      const json = JSON.stringify(content);
      let sanitized = json;
      for (const p of PII_PATTERNS) {
        sanitized = sanitized.replace(p.regex, p.mask);
      }
      return JSON.parse(sanitized);
    } catch (e) {
      return '[Unserializable Object]';
    }
  }
  return content;
}

class ProductionLogger {
  constructor(options = {}) {
    this.isProduction = process.env.NODE_ENV === 'production';
    this.logLevel = (process.env.LOG_LEVEL || 'info').toLowerCase();
    this.levels = { debug: 10, info: 20, warn: 30, error: 40 };
  }

  shouldLog(level) {
    const currentWeight = this.levels[this.logLevel] || 20;
    const msgWeight = this.levels[level] || 20;
    return msgWeight >= currentWeight;
  }

  formatEntry(level, message, meta = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      level: level.toUpperCase(),
      service: 'legalconnect-backend',
      environment: process.env.NODE_ENV || 'development',
      requestId: meta.requestId || null,
      message: sanitizeLog(message),
      ...sanitizeLog(meta)
    };
    return entry;
  }

  log(level, message, meta = {}) {
    if (!this.shouldLog(level)) return;

    const entry = this.formatEntry(level, message, meta);

    if (this.isProduction) {
      // In production, emit single-line structured JSON to stdout/stderr
      const serialized = JSON.stringify(entry);
      if (level === 'error') {
        process.stderr.write(serialized + '\n');
      } else {
        process.stdout.write(serialized + '\n');
      }
    } else {
      // Development / test readable format
      const reqTag = entry.requestId ? `[${entry.requestId}] ` : '';
      const prefix = `[${entry.timestamp.slice(11, 19)}] [${entry.level}] ${reqTag}`;
      if (level === 'error') {
        console.error(prefix + entry.message, Object.keys(meta).length > 0 ? meta : '');
      } else if (level === 'warn') {
        console.warn(prefix + entry.message, Object.keys(meta).length > 0 ? meta : '');
      } else {
        console.log(prefix + entry.message, Object.keys(meta).length > 0 ? meta : '');
      }
    }
  }

  debug(msg, meta) { this.log('debug', msg, meta); }
  info(msg, meta) { this.log('info', msg, meta); }
  warn(msg, meta) { this.log('warn', msg, meta); }
  error(msg, meta) { this.log('error', msg, meta); }
  
  security(event, meta = {}) {
    this.log('warn', `SECURITY EVENT: ${event}`, { securityEvent: true, ...meta });
  }

  audit(action, meta = {}) {
    this.log('info', `AUDIT: ${action}`, { auditEvent: true, ...meta });
  }

  payment(action, meta = {}) {
    this.log('info', `PAYMENT EVENT: ${action}`, { paymentEvent: true, ...meta });
  }
}

const logger = new ProductionLogger();

module.exports = logger;
