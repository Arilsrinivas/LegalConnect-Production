/**
 * LegalConnect Deployment & Production Release Engineering Validation Suite
 * Tests:
 * 1. Production & Staging Configuration Validation Gates
 * 2. Database SSL & Architecture Constraints (prohibiting sslmode=disable in prod)
 * 3. S3 SigV4 REST Client & Object Storage Abstraction
 * 4. Docker Compose Reconciliation (zero hardcoded secrets, no obsolete version field)
 * 5. Nginx Staging vs Production Separation (clean HTTP 80 staging vs strict TLS prod)
 * 6. Secret Leakage & Key Exposure Audit
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { validateProductionConfig, validateStagingConfig } = require('../src/config');
const { createSigV4Headers, sha256Hex } = require('../src/storage/s3Client');
const storageService = require('../src/storage');
const { StorageService } = require('../src/storage');
const { ImdsCredentialProvider } = require('../src/storage/imdsCredentials');
const http = require('http');

async function runDeploymentConfigTests() {
  console.log('================================================================');
  console.log('LEGALCONNECT DEPLOYMENT & RELEASE ENGINEERING TEST SUITE');
  console.log('Standard: CalmStacks Agent Factory • 12-Factor Config Verification');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      failed++;
    }
  }

  async function testAsync(name, fn) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      failed++;
    }
  }

  console.log('[Suite 1: Production Configuration Validation Gates]');

  test('Config Gate: Missing DATABASE_URL fails in production', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('DATABASE_URL is strictly mandatory')));
  });

  test('Config Gate: DATABASE_URL with sslmode=disable is rejected in production', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=disable',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('sslmode=disable')));
  });

  test('Config Gate: DATABASE_URL with sslmode=require is accepted in production', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(res.isValid, true);
  });

  test('Config Gate: JWT_SECRET < 32 chars or default dev key fails in production', () => {
    const resShort = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'short-key',
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(resShort.isValid, false);
    assert.ok(resShort.errors.some(e => e.includes('at least 32 characters')));

    const resDefault = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'legalconnect-calmstacks-jwt-secret-2026-production',
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(resDefault.isValid, false);
    assert.ok(resDefault.errors.some(e => e.includes('cannot use the development default key')));
  });

  test('Config Gate: ENCRYPTION_KEY_SECRET is mandatory in production', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('ENCRYPTION_KEY_SECRET')));
  });

  test('Config Gate: STORAGE_DRIVER=s3 requires S3_BUCKET; static keys only required for custom S3 endpoints', () => {
    // Missing S3_BUCKET fails even for AWS S3
    const resMissingBucket = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3'
    });
    assert.strictEqual(resMissingBucket.isValid, false);
    assert.ok(resMissingBucket.errors.some(e => e.includes('S3_BUCKET')));
    // In production AWS S3, static access keys are NOT required (IAM role via IMDSv2 is used)
    assert.strictEqual(resMissingBucket.errors.some(e => e.includes('S3_ACCESS_KEY_ID')), false);

    // Custom S3-compatible endpoint in production DOES require static credentials
    const resCustomMissing = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'custom-vault',
      S3_ENDPOINT: 'http://custom-s3.internal:9000'
    });
    assert.strictEqual(resCustomMissing.isValid, false);
    assert.ok(resCustomMissing.errors.some(e => e.includes('S3_ACCESS_KEY_ID')));
    assert.ok(resCustomMissing.errors.some(e => e.includes('S3_SECRET_ACCESS_KEY')));

    // Test with S3_ACCESS_KEY and S3_SECRET_KEY aliases on custom endpoint
    const resWithAliases = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'custom-vault',
      S3_ENDPOINT: 'http://custom-s3.internal:9000',
      S3_ACCESS_KEY: 'my-access-key',
      S3_SECRET_KEY: 'my-secret-key'
    });
    assert.strictEqual(resWithAliases.isValid, true);
  });

  test('Config Gate: Local storage is barred in production by default', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('Local storage is not permitted in production')));
  });

  test('Config Gate: STORAGE_DRIVER=minio is rejected in production (managed S3 required)', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'minio',
      S3_BUCKET: 'prod-vault',
      S3_ACCESS_KEY: 'test-key',
      S3_SECRET_KEY: 'test-secret'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('MinIO container storage is not permitted in production')));
  });

  test('Config Gate: PAYMENT_MODE=production requires Razorpay keys and webhook secret', () => {
    const res = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local',
      ALLOW_LOCAL_STORAGE_IN_PRODUCTION: 'true',
      PAYMENT_MODE: 'production'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('RAZORPAY_KEY_ID')));
    assert.ok(res.errors.some(e => e.includes('RAZORPAY_WEBHOOK_SECRET')));
  });

  console.log('\n[Suite 2: Staging Configuration Validation Gates]');

  test('Staging Gate: Missing DATABASE_URL fails in staging (prohibits PGlite)', () => {
    const res = validateStagingConfig({
      NODE_ENV: 'staging',
      JWT_SECRET: 'staging-key-16ch',
      ENCRYPTION_KEY_SECRET: 'staging-enc-16ch'
    });
    assert.strictEqual(res.isValid, false);
    assert.ok(res.errors.some(e => e.includes('DATABASE_URL is mandatory in staging')));
  });

  test('Staging Gate: DATABASE_URL with sslmode=disable IS permitted in staging internal bridge', () => {
    const res = validateStagingConfig({
      NODE_ENV: 'staging',
      DATABASE_URL: 'postgresql://user:pass@postgres:5432/staging_db?sslmode=disable',
      JWT_SECRET: 'staging-secret-key-32chars-min-sec',
      ENCRYPTION_KEY_SECRET: 'staging-master-vault-encryption-key-32chars',
      STORAGE_DRIVER: 'local'
    });
    assert.strictEqual(res.isValid, true);
  });

  test('Staging Gate: PAYMENT_MODE=sandbox generates non-blocking warning', () => {
    const res = validateStagingConfig({
      NODE_ENV: 'staging',
      DATABASE_URL: 'postgresql://user:pass@postgres:5432/staging_db',
      JWT_SECRET: 'staging-secret-key-32chars-min-sec',
      ENCRYPTION_KEY_SECRET: 'staging-master-vault-encryption-key-32chars',
      STORAGE_DRIVER: 'local',
      PAYMENT_MODE: 'sandbox'
    });
    assert.strictEqual(res.isValid, true);
    assert.ok(res.warnings.some(w => w.includes('EXTERNAL ACTIVATION REQUIRED')));
  });

  console.log('\n[Suite 3: S3 REST Client & AWS SigV4 Signature Verification]');

  test('SigV4: Generates valid AWS4-HMAC-SHA256 Authorization header', () => {
    const headers = createSigV4Headers({
      method: 'PUT',
      url: 'http://minio:9000/my-bucket/test-doc.pdf',
      payload: Buffer.from('%PDF-1.4 test document'),
      accessKey: 'MINIO_TEST_USER',
      secretKey: 'MINIO_TEST_SECRET_KEY_12345',
      region: 'ap-south-1',
      service: 's3'
    });

    assert.ok(headers.Authorization, 'Authorization header must exist');
    assert.ok(headers.Authorization.startsWith('AWS4-HMAC-SHA256 Credential=MINIO_TEST_USER/'));
    assert.ok(headers.Authorization.includes('/ap-south-1/s3/aws4_request'));
    assert.ok(headers.Authorization.includes('SignedHeaders='));
    assert.ok(headers.Authorization.includes('Signature='));
    assert.ok(headers['x-amz-date'], 'x-amz-date header must exist');
    assert.strictEqual(headers['x-amz-content-sha256'], sha256Hex(Buffer.from('%PDF-1.4 test document')));
  });

  test('SigV4: uploadToS3 prepares AES-256 server-side encryption and SHA-256 payload digest', () => {
    const headers = createSigV4Headers({
      method: 'PUT',
      url: 'https://s3.ap-south-1.amazonaws.com/legalconnect-vault/evidence-sample.pdf',
      payload: Buffer.from('%PDF-1.4 sample evidence document'),
      accessKey: 'AKIAIOSFODNN7EXAMPLE',
      secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      region: 'ap-south-1',
      service: 's3',
      extraHeaders: {
        'x-amz-server-side-encryption': 'AES256'
      }
    });

    assert.ok(headers.Authorization.startsWith('AWS4-HMAC-SHA256'));
    assert.strictEqual(headers['x-amz-server-side-encryption'], 'AES256');
    assert.ok(headers.Authorization.includes('x-amz-server-side-encryption'));
  });

  console.log('\n[Suite 4: Docker Compose & Architectural Separation (5 Proofs)]');

  const prodComposePath = path.join(__dirname, '..', '..', 'docker-compose.production.yml');
  const stagingComposePath = path.join(__dirname, '..', '..', 'docker-compose.staging.yml');

  test('Compose: docker-compose.production.yml does not contain obsolete version field', () => {
    const content = fs.readFileSync(prodComposePath, 'utf8');
    assert.strictEqual(content.includes('version:'), false, 'Obsolete version field must be removed');
  });

  test('Proof 1: Staging may use MinIO (pinned pullable release & local endpoint in staging compose)', () => {
    const stagingContent = fs.readFileSync(stagingComposePath, 'utf8');
    assert.ok(stagingContent.includes('container_name: legalconnect-staging-minio'), 'Staging must define minio container');
    assert.ok(stagingContent.includes('rancher/mirrored-minio-minio:RELEASE.2023-07-07T07-13-57Z'), 'Staging must use pinned pullable MinIO image');
    assert.ok(stagingContent.includes('S3_ENDPOINT=${S3_ENDPOINT:-http://minio:9000}'), 'Staging app must point to internal minio endpoint');

    // Staging config validation accepts STORAGE_DRIVER=minio or s3
    const resMinio = validateStagingConfig({
      NODE_ENV: 'staging',
      DATABASE_URL: 'postgresql://u:p@localhost:5432/d',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'minio',
      S3_BUCKET: 'staging-vault',
      S3_ACCESS_KEY: 'minio_user',
      S3_SECRET_KEY: 'minio_pass'
    });
    assert.strictEqual(resMinio.isValid, true, 'Staging must accept STORAGE_DRIVER=minio');
  });

  test('Proof 2: Production uses S3 (STORAGE_DRIVER=s3 and AWS regional S3 environment)', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');
    assert.ok(prodContent.includes('STORAGE_DRIVER=${STORAGE_DRIVER:-s3}'), 'Production compose must default to STORAGE_DRIVER=s3');
    assert.ok(prodContent.includes('S3_BUCKET=${S3_BUCKET}'), 'Production compose must configure S3_BUCKET');
    assert.ok(prodContent.includes('S3_REGION=${S3_REGION:-ap-south-1}'), 'Production compose must configure S3_REGION');
    assert.ok(prodContent.includes('S3_ACCESS_KEY_ID=${S3_ACCESS_KEY_ID'), 'Production compose must pass S3_ACCESS_KEY_ID');

    // Production config validation requires S3 with IAM role (zero static keys required)
    const resS3 = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'legalconnect-vault-prod',
      S3_ENDPOINT: 'https://s3.ap-south-1.amazonaws.com'
    });
    assert.strictEqual(resS3.isValid, true, 'Production must validate successfully with STORAGE_DRIVER=s3 and IAM role');
  });

  test('Proof 3: Production does not depend on MinIO (zero minio service, zero depends_on, zero volumes, rejected in config)', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');
    
    // Assert no minio service block
    assert.strictEqual(prodContent.includes('container_name: legalconnect-minio'), false, 'Production compose must NOT have legalconnect-minio container');
    assert.strictEqual(prodContent.includes('image: rancher/mirrored-minio-minio'), false, 'Production compose must NOT reference MinIO image');
    assert.strictEqual(prodContent.includes('minio:latest'), false, 'Production compose must NOT reference minio:latest');
    assert.strictEqual(prodContent.includes('minio_vault_data:'), false, 'Production compose must NOT define minio_vault_data volume');
    
    // Assert app does not depend on minio
    assert.strictEqual(prodContent.includes('minio:\n        condition: service_healthy'), false, 'app must NOT depend on minio service in production');
    
    // Assert production config rejects minio driver
    const resMinioInProd = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'minio',
      S3_BUCKET: 'prod-vault',
      S3_ACCESS_KEY: 'user',
      S3_SECRET_KEY: 'pass'
    });
    assert.strictEqual(resMinioInProd.isValid, false, 'Production config must reject STORAGE_DRIVER=minio');
  });

  test('Proof 4: Production never uses local filesystem storage (barred by default, no local volume mount)', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');
    assert.strictEqual(prodContent.includes('/app/data/vault'), false, 'Production compose must NOT mount local filesystem vault directory');

    // Production config rejects local storage unless explicitly overridden
    const resLocal = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 'local'
    });
    assert.strictEqual(resLocal.isValid, false, 'Local storage must be barred in production');
    assert.ok(resLocal.errors.some(e => e.includes('Local storage is not permitted in production')));
  });

  test('Proof 5: Secrets are not hardcoded (zero plaintext secrets, pure environment variable substitution)', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');

    const stagingContent = fs.readFileSync(stagingComposePath, 'utf8');

    // Assert zero hardcoded fallback passwords or credentials
    assert.strictEqual(prodContent.includes('ChangeMeSecurePassword2026!'), false, 'Hardcoded PG password must not exist');
    assert.strictEqual(prodContent.includes('minio_secret_key_2026!'), false, 'Hardcoded MinIO secret must not exist');
    assert.strictEqual(prodContent.includes('minio_admin'), false, 'Hardcoded MinIO admin user must not exist');
    assert.strictEqual(prodContent.includes('?sslmode=disable'), false, 'Hardcoded sslmode=disable must not exist in production compose');

    // Assert environment variable substitution is used for all sensitive fields
    assert.ok(prodContent.includes('DATABASE_URL=${DATABASE_URL}'), 'DATABASE_URL must use env var');
    assert.ok(prodContent.includes('JWT_SECRET=${JWT_SECRET}'), 'JWT_SECRET must use env var');
    assert.ok(prodContent.includes('ENCRYPTION_KEY_SECRET=${ENCRYPTION_KEY_SECRET}'), 'ENCRYPTION_KEY_SECRET must use env var');
    assert.ok(stagingContent.includes('POSTGRES_USER='), 'POSTGRES_USER must use env var');
    assert.ok(stagingContent.includes('POSTGRES_PASSWORD='), 'POSTGRES_PASSWORD must use env var');
    assert.ok(prodContent.includes('S3_ACCESS_KEY_ID=${S3_ACCESS_KEY_ID'), 'S3_ACCESS_KEY_ID must use env var');
    assert.ok(prodContent.includes('S3_SECRET_ACCESS_KEY=${S3_SECRET_ACCESS_KEY'), 'S3_SECRET_ACCESS_KEY must use env var');
    assert.ok(prodContent.includes('RAZORPAY_KEY_ID=${RAZORPAY_KEY_ID}'), 'RAZORPAY_KEY_ID must use env var');
    assert.ok(prodContent.includes('RAZORPAY_KEY_SECRET=${RAZORPAY_KEY_SECRET}'), 'RAZORPAY_KEY_SECRET must use env var');
    assert.ok(prodContent.includes('RAZORPAY_WEBHOOK_SECRET=${RAZORPAY_WEBHOOK_SECRET}'), 'RAZORPAY_WEBHOOK_SECRET must use env var');
    assert.ok(prodContent.includes('SMTP_PASS=${SMTP_PASS}'), 'SMTP_PASS must use env var');
    assert.ok(prodContent.includes('SMS_API_KEY=${SMS_API_KEY}'), 'SMS_API_KEY must use env var');
  });

  test('Proof 6: Backup worker uses daemon execution and heartbeat healthcheck (zero HTTP fake server)', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');
    const stagingContent = fs.readFileSync(stagingComposePath, 'utf8');

    // Assert both compose files execute backup daemon
    assert.ok(prodContent.includes('command: ["node", "scripts/backup-cron.js", "--daemon"]'), 'Prod backup must run daemon');
    assert.ok(stagingContent.includes('command: ["node", "scripts/backup-cron.js", "--daemon"]'), 'Staging backup must run daemon');

    // Assert both compose files use scripts/backup-healthcheck.js
    assert.ok(prodContent.includes('scripts/backup-healthcheck.js'), 'Prod backup must probe scripts/backup-healthcheck.js');
    assert.ok(stagingContent.includes('scripts/backup-healthcheck.js'), 'Staging backup must probe scripts/backup-healthcheck.js');

    // Assert no fake HTTP server probes on localhost:8080 in backup-cron
    const extractBackupService = (content) => {
      const match = content.match(/backup-cron:[\s\S]*?(?=\n\s\s[a-z0-9_-]+:|$)/);
      return match ? match[0] : '';
    };
    const prodBackup = extractBackupService(prodContent);
    const stagingBackup = extractBackupService(stagingContent);

    assert.strictEqual(prodBackup.includes('http://localhost:8080'), false, 'Prod backup must not probe port 8080');
    assert.strictEqual(stagingBackup.includes('http://localhost:8080'), false, 'Staging backup must not probe port 8080');
  });

  test('Proof 7: Backup healthcheck mechanism validates freshness, timeout, and failure state', () => {
    const { spawnSync } = require('child_process');
    const os = require('os');
    const tmpHeartbeat = path.join(os.tmpdir(), `test-hb-${Date.now()}.json`);

    // 1. Missing file fails
    let res = spawnSync('node', [path.join(__dirname, '..', '..', 'scripts', 'backup-healthcheck.js')], {
      env: { ...process.env, BACKUP_HEARTBEAT_FILE: path.join(os.tmpdir(), `nonexistent-${Date.now()}.json`) },
      encoding: 'utf8'
    });
    assert.strictEqual(res.status, 1, 'Missing heartbeat must exit 1');

    // 2. Fresh healthy heartbeat passes
    fs.writeFileSync(tmpHeartbeat, JSON.stringify({
      pid: process.pid,
      status: 'healthy',
      lastHeartbeatTimestamp: Date.now(),
      uptimeSeconds: 10,
      consecutiveFailures: 0
    }));
    res = spawnSync('node', [path.join(__dirname, '..', '..', 'scripts', 'backup-healthcheck.js')], {
      env: { ...process.env, BACKUP_HEARTBEAT_FILE: tmpHeartbeat, BACKUP_MAX_HEARTBEAT_AGE_MS: '30000' },
      encoding: 'utf8'
    });
    assert.strictEqual(res.status, 0, 'Fresh healthy heartbeat must exit 0');

    // 3. Stale timeout fails
    fs.writeFileSync(tmpHeartbeat, JSON.stringify({
      pid: process.pid,
      status: 'healthy',
      lastHeartbeatTimestamp: Date.now() - 60000,
      uptimeSeconds: 70
    }));
    res = spawnSync('node', [path.join(__dirname, '..', '..', 'scripts', 'backup-healthcheck.js')], {
      env: { ...process.env, BACKUP_HEARTBEAT_FILE: tmpHeartbeat, BACKUP_MAX_HEARTBEAT_AGE_MS: '5000' },
      encoding: 'utf8'
    });
    assert.strictEqual(res.status, 1, 'Stale heartbeat must exit 1 on timeout');

    // 4. Unhealthy state fails
    fs.writeFileSync(tmpHeartbeat, JSON.stringify({
      pid: process.pid,
      status: 'unhealthy',
      lastHeartbeatTimestamp: Date.now(),
      consecutiveFailures: 3
    }));
    res = spawnSync('node', [path.join(__dirname, '..', '..', 'scripts', 'backup-healthcheck.js')], {
      env: { ...process.env, BACKUP_HEARTBEAT_FILE: tmpHeartbeat },
      encoding: 'utf8'
    });
    assert.strictEqual(res.status, 1, 'Unhealthy status must exit 1');

    try { fs.unlinkSync(tmpHeartbeat); } catch (e) {}
  });

  console.log('\n[Suite 5: Nginx Configuration Reconciliation]');

  const prodNginxPath = path.join(__dirname, '..', '..', 'nginx', 'nginx.conf');
  const stagingNginxPath = path.join(__dirname, '..', '..', 'nginx', 'nginx.staging.conf');

  test('Nginx: nginx.staging.conf provides clean HTTP 80 proxy with zero TLS cert dependencies', () => {
    const content = fs.readFileSync(stagingNginxPath, 'utf8');
    assert.ok(content.includes('listen 80;'), 'Must listen on port 80');
    assert.strictEqual(content.includes('ssl_certificate'), false, 'Must not require SSL certificate files');
    assert.ok(content.includes('proxy_pass http://legalconnect_backend;'), 'Must proxy to upstream app');
    assert.ok(content.includes('limit_req_zone'), 'Must enforce rate limiting');
  });

  test('Nginx: nginx.conf provides strict TLS 1.2/1.3 reverse proxy with security headers', () => {
    const content = fs.readFileSync(prodNginxPath, 'utf8');
    assert.ok(content.includes('listen 443 ssl http2;'), 'Must listen on HTTPS 443');
    assert.ok(content.includes('ssl_protocols TLSv1.2 TLSv1.3;'), 'Must enforce TLS 1.2 and 1.3');
    assert.ok(content.includes('Strict-Transport-Security'), 'Must set HSTS');
    assert.ok(content.includes('Content-Security-Policy'), 'Must set CSP');
    assert.ok(content.includes('return 301 https://$host$request_uri;'), 'Must redirect HTTP 80 to HTTPS 443');
  });

  test('Security Audit: Zero private keys (*.key, *.pem) are committed to git', () => {
    const walkDir = (dir) => {
      let results = [];
      const list = fs.readdirSync(dir);
      list.forEach(file => {
        if (['node_modules', '.git', '.data', '.worktrees'].includes(file)) return;
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat && stat.isDirectory()) {
          results = results.concat(walkDir(filePath));
        } else {
          if (file.endsWith('.key') || file.endsWith('.pem') || file.endsWith('.cert')) {
            results.push(filePath);
          }
        }
      });
      return results;
    };

    const keys = walkDir(path.join(__dirname, '..', '..'));
    assert.strictEqual(keys.length, 0, `No private keys must be committed (found: ${keys.join(', ')})`);
  });

  console.log('\n[Suite 6: AWS S3 IAM Role & EC2 IMDSv2 Credential Provider Tests]');

  // Mock IMDSv2 HTTP Server Helper
  function createMockImdsServer(handler) {
    return new Promise((resolve) => {
      const server = http.createServer(handler);
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        const endpoint = `http://127.0.0.1:${port}`;
        resolve({
          endpoint,
          close: () => new Promise(res => server.close(res))
        });
      });
    });
  }

  await testAsync('IMDSv2: AWS S3 + IAM-role credential path acquires temporary STS credentials and generates SigV4 with session token', async () => {
    const mockToken = 'mock-imds-token-abc-123';
    const mockRole = 'LegalConnectProductionEC2Role';
    const mockCreds = {
      Code: 'Success',
      LastUpdated: '2026-10-05T10:00:00Z',
      Type: 'AWS-HMAC',
      AccessKeyId: 'ASIA_MOCK_ACCESS_KEY_ID',
      SecretAccessKey: 'mock_secret_access_key_999',
      Token: 'mock_sts_session_token_xyz888',
      Expiration: new Date(Date.now() + 3600000).toISOString()
    };

    const mock = await createMockImdsServer((req, res) => {
      if (req.method === 'PUT' && req.url === '/latest/api/token') {
        const ttl = req.headers['x-aws-ec2-metadata-token-ttl-seconds'];
        assert.ok(ttl, 'Must provide x-aws-ec2-metadata-token-ttl-seconds header');
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(mockToken);
      } else if (req.method === 'GET' && req.url === '/latest/meta-data/iam/security-credentials/') {
        assert.strictEqual(req.headers['x-aws-ec2-metadata-token'], mockToken);
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(`${mockRole}\n`);
      } else if (req.method === 'GET' && req.url === `/latest/meta-data/iam/security-credentials/${mockRole}`) {
        assert.strictEqual(req.headers['x-aws-ec2-metadata-token'], mockToken);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(mockCreds));
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    try {
      const provider = new ImdsCredentialProvider({ endpoint: mock.endpoint });
      const svc = new StorageService({
        driver: 's3',
        s3Endpoint: 'https://s3.ap-south-1.amazonaws.com',
        s3Bucket: 'legalconnect-vault-prod',
        imdsProvider: provider
      });

      assert.strictEqual(svc.isAwsS3(), true);
      const creds = await svc.getStorageCredentials();
      assert.strictEqual(creds.accessKey, 'ASIA_MOCK_ACCESS_KEY_ID');
      assert.strictEqual(creds.secretKey, 'mock_secret_access_key_999');
      assert.strictEqual(creds.sessionToken, 'mock_sts_session_token_xyz888');

      // Verify SigV4 header signing with session token
      const headers = createSigV4Headers({
        method: 'PUT',
        url: 'https://s3.ap-south-1.amazonaws.com/legalconnect-vault-prod/evidence.pdf',
        payload: Buffer.from('%PDF-1.4 test'),
        accessKey: creds.accessKey,
        secretKey: creds.secretKey,
        sessionToken: creds.sessionToken,
        region: 'ap-south-1',
        service: 's3'
      });

      assert.ok(headers.Authorization.startsWith('AWS4-HMAC-SHA256'));
      assert.strictEqual(headers['x-amz-security-token'], 'mock_sts_session_token_xyz888');
      assert.ok(headers.Authorization.includes('x-amz-security-token'));
    } finally {
      await mock.close();
    }
  });

  await testAsync('IMDSv2: MinIO + static credentials path ignores IMDS and returns static keys', async () => {
    const svc = new StorageService({
      driver: 's3',
      s3Endpoint: 'http://minio:9000',
      s3Bucket: 'staging-vault',
      s3AccessKey: 'minio_user',
      s3SecretKey: 'minio_secret'
    });

    assert.strictEqual(svc.isAwsS3(), false);
    const creds = await svc.getStorageCredentials();
    assert.strictEqual(creds.accessKey, 'minio_user');
    assert.strictEqual(creds.secretKey, 'minio_secret');
    assert.strictEqual(creds.sessionToken, null);
  });

  test('IMDSv2: Missing static credentials in production AWS mode passes validation but custom S3 fails', () => {
    // AWS S3 mode in production does NOT require static keys
    const resAws = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'prod-vault',
      S3_ENDPOINT: 'https://s3.ap-south-1.amazonaws.com'
    });
    assert.strictEqual(resAws.isValid, true);

    // Custom S3 endpoint in production REQUIRES static keys
    const resCustom = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'prod-vault',
      S3_ENDPOINT: 'http://custom-s3.local:9000'
    });
    assert.strictEqual(resCustom.isValid, false);
    assert.ok(resCustom.errors.some(e => e.includes('S3_ACCESS_KEY_ID')));
    assert.ok(resCustom.errors.some(e => e.includes('S3_SECRET_ACCESS_KEY')));
  });

  await testAsync('IMDSv2: Credential refresh and expiration handling (automatic renewal within 5-min buffer)', async () => {
    let credentialFetchCount = 0;
    let expirationOffsetMs = 2 * 60 * 1000; // 2 minutes from now (< 5 min buffer)

    const mock = await createMockImdsServer((req, res) => {
      if (req.method === 'PUT' && req.url === '/latest/api/token') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('token-for-refresh');
      } else if (req.method === 'GET' && req.url === '/latest/meta-data/iam/security-credentials/') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('LegalConnectProductionEC2Role\n');
      } else if (req.method === 'GET' && req.url.includes('/security-credentials/LegalConnectProductionEC2Role')) {
        credentialFetchCount++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          Code: 'Success',
          AccessKeyId: `AKIA_REFRESH_${credentialFetchCount}`,
          SecretAccessKey: `secret_${credentialFetchCount}`,
          Token: `token_${credentialFetchCount}`,
          Expiration: new Date(Date.now() + expirationOffsetMs).toISOString()
        }));
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    try {
      const provider = new ImdsCredentialProvider({ endpoint: mock.endpoint });

      // First fetch: returns creds expiring in 2 mins (< REFRESH_BUFFER_MS of 5 mins)
      const creds1 = await provider.getCredentials();
      assert.strictEqual(credentialFetchCount, 1);
      assert.strictEqual(creds1.accessKeyId, 'AKIA_REFRESH_1');

      // Second call: because expiration (2m) is within 5-minute buffer, provider refreshes automatically
      const creds2 = await provider.getCredentials();
      assert.strictEqual(credentialFetchCount, 2);
      assert.strictEqual(creds2.accessKeyId, 'AKIA_REFRESH_2');

      // Now set expiration to 1 hour (> 5 min buffer)
      expirationOffsetMs = 60 * 60 * 1000;
      provider.clearCache();

      const creds3 = await provider.getCredentials();
      assert.strictEqual(credentialFetchCount, 3);
      assert.strictEqual(creds3.accessKeyId, 'AKIA_REFRESH_3');

      // Subsequent call: valid cached credentials used, no extra IMDS request
      const creds4 = await provider.getCredentials();
      assert.strictEqual(credentialFetchCount, 3, 'Should use cached credentials when outside refresh buffer');
      assert.strictEqual(creds4.accessKeyId, 'AKIA_REFRESH_3');
    } finally {
      await mock.close();
    }
  });

  await testAsync('IMDSv2: Failure handling when IMDS returns errors or times out', async () => {
    // Subcase A: HTTP 403 Forbidden from token endpoint (strict IMDSv2 enforcement)
    const mockForbidden = await createMockImdsServer((req, res) => {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
    });

    try {
      const provider = new ImdsCredentialProvider({ endpoint: mockForbidden.endpoint });
      await assert.rejects(
        async () => await provider.getCredentials(),
        /IMDSv2 token acquisition failed \(HTTP 403\)\. Unauthenticated IMDSv1 fallback is prohibited\./
      );
    } finally {
      await mockForbidden.close();
    }

    // Subcase B: Empty role list (no IAM role attached)
    const mockNoRole = await createMockImdsServer((req, res) => {
      if (req.method === 'PUT') {
        res.writeHead(200);
        res.end('token');
      } else {
        res.writeHead(200);
        res.end('');
      }
    });

    try {
      const provider = new ImdsCredentialProvider({ endpoint: mockNoRole.endpoint });
      await assert.rejects(
        async () => await provider.getCredentials(),
        /No IAM role attached to EC2 instance/
      );
    } finally {
      await mockNoRole.close();
    }

    // Subcase C: Network timeout
    const mockTimeout = await createMockImdsServer((req, res) => {
      // Do not respond; induce timeout
    });

    try {
      const provider = new ImdsCredentialProvider({ endpoint: mockTimeout.endpoint, timeoutMs: 100 });
      await assert.rejects(
        async () => await provider.getCredentials(),
        /IMDSv2 request timed out/
      );
    } finally {
      await mockTimeout.close();
    }
  });

  console.log('\n================================================================');
  console.log(`DEPLOYMENT CONFIGURATION TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runDeploymentConfigTests().catch(err => {
    console.error('Fatal deployment test failure:', err);
    process.exit(1);
  });
}

module.exports = { runDeploymentConfigTests };
