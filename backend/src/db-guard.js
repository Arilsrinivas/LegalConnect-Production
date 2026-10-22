/**
 * LegalConnect Database Safety Guard
 * Prevents test suites and development scripts from connecting to production RDS.
 *
 * CRITICAL SAFETY RULES:
 * 1. Must reject the production RDS hostname.
 * 2. Must reject any DATABASE_URL whose database name is legalconnect_prod (or contains prod).
 * 3. Must reject any URL without an explicit test database indicator (database name must contain 'test').
 * 4. Must fail safely and NEVER print passwords, credentials, or the full connection string.
 */

class DatabaseGuardError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DatabaseGuardError';
  }
}

const PROD_RDS_HOST = 'legalconnect-production-db.c9o0ue4ek7xv.ap-south-1.rds.amazonaws.com';

/**
 * Validates that a database connection URL is safe for test execution.
 * Throws DatabaseGuardError if the URL is unsafe, invalid, or points to production.
 *
 * @param {string} databaseUrl - The PostgreSQL connection URL to validate.
 * @returns {{ safe: boolean, hostname: string, database: string }} Sanitized connection summary.
 */
function assertSafeTestDatabase(databaseUrl) {
  if (!databaseUrl || typeof databaseUrl !== 'string' || !databaseUrl.trim()) {
    throw new DatabaseGuardError(
      'DATABASE GUARD: TEST_DATABASE_URL is missing or empty. A dedicated test database URL is required.'
    );
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl.trim());
  } catch (err) {
    throw new DatabaseGuardError(
      'DATABASE GUARD: Invalid database connection URL format. Unable to parse.'
    );
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new DatabaseGuardError(
      `DATABASE GUARD: Invalid protocol "${parsed.protocol}". Expected postgres: or postgresql:.`
    );
  }

  const hostname = (parsed.hostname || '').toLowerCase();
  const dbName = (parsed.pathname || '').replace(/^\//, '').toLowerCase();

  // 1. Reject production RDS host or any AWS RDS host
  if (hostname === PROD_RDS_HOST || hostname.includes(PROD_RDS_HOST) || hostname.endsWith('.rds.amazonaws.com')) {
    throw new DatabaseGuardError(
      `DATABASE GUARD: Unsafe database host "${hostname}". Connection to Amazon RDS is strictly forbidden during tests.`
    );
  }

  // 2. Reject database name 'legalconnect_prod' or any database name containing 'prod'
  if (dbName === 'legalconnect_prod' || dbName.includes('prod') || dbName.includes('production')) {
    throw new DatabaseGuardError(
      `DATABASE GUARD: Unsafe database name "${dbName}". Tests cannot run against production database.`
    );
  }

  if (!dbName) {
    throw new DatabaseGuardError(
      'DATABASE GUARD: Connection URL does not specify a target database name.'
    );
  }

  // 3. Require explicit test database indicator in database name
  if (!dbName.includes('test')) {
    throw new DatabaseGuardError(
      `DATABASE GUARD: Database name "${dbName}" lacks explicit test indicator. Database name must contain "test" (e.g. legalconnect_test).`
    );
  }

  return {
    safe: true,
    hostname,
    database: dbName
  };
}

module.exports = {
  assertSafeTestDatabase,
  DatabaseGuardError,
  PROD_RDS_HOST
};
