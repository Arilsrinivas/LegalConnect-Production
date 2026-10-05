/**
 * LegalConnect S3 / MinIO REST Client with AWS Signature Version 4 (SigV4)
 * Pure Node.js implementation using native crypto & fetch (Zero external SDK dependencies)
 * Standard: Amazon S3 REST API • MinIO S3 API • RFC 7515 / FIPS 180-4
 */

const crypto = require('crypto');

function hmac(key, data, encoding) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest(encoding);
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Compute AWS Signature Version 4 Authorization Header and signing metadata
 */
function createSigV4Headers({
  method,
  url,
  payload,
  accessKey,
  secretKey,
  sessionToken = null,
  region = 'ap-south-1',
  service = 's3',
  extraHeaders = {}
}) {
  const parsedUrl = new URL(url);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const dateStamp = amzDate.slice(0, 8); // YYYYMMDD

  const payloadHash = payload ? sha256Hex(payload) : sha256Hex('');

  const headers = {
    host: parsedUrl.host,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    ...extraHeaders
  };

  if (sessionToken) {
    headers['x-amz-security-token'] = sessionToken;
  }

  // 1. Canonical Headers
  const headerKeys = Object.keys(headers).map(k => k.toLowerCase()).sort();
  const canonicalHeaders = headerKeys.map(k => `${k}:${headers[k].trim()}\n`).join('');
  const signedHeaders = headerKeys.join(';');

  // 2. Canonical Request
  const canonicalUri = parsedUrl.pathname || '/';
  const canonicalQuery = Array.from(parsedUrl.searchParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  // 3. String to Sign
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join('\n');

  // 4. Signing Key & Signature
  const kDate = hmac('AWS4' + secretKey, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, stringToSign, 'hex');

  // 5. Authorization Header
  const authHeader = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    ...headers,
    Authorization: authHeader
  };
}

/**
 * Upload object to S3 / MinIO via REST PUT
 * Enforces AES-256 server-side encryption at rest (x-amz-server-side-encryption: AES256)
 */
async function uploadToS3({
  endpoint,
  bucket,
  objectKey,
  buffer,
  contentType = 'application/octet-stream',
  accessKey,
  secretKey,
  sessionToken = null,
  region = 'ap-south-1',
  extraHeaders = {}
}) {
  const cleanEndpoint = (endpoint && endpoint.trim()) ? endpoint.replace(/\/+$/, '') : `https://s3.${region}.amazonaws.com`;
  const url = `${cleanEndpoint}/${bucket}/${objectKey.replace(/^\/+/, '')}`;

  const headers = createSigV4Headers({
    method: 'PUT',
    url,
    payload: buffer,
    accessKey,
    secretKey,
    sessionToken,
    region,
    service: 's3',
    extraHeaders: {
      'content-type': contentType,
      'content-length': String(buffer.length),
      'x-amz-server-side-encryption': 'AES256',
      ...extraHeaders
    }
  });

  const response = await fetch(url, {
    method: 'PUT',
    headers,
    body: buffer
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`S3 PutObject failed (${response.status} ${response.statusText}): ${errorText}`);
  }

  return {
    status: response.status,
    url,
    sha256Digest: sha256Hex(buffer),
    byteLength: buffer.length
  };
}

/**
 * Fetch object from S3 / MinIO via REST GET
 */
async function getFromS3({
  endpoint,
  bucket,
  objectKey,
  accessKey,
  secretKey,
  sessionToken = null,
  region = 'ap-south-1',
  extraHeaders = {}
}) {
  const cleanEndpoint = (endpoint && endpoint.trim()) ? endpoint.replace(/\/+$/, '') : `https://s3.${region}.amazonaws.com`;
  const url = `${cleanEndpoint}/${bucket}/${objectKey.replace(/^\/+/, '')}`;

  const headers = createSigV4Headers({
    method: 'GET',
    url,
    payload: null,
    accessKey,
    secretKey,
    sessionToken,
    region,
    service: 's3',
    extraHeaders
  });

  const response = await fetch(url, {
    method: 'GET',
    headers
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`S3 GetObject failed (${response.status} ${response.statusText}): ${errorText}`);
  }

  const arrayBuf = await response.arrayBuffer();
  return Buffer.from(arrayBuf);
}

/**
 * Delete object from S3 / MinIO via REST DELETE
 */
async function deleteFromS3({
  endpoint,
  bucket,
  objectKey,
  accessKey,
  secretKey,
  sessionToken = null,
  region = 'ap-south-1',
  extraHeaders = {}
}) {
  const cleanEndpoint = (endpoint && endpoint.trim()) ? endpoint.replace(/\/+$/, '') : `https://s3.${region}.amazonaws.com`;
  const url = `${cleanEndpoint}/${bucket}/${objectKey.replace(/^\/+/, '')}`;

  const headers = createSigV4Headers({
    method: 'DELETE',
    url,
    payload: null,
    accessKey,
    secretKey,
    sessionToken,
    region,
    service: 's3',
    extraHeaders
  });

  const response = await fetch(url, {
    method: 'DELETE',
    headers
  });

  if (!response.ok && response.status !== 404) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`S3 DeleteObject failed (${response.status} ${response.statusText}): ${errorText}`);
  }

  return {
    status: response.status,
    objectKey
  };
}

module.exports = {
  createSigV4Headers,
  uploadToS3,
  getFromS3,
  deleteFromS3,
  sha256Hex
};
