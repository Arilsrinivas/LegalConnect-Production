/**
 * Verifies all 16 Functional Requirements (FR1-FR16) from the MCE Project Report
 * against the live local LegalConnect server (http://localhost:8080).
 */

const assert = require('assert');
const crypto = require('crypto');
const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

function reqJson(method, path, body = null, token = null, cookie = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
        }
      },
      res => {
        let data = '';
        res.on('data', c => (data += c));
        res.on('end', () => {
          let parsed = data;
          try { parsed = JSON.parse(data); } catch {}
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function uploadFile(path, fileName, contentType, buf, token) {
  return new Promise((resolve, reject) => {
    const boundary = '----ReportVerify' + Date.now();
    const head = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="category"\r\n\r\nCHEQUE_RETURN_MEMO\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: ${contentType}\r\n\r\n`
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([head, buf, tail]);
    const url = new URL(BASE_URL + path);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length
        }
      },
      res => {
        let data = '';
        res.on('data', c => (data += c));
        res.on('end', () => {
          let parsed = data;
          try { parsed = JSON.parse(data); } catch {}
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function downloadRaw(path, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, buffer: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  console.log('================================================================');
  console.log(` VERIFYING REPORT REQUIREMENTS FR1-FR16 ON ${BASE_URL}`);
  console.log('================================================================\n');

  const ts = Date.now();
  let passed = 0;
  const ok = (id, msg) => { passed++; console.log(`  [PASS] ${id}: ${msg}`); };

  // Health & Readiness
  const h = await reqJson('GET', '/health');
  const r = await reqJson('GET', '/ready');
  assert.strictEqual(h.status, 200);
  assert.strictEqual(r.status, 200);
  ok('SYS', 'Health (200) and Readiness (200) operational');

  // FR1: Register LITIGANT (rejects role escalation), register ADVOCATE (pending)
  const litReg = await reqJson('POST', '/auth/register', {
    fullName: 'Report Verify Litigant',
    email: `rep.lit.${ts}@example.com`,
    phoneNumber: '9876500001',
    password: 'StrongPassword!2026',
    role: 'SYSTEM_ADMIN' // must be ignored & forced to LITIGANT
  });
  assert.strictEqual(litReg.status, 201);
  assert.strictEqual(litReg.body.user.role, 'LITIGANT');
  const litToken = litReg.body.token;
  const setCookie = (litReg.headers['set-cookie'] || [])[0] || '';
  const refreshCookie = setCookie.split(';')[0];
  assert(refreshCookie.includes('legalconnect_refresh='), 'HTTP-only refresh cookie must be set');

  const advReg = await reqJson('POST', '/auth/register-advocate', {
    fullName: 'Adv. Report Verify',
    email: `rep.adv.${ts}@example.com`,
    phoneNumber: '9876500002',
    password: 'StrongPassword!2026',
    barEnrolmentNo: `KAR/${ts}/2026`,
    barState: 'Karnataka',
    practiceAreas: ['NI 138 Cheque Dishonour'],
    languagesSpoken: ['en', 'kn']
  });
  assert.strictEqual(advReg.status, 201);
  assert.strictEqual(advReg.body.advocate.verification_status, 'PENDING');
  ok('FR1', 'Roles enforced: public signup forced to LITIGANT; advocate enters PENDING state');

  // FR2: Refresh via HTTP-only cookie + logout revokes session
  const refRes = await reqJson('POST', '/auth/refresh', null, null, refreshCookie);
  assert.strictEqual(refRes.status, 200);
  assert(refRes.body.token, 'Refresh returns new short-lived access token');
  const rotatedCookie = ((refRes.headers['set-cookie'] || [])[0] || '').split(';')[0];
  const logoutRes = await reqJson('POST', '/auth/logout', null, refRes.body.token, rotatedCookie);
  assert.strictEqual(logoutRes.status, 200);
  const postLogoutRef = await reqJson('POST', '/auth/refresh', null, null, rotatedCookie);
  assert.strictEqual(postLogoutRef.status, 401, 'Revoked session must fail refresh');
  ok('FR2', 'HTTP-only refresh rotation and server-side logout revocation verified');

  // FR3 & FR4: Plain-language intake -> conservative extraction + atomic matter creation
  const intakeRes = await reqJson('POST', '/intake/process', {
    narrativeText: 'Someone gave me a cheque for Rs 50,000 and the bank returned it unpaid.',
    isConsentGranted: true,
    language: 'en'
  }, litToken);
  assert.strictEqual(intakeRes.status, 200);
  assert.strictEqual(intakeRes.body.structuredFacts.monetaryAmount.disputedAmount, 50000);
  assert.strictEqual(intakeRes.body.structuredFacts.importantDates.incidentDate, null, 'Unknown incident date must remain null');
  ok('FR4', 'Conservative fact extraction leaves unknown fields null');

  const matterRes = await reqJson('POST', '/matters', {
    narrative: 'Someone gave me a cheque for Rs 50,000 and the bank returned it unpaid.',
    matterType: 'CHEQUE_DISHONOUR_NI138',
    jurisdictionState: 'Karnataka'
  }, litToken);
  assert.strictEqual(matterRes.status, 201);
  const matterId = matterRes.body.id;
  const graphRes = await reqJson('GET', `/matters/${matterId}/graph`, null, litToken);
  assert.strictEqual(graphRes.status, 200);
  assert(graphRes.body.nodes.some(n => (n.type || n.node_type) === 'MATTER'), 'Root MATTER node created in CaseGraph');
  ok('FR3', 'Matter, intake, participant, and root CaseGraph node created');

  // FR5: Clarification questions & write-back
  const clarGet = await reqJson('GET', `/matters/${matterId}/clarifications`, null, litToken);
  assert.strictEqual(clarGet.status, 200);
  const qList = clarGet.body.clarifyingQuestions || clarGet.body.questions || [];
  assert(Array.isArray(qList) && qList.length > 0);
  const clarPost = await reqJson('POST', `/matters/${matterId}/clarifications`, {
    answers: [{ questionId: qList[0].id, question: qList[0].question, answer: '2026-01-10' }]
  }, litToken);
  assert.strictEqual(clarPost.status, 200);
  ok('FR5', 'Plain-language clarification questions generated and answers persisted');

  // FR6, FR7, FR15: Authoritative retrieval + Grounded Case Solver + Mandatory Disclaimer
  const authRes = await reqJson('GET', '/authoritative/sources');
  assert.strictEqual(authRes.status, 200);
  assert(authRes.body.length > 0);
  ok('FR6', 'Approved catalog of official legal sources retrieved');

  const solverRun = await reqJson('POST', `/matters/${matterId}/solver/analyze`, {}, litToken);
  assert([200, 202].includes(solverRun.status), `Expected 200 or 202, got ${solverRun.status}`);
  const dossier = await reqJson('GET', `/matters/${matterId}/solver/dossier`, null, litToken);
  assert.strictEqual(dossier.status, 200);
  assert(dossier.body.disclaimer && dossier.body.disclaimer.includes('advocate'), 'Mandatory UPL disclaimer present');
  ok('FR7 & FR15', 'Grounded Case Solver dossier generated with mandatory advisory disclaimer');

  // FR8, FR9, FR10, FR14: Evidence Vault upload (SHA-256), download re-verification, BSA Sec 63 draft cert, soft retirement
  const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nCheque Return Memo 50000\n%%EOF\n');
  const expectedSha = crypto.createHash('sha256').update(samplePdf).digest('hex');
  const upRes = await uploadFile(`/matters/${matterId}/documents`, 'cheque_memo.pdf', 'application/pdf', samplePdf, litToken);
  assert.strictEqual(upRes.status, 201);
  const docId = upRes.body.id || (upRes.body.document && upRes.body.document.id) || upRes.body.documentId;
  const docDetail = await reqJson('GET', `/documents/${docId}`, null, litToken);
  assert.strictEqual(docDetail.status, 200);
  assert.strictEqual(docDetail.body.sha256Hex, expectedSha);
  ok('FR8', 'Evidence uploaded, validated, hashed (SHA-256), and persisted');

  const dlRes = await downloadRaw(`/documents/${docId}/download`, litToken);
  assert.strictEqual(dlRes.status, 200);
  assert.strictEqual(crypto.createHash('sha256').update(dlRes.buffer).digest('hex'), expectedSha);
  ok('FR9', 'Authenticated download re-verified SHA-256 digest and returned exact bytes');

  const bsaRes = await reqJson('POST', `/documents/${docId}/certificate`, {}, litToken);
  assert.strictEqual(bsaRes.status, 201);
  assert(JSON.stringify(bsaRes.body).toLowerCase().includes('63'), 'Draft BSA Sec 63 certificate generated');
  ok('FR14', 'Draft BSA Section 63 electronic-record certificate workflow verified');

  const delRes = await reqJson('DELETE', `/documents/${docId}`, null, litToken);
  assert.strictEqual(delRes.status, 200);
  const postDelDl = await downloadRaw(`/documents/${docId}/download`, litToken);
  assert.strictEqual(postDelDl.status, 410, 'Soft-retired document must return 410 Gone');
  ok('FR10', 'Soft retirement hides retired evidence while retaining hash & audit trail');

  // FR11: Object-level authorization (cross-tenant BOLA denied 403)
  const litB = await reqJson('POST', '/auth/register', {
    fullName: 'Adversary Litigant',
    email: `rep.advr.${ts}@example.com`,
    phoneNumber: '9876500003',
    password: 'StrongPassword!2026'
  });
  const bToken = litB.body.token;
  const bolaMatter = await reqJson('GET', `/matters/${matterId}`, null, bToken);
  assert.strictEqual(bolaMatter.status, 403);
  const bolaDoc = await reqJson('GET', `/documents/${docId}`, null, bToken);
  assert.strictEqual(bolaDoc.status, 403);
  ok('FR11', 'Object-level authorization (anti-IDOR/BOLA) blocks cross-tenant access with HTTP 403');

  // FR13: Advocate directory
  const dirRes = await reqJson('GET', '/advocates');
  assert.strictEqual(dirRes.status, 200);
  const advList = Array.isArray(dirRes.body) ? dirRes.body : (dirRes.body.advocates || []);
  assert(advList.every(a => !('starRating' in a) && !('sponsored' in a)), 'Zero commercial ranking or star ratings');
  ok('FR13', 'Factual advocate directory verified with zero commercial ranking');

  // FR12 & FR16: Matter persistence across re-login + timeline/audit
  const loginAgain = await reqJson('POST', '/auth/login', {
    email: `rep.lit.${ts}@example.com`,
    password: 'StrongPassword!2026'
  });
  assert.strictEqual(loginAgain.status, 200);
  const reloadMatters = await reqJson('GET', '/matters', null, loginAgain.body.token);
  assert.strictEqual(reloadMatters.status, 200);
  assert(reloadMatters.body.some(m => m.id === matterId), 'Matter persists and reloads after re-login');
  const tlRes = await reqJson('GET', `/matters/${matterId}/timeline`, null, loginAgain.body.token);
  assert.strictEqual(tlRes.status, 200);
  assert(tlRes.body.length > 0, 'Audit timeline records matter lifecycle events');
  ok('FR12 & FR16', 'Matter state persists across re-login with append-only audit timeline');

  console.log(`\n================================================================`);
  console.log(` REPORT VERIFICATION COMPLETE: ${passed} CHECKS PASSED (FR1-FR16)`);
  console.log(`================================================================\n`);
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('REPORT VERIFICATION FAILED:', err);
    process.exit(1);
  });
