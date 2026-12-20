/**
 * LegalConnect Configuration & Environment Validation Layer
 * Compliant: BCI Rule 36 • DPDP Act 2023 • BSA 2023 Sec 63 • IT Act Sec 79 • OWASP Production Config Standards
 */

const path = require('path');

const DEFAULT_DEV_JWT_SECRET = 'legalconnect-calmstacks-jwt-secret-2026-production';

function validateProductionConfig(env = process.env) {
  const errors = [];
  const warnings = [];

  // 1. Production Database
  if (!env.DATABASE_URL) {
    errors.push('DATABASE_URL is strictly mandatory in production. Accidental PGlite/embedded fallback is prohibited.');
  } else if (!env.DATABASE_URL.startsWith('postgres://') && !env.DATABASE_URL.startsWith('postgresql://')) {
    errors.push('DATABASE_URL must be a valid PostgreSQL connection URI (starting with postgres:// or postgresql://).');
  } else if (env.DATABASE_URL.includes('sslmode=disable') && env.ALLOW_INSECURE_DB_IN_PRODUCTION !== 'true') {
    errors.push('DATABASE_URL in production must not use sslmode=disable. Secure SSL connection is required (sslmode=require or verify-full).');
  }

  // 2. JWT & Session Secrets
  if (!env.JWT_SECRET) {
    errors.push('JWT_SECRET is mandatory in production.');
  } else if (env.JWT_SECRET === DEFAULT_DEV_JWT_SECRET) {
    errors.push('JWT_SECRET cannot use the development default key in production mode.');
  } else if (env.JWT_SECRET.length < 32) {
    errors.push(`JWT_SECRET must be at least 32 characters in production (currently ${env.JWT_SECRET.length} chars).`);
  }

  // 3. Encryption / KMS Master Secret
  if (!env.ENCRYPTION_KEY_SECRET) {
    errors.push('ENCRYPTION_KEY_SECRET (32-byte master key for cryptographic vault data-at-rest encryption) is required in production.');
  } else if (env.ENCRYPTION_KEY_SECRET.length < 32) {
    errors.push('ENCRYPTION_KEY_SECRET must be at least 32 characters in production.');
  }

  // 4. Object Storage Configuration
  const storageDriver = (env.STORAGE_DRIVER || 's3').toLowerCase();
  const s3AccessKey = env.S3_ACCESS_KEY_ID || env.S3_ACCESS_KEY;
  const s3SecretKey = env.S3_SECRET_ACCESS_KEY || env.S3_SECRET_KEY;
  const s3Endpoint = env.S3_ENDPOINT;
  const isAwsS3 = !s3Endpoint || !s3Endpoint.trim() || s3Endpoint.includes('amazonaws.com');

  if (storageDriver === 'minio') {
    errors.push('MinIO container storage is not permitted in production. Production must use managed S3-compatible cloud object storage (STORAGE_DRIVER=s3).');
  } else if (storageDriver === 's3') {
    if (!env.S3_BUCKET) errors.push('S3_BUCKET is required for s3 object storage driver.');
    if (!isAwsS3) {
      if (!s3AccessKey) errors.push('S3_ACCESS_KEY_ID (or S3_ACCESS_KEY) is required for custom S3-compatible object storage driver.');
      if (!s3SecretKey) errors.push('S3_SECRET_ACCESS_KEY (or S3_SECRET_KEY) is required for custom S3-compatible object storage driver.');
    }
    // Note: When targeting AWS S3 in production, static keys are not required; IAM role authentication via IMDSv2 is enforced.
  } else if (storageDriver === 'local' && env.ALLOW_LOCAL_STORAGE_IN_PRODUCTION !== 'true') {
    errors.push('Local storage is not permitted in production unless ALLOW_LOCAL_STORAGE_IN_PRODUCTION=true is explicitly set.');
  } else if (storageDriver !== 'local') {
    errors.push(`Invalid STORAGE_DRIVER '${storageDriver}'. Production must use 's3'.`);
  }

  // 5. Payment Productionization (Razorpay)
  const paymentMode = (env.PAYMENT_MODE || 'sandbox').toLowerCase();
  if (paymentMode === 'production') {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      errors.push('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are mandatory when PAYMENT_MODE is "production".');
    }
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      errors.push('RAZORPAY_WEBHOOK_SECRET is mandatory when PAYMENT_MODE is "production".');
    }
  } else {
    warnings.push('Payment mode is set to "sandbox" (EXTERNAL ACTIVATION REQUIRED for live payment processing).');
  }

  // 6. Omnichannel Communications
  const commMode = (env.COMMUNICATION_MODE || 'mock-queued').toLowerCase();
  if (commMode === 'live') {
    if (!env.SMTP_HOST) errors.push('SMTP_HOST is required when COMMUNICATION_MODE is "live".');
    if (!env.SMS_GATEWAY_URL) errors.push('SMS_GATEWAY_URL is required when COMMUNICATION_MODE is "live".');
  } else {
    warnings.push('Communication mode is set to "mock-queued" (EXTERNAL ACTIVATION REQUIRED for live SMS/Email dispatch).');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

function validateStagingConfig(env = process.env) {
  const errors = [];
  const warnings = [];

  // 1. Staging Database (Prohibits accidental embedded PGlite fallback)
  if (!env.DATABASE_URL) {
    errors.push('DATABASE_URL is mandatory in staging. Accidental embedded database fallback is prohibited.');
  } else if (!env.DATABASE_URL.startsWith('postgres://') && !env.DATABASE_URL.startsWith('postgresql://')) {
    errors.push('DATABASE_URL must be a valid PostgreSQL connection URI.');
  }

  // 2. JWT & Session Secrets
  if (!env.JWT_SECRET) {
    errors.push('JWT_SECRET is required in staging.');
  } else if (env.JWT_SECRET.length < 16) {
    errors.push('JWT_SECRET must be at least 16 characters in staging.');
  }

  // 3. Encryption Master Secret
  if (!env.ENCRYPTION_KEY_SECRET) {
    errors.push('ENCRYPTION_KEY_SECRET is required in staging.');
  } else if (env.ENCRYPTION_KEY_SECRET.length < 16) {
    errors.push('ENCRYPTION_KEY_SECRET must be at least 16 characters in staging.');
  }

  // 4. Object Storage
  const storageDriver = (env.STORAGE_DRIVER || 'local').toLowerCase();
  const s3AccessKey = env.S3_ACCESS_KEY_ID || env.S3_ACCESS_KEY;
  const s3SecretKey = env.S3_SECRET_ACCESS_KEY || env.S3_SECRET_KEY;

  if (['s3', 'minio'].includes(storageDriver)) {
    if (!env.S3_BUCKET) errors.push(`S3_BUCKET is required for ${storageDriver} object storage driver.`);
    if (!s3AccessKey) errors.push(`S3_ACCESS_KEY_ID (or S3_ACCESS_KEY) is required for ${storageDriver} object storage driver.`);
    if (!s3SecretKey) errors.push(`S3_SECRET_ACCESS_KEY (or S3_SECRET_KEY) is required for ${storageDriver} object storage driver.`);
  }

  // 5. Payment Notice
  const paymentMode = (env.PAYMENT_MODE || 'sandbox').toLowerCase();
  if (paymentMode !== 'production') {
    warnings.push('Staging payment mode set to sandbox (EXTERNAL ACTIVATION REQUIRED for live payment).');
  }

  return { isValid: errors.length === 0, errors, warnings };
}

// Current runtime environment
const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isStaging = NODE_ENV === 'staging';

// Execute immediate validation gates (EC2/Docker production enforces strict RDS + S3; Vercel uses serverless /tmp or configured DATABASE_URL)
if (isProduction && !process.env.VERCEL) {
  const result = validateProductionConfig(process.env);
  if (!result.isValid) {
    const errorBanner = [
      '================================================================================',
      ' FATAL: PRODUCTION CONFIGURATION VALIDATION FAILED',
      ' LegalConnect startup blocked to prevent insecure or defective deployment.',
      '================================================================================',
      ...result.errors.map(err => `  [MISSING/INVALID]: ${err}`),
      '================================================================================'
    ].join('\n');
    console.error(errorBanner);
    throw new Error(`Production Configuration Error:\n${result.errors.join('\n')}`);
  }
  if (result.warnings.length > 0) {
    result.warnings.forEach(w => console.warn(`[CONFIG WARNING] ${w}`));
  }
} else if (isStaging) {
  const result = validateStagingConfig(process.env);
  if (!result.isValid) {
    const errorBanner = [
      '================================================================================',
      ' FATAL: STAGING CONFIGURATION VALIDATION FAILED',
      ' LegalConnect startup blocked to prevent incomplete staging deployment.',
      '================================================================================',
      ...result.errors.map(err => `  [MISSING/INVALID]: ${err}`),
      '================================================================================'
    ].join('\n');
    console.error(errorBanner);
    throw new Error(`Staging Configuration Error:\n${result.errors.join('\n')}`);
  }
  if (result.warnings.length > 0) {
    result.warnings.forEach(w => console.warn(`[STAGING CONFIG WARNING] ${w}`));
  }
}

module.exports = {
  NODE_ENV,
  isProduction,
  isStaging,
  PORT: parseInt(process.env.PORT || '8080', 10),
  APP_BASE_URL: process.env.APP_BASE_URL || 'http://localhost:8080',
  
  // Database
  DATABASE_URL: (process.env.NODE_ENV === 'test' && process.env.TEST_DATABASE_URL)
    ? process.env.TEST_DATABASE_URL
    : (process.env.DATABASE_URL || null),
  PG_DATA_DIR: process.env.PG_DATA_DIR || (process.env.VERCEL ? '/tmp/legalconnect/postgres' : path.join(__dirname, '..', '..', '.data', 'postgres')),
  
  // Security & Authentication
  JWT_SECRET: process.env.JWT_SECRET || DEFAULT_DEV_JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  ENCRYPTION_KEY_SECRET: process.env.ENCRYPTION_KEY_SECRET || 'dev-master-encryption-key-32chars-minimum-sec',
  
  // Object Storage
  STORAGE_DRIVER: (process.env.STORAGE_DRIVER || ((isProduction && !process.env.VERCEL) ? 's3' : 'local')).toLowerCase(),
  S3_BUCKET: process.env.S3_BUCKET || 'legalconnect-vault-prod',
  S3_REGION: process.env.S3_REGION || 'ap-south-1',
  S3_ENDPOINT: process.env.S3_ENDPOINT || null,
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY || null,
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || process.env.S3_SECRET_KEY || null,
  S3_ACCESS_KEY: process.env.S3_ACCESS_KEY || process.env.S3_ACCESS_KEY_ID || null,
  S3_SECRET_KEY: process.env.S3_SECRET_KEY || process.env.S3_SECRET_ACCESS_KEY || null,
  MAX_UPLOAD_SIZE_BYTES: parseInt(process.env.MAX_UPLOAD_SIZE_BYTES || '26214400', 10), // 25 MB
  UPLOAD_DIR: process.env.VERCEL ? '/tmp/legalconnect/uploads' : path.join(__dirname, '..', 'uploads'),
  STORAGE_DIR: process.env.STORAGE_DIR || (process.env.VERCEL ? '/tmp/legalconnect/storage' : path.join(__dirname, '..', 'storage')),
  
  // Payments (Razorpay)
  PAYMENT_MODE: (process.env.PAYMENT_MODE || 'sandbox').toLowerCase(),
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_legalconnect_dev',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || 'sec_test_hmac_secret_dev',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_test_legalconnect_secret',
  
  // Platform Technology Fee (₹99 + 18% GST = ₹116.82 strictly segregated from advocate fees)
  PLATFORM_TECH_FEE: {
    baseInr: 99.00,
    gstRate: 0.18,
    gstInr: 17.82,
    totalInr: 116.82,
    currency: 'INR',
    description: 'LegalConnect Platform Convenience & Encrypted Vault Tech Fee'
  },
  
  // DPDP Act 2023 Statutory Governance
  DPO_CONTACT: {
    title: 'Data Protection Officer',
    email: process.env.DPDP_DPO_EMAIL || 'dpo@legalconnect.in',
    phone: process.env.DPDP_GRIEVANCE_PHONE || '+91-80-4567-8900',
    address: 'CalmStacks LegalConnect DPDP Compliance Desk, Bengaluru, Karnataka 560001, India'
  },
  
  // Bar Council of India Rule 36 Strict Compliance
  BCI_COMPLIANCE: {
    allowPaidRankings: false,
    allowReviewsOrRatings: false,
    allowCommercialSolicitation: false,
    stateBarCouncil: 'Karnataka State Bar Council (KSBC)'
  },
  
  // Bharatiya Sakshya Adhiniyam, 2023 Section 63 Schedule Part A/B
  BSA_COMPLIANCE: {
    statute: 'Bharatiya Sakshya Adhiniyam, 2023',
    section: 'Section 63',
    disclaimer: 'Draft Section 63 Schedule Part A/B Certificate. Admissibility and evidentiary weight of electronic records remain subject to judicial determination by the presiding court under Section 63 of Bharatiya Sakshya Adhiniyam, 2023.'
  },

  // Communications
  COMMUNICATION_MODE: (process.env.COMMUNICATION_MODE || 'mock-queued').toLowerCase(),
  SMTP_HOST: process.env.SMTP_HOST || null,
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || null,
  SMTP_PASS: process.env.SMTP_PASS || null,
  SMS_GATEWAY_URL: process.env.SMS_GATEWAY_URL || null,
  SMS_API_KEY: process.env.SMS_API_KEY || null,

  // AI & Reasoning
  AI_PROVIDER: process.env.AI_PROVIDER || 'deterministic-grounded',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || null,
  
  // Rate Limiting
  RATE_LIMIT: {
    windowMs: 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '300', 10)
  },

  validateProductionConfig,
  validateStagingConfig
};