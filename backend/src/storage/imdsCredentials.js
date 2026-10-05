/**
 * AWS EC2 Instance Metadata Service Version 2 (IMDSv2) Credential Provider
 * Standard: RFC 7515 • AWS IMDSv2 Security Specification
 * 
 * Features:
 * - Strictly enforces IMDSv2 session tokens (PUT /latest/api/token)
 * - Zero fallback to unauthenticated IMDSv1
 * - Discovers attached IAM role (LegalConnectProductionEC2Role)
 * - Fetches temporary security credentials (AccessKeyId, SecretAccessKey, Token)
 * - Automatic background refresh prior to expiration (5-minute buffer)
 * - Concurrency protection / in-flight promise deduplication
 * - Strict Zero-Logging of credentials or raw metadata responses
 */

const http = require('http');
const logger = require('../logger');

const DEFAULT_IMDS_ENDPOINT = 'http://169.254.169.254';
const DEFAULT_TOKEN_TTL_SECONDS = 21600; // 6 hours
const REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 minutes before expiration
const REQUEST_TIMEOUT_MS = 2500; // 2.5s timeout

class ImdsCredentialProvider {
  constructor(options = {}) {
    this.customEndpoint = options.endpoint || null;
    this.tokenTtl = options.tokenTtl || DEFAULT_TOKEN_TTL_SECONDS;
    this.timeoutMs = options.timeoutMs || REQUEST_TIMEOUT_MS;
    this.cachedCredentials = null;
    this.refreshPromise = null;
  }

  get endpoint() {
    return this.customEndpoint || process.env.AWS_EC2_METADATA_SERVICE_ENDPOINT || DEFAULT_IMDS_ENDPOINT;
  }

  /**
   * Internal HTTP request helper for IMDS calls
   */
  async _imdsRequest(method, requestPath, headers = {}) {
    const url = new URL(requestPath, this.endpoint);
    return new Promise((resolve, reject) => {
      const req = http.request(url, {
        method,
        headers,
        timeout: this.timeoutMs
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          resolve({ status: res.statusCode, body, headers: res.headers });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`IMDSv2 request timed out after ${this.timeoutMs}ms (${method} ${requestPath})`));
      });

      req.on('error', (err) => {
        reject(new Error(`IMDSv2 request failed (${method} ${requestPath}): ${err.message}`));
      });

      req.end();
    });
  }

  /**
   * Acquire IMDSv2 Session Token via PUT
   * Rejects unauthenticated IMDSv1 fallback strictly.
   */
  async _fetchSessionToken() {
    const res = await this._imdsRequest('PUT', '/latest/api/token', {
      'x-aws-ec2-metadata-token-ttl-seconds': String(this.tokenTtl)
    });

    if (res.status !== 200 || !res.body || !res.body.trim()) {
      throw new Error(`IMDSv2 token acquisition failed (HTTP ${res.status}). Unauthenticated IMDSv1 fallback is prohibited.`);
    }

    return res.body.trim();
  }

  /**
   * Discover attached IAM Role Name
   */
  async _fetchRoleName(sessionToken) {
    const res = await this._imdsRequest('GET', '/latest/meta-data/iam/security-credentials/', {
      'x-aws-ec2-metadata-token': sessionToken
    });

    if (res.status !== 200) {
      throw new Error(`Failed to query IAM security-credentials from IMDSv2 (HTTP ${res.status})`);
    }

    const roles = res.body.split('\n').map(r => r.trim()).filter(Boolean);
    if (roles.length === 0) {
      throw new Error('No IAM role attached to EC2 instance (empty security-credentials list from IMDSv2)');
    }

    return roles[0];
  }

  /**
   * Fetch temporary STS credentials for IAM role
   */
  async _fetchCredentialsForRole(roleName, sessionToken) {
    const res = await this._imdsRequest('GET', `/latest/meta-data/iam/security-credentials/${encodeURIComponent(roleName)}`, {
      'x-aws-ec2-metadata-token': sessionToken
    });

    if (res.status !== 200) {
      throw new Error(`Failed to retrieve credentials for role '${roleName}' from IMDSv2 (HTTP ${res.status})`);
    }

    let parsed;
    try {
      parsed = JSON.parse(res.body);
    } catch (e) {
      throw new Error(`Failed to parse IAM credentials JSON from IMDSv2: ${e.message}`);
    }

    if (parsed.Code !== 'Success') {
      throw new Error(`IMDSv2 credentials status was '${parsed.Code}' (expected 'Success')`);
    }

    if (!parsed.AccessKeyId || !parsed.SecretAccessKey || !parsed.Token || !parsed.Expiration) {
      throw new Error('IMDSv2 response missing mandatory temporary security credential fields');
    }

    const expirationMs = new Date(parsed.Expiration).getTime();
    if (isNaN(expirationMs)) {
      throw new Error(`Invalid Expiration timestamp received from IMDSv2: ${parsed.Expiration}`);
    }

    // Zero credential logging: log safe audit message without secret data
    logger.info(`[IMDSv2] Successfully retrieved temporary credentials for IAM role: ${roleName} (expires: ${parsed.Expiration})`);

    return {
      accessKeyId: parsed.AccessKeyId,
      secretAccessKey: parsed.SecretAccessKey,
      sessionToken: parsed.Token,
      expiration: expirationMs,
      roleName
    };
  }

  /**
   * Get valid credentials, refreshing automatically if expired or expiring soon
   */
  async getCredentials() {
    const now = Date.now();

    // Check if cached credentials are still valid with refresh buffer
    if (this.cachedCredentials && (now < this.cachedCredentials.expiration - REFRESH_BUFFER_MS)) {
      return this.cachedCredentials;
    }

    // Deduplicate concurrent refreshes
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const sessionToken = await this._fetchSessionToken();
        const roleName = await this._fetchRoleName(sessionToken);
        const credentials = await this._fetchCredentialsForRole(roleName, sessionToken);
        this.cachedCredentials = credentials;
        return credentials;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /**
   * Clear cached credentials (for testing or forced renewal)
   */
  clearCache() {
    this.cachedCredentials = null;
    this.refreshPromise = null;
  }
}

const defaultProvider = new ImdsCredentialProvider();

module.exports = {
  ImdsCredentialProvider,
  defaultProvider,
  REFRESH_BUFFER_MS
};
