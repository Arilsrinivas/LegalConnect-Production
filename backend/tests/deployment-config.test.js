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

  test('Config Gate: STORAGE_DRIVER=s3 requires S3_BUCKET and credentials', () => {
    const resMissing = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3'
    });
    assert.strictEqual(resMissing.isValid, false);
    assert.ok(resMissing.errors.some(e => e.includes('S3_BUCKET')));
    assert.ok(resMissing.errors.some(e => e.includes('S3_ACCESS_KEY_ID')));

    // Test with S3_ACCESS_KEY and S3_SECRET_KEY aliases
    const resWithAliases = validateProductionConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY_SECRET: 'b'.repeat(32),
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'prod-vault',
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

  console.log('\n[Suite 4: Docker Compose Reconciliation]');

  const prodComposePath = path.join(__dirname, '..', '..', 'docker-compose.production.yml');
  const stagingComposePath = path.join(__dirname, '..', '..', 'docker-compose.staging.yml');

  test('Compose: docker-compose.production.yml does not contain obsolete version field', () => {
    const content = fs.readFileSync(prodComposePath, 'utf8');
    assert.strictEqual(content.includes('version:'), false, 'Obsolete version field must be removed');
  });

  test('Compose: docker-compose.production.yml contains zero hardcoded fallback passwords', () => {
    const content = fs.readFileSync(prodComposePath, 'utf8');
    assert.strictEqual(content.includes('ChangeMeSecurePassword2026!'), false, 'Hardcoded PG password must not exist');
    assert.strictEqual(content.includes('minio_secret_key_2026!'), false, 'Hardcoded MinIO secret must not exist');
    assert.strictEqual(content.includes('minio_admin'), false, 'Hardcoded MinIO admin user must not exist');
    assert.strictEqual(content.includes('?sslmode=disable'), false, 'Hardcoded sslmode=disable must not exist in production compose');
  });

  test('Compose: docker-compose.production.yml includes ENCRYPTION_KEY_SECRET', () => {
    const content = fs.readFileSync(prodComposePath, 'utf8');
    assert.ok(content.includes('ENCRYPTION_KEY_SECRET=${ENCRYPTION_KEY_SECRET}'), 'ENCRYPTION_KEY_SECRET must be passed to app container');
  });

  test('Compose: docker-compose.staging.yml exists and defines isolated staging network', () => {
    const content = fs.readFileSync(stagingComposePath, 'utf8');
    assert.strictEqual(content.includes('version:'), false, 'Obsolete version field must be removed');
    assert.ok(content.includes('NODE_ENV=staging'), 'Must set NODE_ENV=staging');
    assert.ok(content.includes('nginx.staging.conf'), 'Must mount nginx.staging.conf');
  });

  test('Compose: MinIO image uses verified pinned pullable release across staging and production', () => {
    const prodContent = fs.readFileSync(prodComposePath, 'utf8');
    const stagingContent = fs.readFileSync(stagingComposePath, 'utf8');
    
    // Prohibit unpullable tag
    assert.strictEqual(prodContent.includes('RELEASE.2024-03-30T09-41-56Z'), false, 'Obsolete unpullable MinIO tag must be removed from production');
    assert.strictEqual(stagingContent.includes('RELEASE.2024-03-30T09-41-56Z'), false, 'Obsolete unpullable MinIO tag must be removed from staging');
    
    // Prohibit unpinned latest
    assert.strictEqual(prodContent.includes('minio:latest'), false, 'Unpinned latest MinIO tag is prohibited in production');
    assert.strictEqual(stagingContent.includes('minio:latest'), false, 'Unpinned latest MinIO tag is prohibited in staging');

    // Assert pinned pullable release
    const expectedImage = 'rancher/mirrored-minio-minio:RELEASE.2023-07-07T07-13-57Z';
    assert.ok(prodContent.includes(expectedImage), 'Production compose must use pinned pullable MinIO release');
    assert.ok(stagingContent.includes(expectedImage), 'Staging compose must use pinned pullable MinIO release');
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
