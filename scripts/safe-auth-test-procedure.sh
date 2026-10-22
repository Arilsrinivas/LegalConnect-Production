#!/usr/bin/env bash
# ==============================================================================
# LegalConnect Safe Test Procedure & Isolated Migration Verification
# Complies with Auth Phase 1 Safety Correction:
# - Uses disposable PostgreSQL 18.x container
# - Never connects to or modifies production RDS
# - Never reads production .env credentials
# - Proves migration apply, rollback, application startup, and credential compatibility
# - Executes auth-sessions.test.js and security tests
# - Completely destroys disposable database upon completion
# ==============================================================================

set -euo pipefail

# Ensure we DO NOT inherit or use production DATABASE_URL
unset DATABASE_URL || true

PROJECT_DIR="/opt/legalconnect"
RAND_SUFFIX="$(head -c 6 /dev/urandom | xxd -p)"
CONTAINER_NAME="lc-pg18-test-${RAND_SUFFIX}"
NET_NAME="lc-net-test-${RAND_SUFFIX}"
DB_NAME="legalconnect_test"
DB_USER="postgres"
DB_PASS="disposable_test_pass_${RAND_SUFFIX}"

echo "================================================================================"
echo "LEGALCONNECT ISOLATED AUTH & MIGRATION SAFETY VERIFICATION"
echo "Target PostgreSQL Version: PostgreSQL 18.x (disposable)"
echo "Target Database: ${DB_NAME} (isolated test network)"
echo "================================================================================"

cleanup() {
  echo ""
  echo "================================================================================"
  echo "[TEARDOWN] Destroying disposable PostgreSQL 18 container and test network..."
  echo "================================================================================"
  docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
  docker network rm "${NET_NAME}" >/dev/null 2>&1 || true
  echo "[TEARDOWN] Cleanup complete. Disposable test container destroyed."
  echo "[TEARDOWN] Production RDS was NEVER touched."
}
trap cleanup EXIT INT TERM

echo ""
echo "[Step 1/7] Creating isolated Docker network: ${NET_NAME}..."
docker network create "${NET_NAME}" >/dev/null

echo "[Step 2/7] Launching disposable PostgreSQL 18 container: ${CONTAINER_NAME}..."
docker run -d \
  --name "${CONTAINER_NAME}" \
  --network "${NET_NAME}" \
  -e POSTGRES_PASSWORD="${DB_PASS}" \
  -e POSTGRES_DB="${DB_NAME}" \
  -v "${PROJECT_DIR}/contracts:/contracts:ro" \
  -v "${PROJECT_DIR}/database/migrations:/migrations:ro" \
  postgres:18-alpine >/dev/null

echo "Waiting for PostgreSQL 18 to initialize and accept connections..."
MAX_RETRIES=30
until docker exec "${CONTAINER_NAME}" pg_isready -U "${DB_USER}" -d "${DB_NAME}" >/dev/null 2>&1 || [ $MAX_RETRIES -eq 0 ]; do
  sleep 1
  MAX_RETRIES=$((MAX_RETRIES - 1))
done

if [ $MAX_RETRIES -eq 0 ]; then
  echo "ERROR: PostgreSQL 18 failed to start within timeout."
  exit 1
fi

PG_VERSION=$(docker exec "${CONTAINER_NAME}" postgres --version)
echo "Confirmed database engine: ${PG_VERSION}"

echo ""
echo "[Step 3/7] Initializing schema from contracts/schema.sql..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f /contracts/schema.sql >/dev/null
echo "Base schema initialized successfully."

echo ""
echo "[Step 4/7] Testing Migration Apply & Rollback Safety (Requirement 8)..."

echo "  4a. Applying migration: database/migrations/20261006_002_user_sessions.sql..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f /migrations/20261006_002_user_sessions.sql >/dev/null

SESSIONS_COUNT=$(docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_name = 'user_sessions';")
if [ "${SESSIONS_COUNT}" != "1" ]; then
  echo "ERROR: user_sessions table was not created by migration."
  exit 1
fi
echo "  [PASS] Migration applied: user_sessions table exists."

echo "  4b. Testing rollback: database/migrations/20261006_002_user_sessions_down.sql..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f /migrations/20261006_002_user_sessions_down.sql >/dev/null

SESSIONS_DOWN_COUNT=$(docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_name = 'user_sessions';")
if [ "${SESSIONS_DOWN_COUNT}" != "0" ]; then
  echo "ERROR: user_sessions table still exists after rollback."
  exit 1
fi
echo "  [PASS] Rollback successful: user_sessions table and indexes dropped cleanly."

echo "  4c. Re-applying migration 20261006_002_user_sessions.sql..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -f /migrations/20261006_002_user_sessions.sql >/dev/null
echo "  [PASS] Re-application successful: user_sessions table re-created."

echo "  4d. Proving existing auth credentials remain compatible..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 << 'EOF' >/dev/null
INSERT INTO users (id, role, full_name, email, phone_number_masked, phone_hash, is_active)
VALUES ('11111111-1111-1111-1111-111111111111', 'LITIGANT', 'Compatibility Litigant', 'compat.litigant@example.com', '+91XXXXX01', 'hash01', TRUE);

INSERT INTO auth_credentials (user_id, password_hash, salt)
VALUES ('11111111-1111-1111-1111-111111111111', 'a1b2c3d4e5f6', 'salt01');

SELECT u.id, u.email, c.password_hash
FROM users u
JOIN auth_credentials c ON u.id = c.user_id
WHERE u.email = 'compat.litigant@example.com';

DELETE FROM auth_credentials WHERE user_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM users WHERE id = '11111111-1111-1111-1111-111111111111';
EOF
echo "  [PASS] Existing auth credentials schema verified compatible."

TEST_DB_URL="postgresql://${DB_USER}:${DB_PASS}@${CONTAINER_NAME}:5432/${DB_NAME}"

echo ""
echo "[Step 5/7] Proving application starts with migration applied..."
docker run --rm \
  --network "${NET_NAME}" \
  -v "${PROJECT_DIR}:/opt/legalconnect" \
  -w /opt/legalconnect \
  -e NODE_ENV=test \
  -e NODE_PATH=/app/node_modules \
  -e DATABASE_URL="${TEST_DB_URL}" \
  -e TEST_DATABASE_URL="${TEST_DB_URL}" \
  legalconnect-app node -e '
    const { getDatabase } = require("./backend/src/db");
    const { assertSafeTestDatabase } = require("./backend/src/db-guard");
    (async () => {
      assertSafeTestDatabase(process.env.TEST_DATABASE_URL);
      const db = await getDatabase();
      const res = await db.query("SELECT count(*) as count FROM information_schema.tables WHERE table_name = '\''user_sessions'\'';");
      if (parseInt(res.rows[0].count, 10) !== 1) throw new Error("user_sessions table missing");
      console.log("  [PASS] Application successfully connected to test DB with user_sessions table present.");
      await db.close();
      process.exit(0);
    })().catch(err => {
      console.error(err);
      process.exit(1);
    });
  '

echo ""
echo "[Step 6/7] Running dedicated auth-sessions.test.js against isolated test DB..."
docker run --rm \
  --network "${NET_NAME}" \
  -v "${PROJECT_DIR}:/opt/legalconnect" \
  -w /opt/legalconnect \
  -e NODE_ENV=test \
  -e NODE_PATH=/app/node_modules \
  -e DATABASE_URL="${TEST_DB_URL}" \
  -e TEST_DATABASE_URL="${TEST_DB_URL}" \
  legalconnect-app node backend/tests/auth-sessions.test.js

echo ""
echo "[Step 7/7] Running relevant security tests against isolated test DB..."
docker run --rm \
  --network "${NET_NAME}" \
  -v "${PROJECT_DIR}:/opt/legalconnect" \
  -w /opt/legalconnect \
  -e NODE_ENV=test \
  -e NODE_PATH=/app/node_modules \
  -e DATABASE_URL="${TEST_DB_URL}" \
  -e TEST_DATABASE_URL="${TEST_DB_URL}" \
  legalconnect-app node backend/tests/security-redteam.test.js

echo ""
echo "================================================================================"
echo "ALL TEST SUITES PASSED ON ISOLATED TEST DATABASE."
echo "================================================================================"
