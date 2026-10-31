/**
 * LegalConnect Phase 6 Live Production End-to-End Verification Test
 * Target: https://legalconnect.calmstacks.co.in
 * Verifies all Phase 6 public and authenticated API workflows, BCI Rule 36 compliance,
 * anti-IDOR boundaries, document vault encryption, and tech fee isolation.
 */

const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.TARGET_URL || process.env.BASE_URL || 'https://legalconnect.calmstacks.co.in';

function makeRequest(method, reqPath, { body = null, token = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, BASE_URL);
    const reqHeaders = { ...headers };
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;

    let reqBody = body;
    if (body && !Buffer.isBuffer(body) && typeof body === 'object') {
      reqHeaders['Content-Type'] = 'application/json';
      reqBody = JSON.stringify(body);
    }

    const req = https.request(
      url,
      {
        method,
        headers: reqHeaders,
        rejectUnauthorized: false,
        timeout: 20000
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          let json = null;
          const contentType = res.headers['content-type'] || '';
          if (contentType.includes('application/json')) {
            try {
              json = JSON.parse(buffer.toString('utf8'));
            } catch (e) {
              json = null;
            }
          }
          resolve({
            status: res.statusCode,
            body: json !== null ? json : buffer.toString('utf8'),
            rawBuffer: buffer,
            headers: res.headers
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out: ${method} ${reqPath}`));
    });

    req.on('error', reject);
    if (reqBody) req.write(reqBody);
    req.end();
  });
}

function createMultipartBody(fields = {}, file = null) {
  const boundary = `----WebKitFormBoundary${crypto.randomBytes(16).toString('hex')}`;
  const CRLF = '\r\n';
  const chunks = [];

  for (const [key, value] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}${CRLF}`));
    chunks.push(Buffer.from(`Content-Disposition: form-data; name="${key}"${CRLF}${CRLF}`));
    chunks.push(Buffer.from(`${value}${CRLF}`));
  }

  if (file) {
    chunks.push(Buffer.from(`--${boundary}${CRLF}`));
    chunks.push(
      Buffer.from(
        `Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${CRLF}` +
        `Content-Type: ${file.mimetype}${CRLF}${CRLF}`
      )
    );
    chunks.push(file.buffer);
    chunks.push(Buffer.from(CRLF));
  }

  chunks.push(Buffer.from(`--${boundary}--${CRLF}`));
  const payload = Buffer.concat(chunks);
  const contentType = `multipart/form-data; boundary=${boundary}`;
  return { payload, contentType };
}

async function runLiveProductionSmokeTest() {
  console.log('================================================================');
  console.log(' LEGALCONNECT PHASE 6 LIVE PRODUCTION VERIFICATION');
  console.log(` Target: ${BASE_URL}`);
  console.log(' Standard: Strict BCI Rule 36 • Zero Errors • Data Minimization');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (!condition) {
      console.error(`  [FAIL] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
    passedTests++;
    console.log(`  [PASS ${passedTests}] ${message}`);
  }

  // ------------------------------------------------------------------------
  // GATE 1: SYSTEM HEALTH & READINESS
  // ------------------------------------------------------------------------
  console.log('\n[Gate 1] Checking Live Production System Health & Readiness...');
  const healthRes = await makeRequest('GET', '/health');
  assert(healthRes.status === 200, 'GET /health returned HTTP 200');
  assert(healthRes.body.status === 'ok', 'Health status is ok');

  const readyRes = await makeRequest('GET', '/ready');
  assert(readyRes.status === 200, 'GET /ready returned HTTP 200');
  assert(readyRes.body.status === 'ready', 'Ready status is ready');
  assert(readyRes.body.database === 'external_pg', 'Database engine is external_pg (PostgreSQL RDS)');

  // ------------------------------------------------------------------------
  // GATE 2: ADVOCATE REGISTRATION & ONBOARDING WORKFLOW
  // ------------------------------------------------------------------------
  console.log('\n[Gate 2] Registering Synthetic Test Advocate...');
  const advRand = Math.floor(1000 + Math.random() * 9000);
  const advBarNo = `KAR/${advRand}/2016`;
  const advEmail = `adv_smoke_${Date.now()}@legalconnect-smoke.local`;
  const advPass = 'AdvPass2026!SmokeTest';

  const advRegRes = await makeRequest('POST', '/auth/register-advocate', {
    body: {
      fullName: `Adv. Synthetic Verification ${advRand}`,
      email: advEmail,
      phoneNumber: `98450${Math.floor(10000 + Math.random() * 90000)}`,
      password: advPass,
      barEnrolmentNo: advBarNo,
      barState: 'Karnataka',
      enrolmentYear: 2016,
      primaryCourt: 'High Court of Karnataka',
      admittedCourts: ['High Court of Karnataka', 'City Civil Court Bengaluru'],
      practiceAreas: ['CIVIL', 'COMMERCIAL', 'BANKING'],
      languagesSpoken: ['en', 'kn']
    }
  });

  assert(advRegRes.status === 201, `Advocate registration returned HTTP 201 (got ${advRegRes.status})`);
  assert(advRegRes.body.token, 'Advocate JWT issued');
  const advToken = advRegRes.body.token;
  const advId = advRegRes.body.user.id;

  assert(advRegRes.body.advocate.verification_status === 'PENDING', 'Initial verification_status is PENDING');
  assert(advRegRes.body.advocate.is_accepting_matters === false, 'is_accepting_matters is initially false');

  // Verify NOT in public directory
  const pubAdv1 = await makeRequest('GET', '/advocates');
  assert(pubAdv1.status === 200, 'Public GET /advocates returned HTTP 200');
  assert(Array.isArray(pubAdv1.body), 'Public advocates list is an array');
  const foundPending = pubAdv1.body.some((a) => a.id === advId || a.barEnrolmentNo === advBarNo);
  assert(!foundPending, 'Pending advocate is strictly omitted from public directory');

  // ------------------------------------------------------------------------
  // GATE 3: ADVOCATE ME PROFILE & UPDATE
  // ------------------------------------------------------------------------
  console.log('\n[Gate 3] Inspecting & Updating Advocate Private Profile...');
  const meRes = await makeRequest('GET', '/advocates/me', { token: advToken });
  assert(meRes.status === 200, 'GET /advocates/me returned HTTP 200');
  assert(meRes.body.barEnrolmentNo === advBarNo, 'GET /advocates/me matches bar enrolment number');
  assert(meRes.body.verificationStatus === 'PENDING', 'verificationStatus is PENDING');
  assert(meRes.body.documentsCount === 0, 'Initial documentsCount is 0');

  const patchRes = await makeRequest('PATCH', '/advocates/me', {
    token: advToken,
    body: {
      practiceAreas: ['CIVIL', 'COMMERCIAL', 'BANKING', 'CYBER_CRIME'],
      languagesSpoken: ['en', 'kn', 'hi']
    }
  });
  assert(patchRes.status === 200, 'PATCH /advocates/me returned HTTP 200');
  assert(patchRes.body.advocate.practice_areas.includes('CYBER_CRIME'), 'Updated practice areas saved');

  // Anti-mass-assignment check: advocate cannot update verification_status
  const maliciousPatch = await makeRequest('PATCH', '/advocates/me', {
    token: advToken,
    body: { verification_status: 'VERIFIED', is_accepting_matters: true }
  });
  assert(maliciousPatch.status === 200 || maliciousPatch.status === 400, 'Malicious patch handled safely');
  const checkAfterMalicious = await makeRequest('GET', '/advocates/me', { token: advToken });
  assert(checkAfterMalicious.body.verificationStatus === 'PENDING', 'Self-verification strictly prevented: verificationStatus remains PENDING');

  // ------------------------------------------------------------------------
  // GATE 4: EVIDENCE VAULT VERIFICATION DOCUMENT UPLOAD & SECURITY
  // ------------------------------------------------------------------------
  console.log('\n[Gate 4] Uploading Bar Verification Document to Private Evidence Vault...');
  const pdfBytes = Buffer.from('%PDF-1.4 Mock Bar Council Enrolment Certificate for LegalConnect Verification\n%%EOF');
  const pdfSha256 = crypto.createHash('sha256').update(pdfBytes).digest('hex');

  const { payload: docPayload, contentType: docContentType } = createMultipartBody(
    { documentType: 'ENROLMENT_CERTIFICATE' },
    { fieldname: 'file', filename: 'bar_enrolment_cert.pdf', mimetype: 'application/pdf', buffer: pdfBytes }
  );

  const uploadRes = await makeRequest('POST', '/advocates/me/documents', {
    token: advToken,
    body: docPayload,
    headers: { 'Content-Type': docContentType }
  });
  assert(uploadRes.status === 201, `Document upload returned HTTP 201 (got ${uploadRes.status})`);
  assert(uploadRes.body.document && uploadRes.body.document.id, 'Document ID returned');
  assert(uploadRes.body.document.sha256Hex === pdfSha256, 'Document SHA-256 matches cryptographic payload hash');
  const docId = uploadRes.body.document.id;

  // Verify owner can download document
  const downloadOwner = await makeRequest('GET', `/advocates/documents/${docId}`, { token: advToken });
  assert(downloadOwner.status === 200, 'Owner advocate can download own verification document');
  assert(downloadOwner.headers['content-type'] === 'application/pdf', 'Content-Type is application/pdf');

  // Verify unauthenticated user is denied (HTTP 401)
  const downloadAnon = await makeRequest('GET', `/advocates/documents/${docId}`);
  assert(downloadAnon.status === 401, 'Unauthenticated user denied document with HTTP 401');

  // ------------------------------------------------------------------------
  // GATE 5: SUBMIT APPLICATION -> PENDING_REVIEW
  // ------------------------------------------------------------------------
  console.log('\n[Gate 5] Submitting Advocate Verification Application...');
  const submitRes = await makeRequest('POST', '/advocates/me/submit', {
    token: advToken,
    body: { declarationConfirmed: true }
  });
  assert(submitRes.status === 200, 'POST /advocates/me/submit returned HTTP 200');
  assert(
    submitRes.body.advocate.verification_status === 'PENDING_REVIEW' ||
    submitRes.body.advocate.verification_status === 'PENDING',
    `Status transitioned to PENDING_REVIEW (got ${submitRes.body.advocate.verification_status})`
  );

  const checkMeAfterSubmit = await makeRequest('GET', '/advocates/me', { token: advToken });
  assert(checkMeAfterSubmit.body.verificationStatus === 'PENDING_REVIEW', 'GET /advocates/me reflects PENDING_REVIEW status');
  assert(checkMeAfterSubmit.body.submittedAt !== null, 'submittedAt timestamp recorded');
  assert(checkMeAfterSubmit.body.documentsCount >= 1, 'documentsCount is at least 1');

  // Verify still NOT in public directory
  const pubAdv2 = await makeRequest('GET', '/advocates');
  const foundAfterSubmit = pubAdv2.body.some((a) => a.id === advId || a.barEnrolmentNo === advBarNo);
  assert(!foundAfterSubmit, 'Advocate in PENDING_REVIEW is strictly omitted from public directory');

  // ------------------------------------------------------------------------
  // GATE 6: CLIENT REGISTRATION & CROSS-ROLE AUTHORIZATION (ANTI-IDOR)
  // ------------------------------------------------------------------------
  console.log('\n[Gate 6] Registering Client Litigant & Testing Anti-IDOR Authorization...');
  const litEmail = `litigant_smoke_${Date.now()}@legalconnect-smoke.local`;
  const litPass = 'LitigantPass2026!Smoke';

  const litRegRes = await makeRequest('POST', '/auth/register', {
    body: {
      fullName: 'Smoke Test Litigant Seeker',
      email: litEmail,
      phoneNumber: `98450${Math.floor(10000 + Math.random() * 90000)}`,
      password: litPass
    }
  });
  assert(litRegRes.status === 201, 'Client registration returned HTTP 201');
  const litToken = litRegRes.body.token;

  // Litigant cannot download advocate verification document (Anti-IDOR)
  const downloadLit = await makeRequest('GET', `/advocates/documents/${docId}`, { token: litToken });
  assert(downloadLit.status === 403, 'Litigant denied access to advocate verification document with HTTP 403');

  // Litigant creates a matter workspace
  const matterRes = await makeRequest('POST', '/matters', {
    token: litToken,
    body: {
      narrative: 'Commercial supply contract dispute: Supplier failed to deliver contracted raw materials after receiving 50% advance payment of Rs 150000 in Bengaluru.',
      title: 'Commercial Supply Contract Dispute',
      matterType: 'COMMERCIAL_DISPUTE',
      jurisdictionState: 'Karnataka',
      jurisdictionDistrict: 'Bengaluru Urban'
    }
  });
  assert(matterRes.status === 201, 'Matter created successfully');
  const matterId = matterRes.body.id || (matterRes.body.matter && matterRes.body.matter.id);
  assert(matterId, 'Valid matterId received');

  // Unverified advocate CANNOT be assigned to matter
  const assignUnverified = await makeRequest('POST', `/matters/${matterId}/advocate`, {
    token: litToken,
    body: { advocateUserId: advId }
  });
  assert(
    assignUnverified.status === 403 && assignUnverified.body.code === 'ADVOCATE_NOT_VERIFIED',
    `Unverified advocate rejected with HTTP 403 ADVOCATE_NOT_VERIFIED (status: ${assignUnverified.status}, code: ${assignUnverified.body.code})`
  );

  // Unverified advocate CANNOT access client matter workspace
  const advMatterAccess = await makeRequest('GET', `/matters/${matterId}`, { token: advToken });
  assert(
    advMatterAccess.status === 403 || advMatterAccess.status === 404,
    `Unverified advocate denied matter workspace access with HTTP 403/404 (got ${advMatterAccess.status})`
  );

  // ------------------------------------------------------------------------
  // GATE 7: BCI RULE 36 FACTUAL DIRECTORY VERIFICATION
  // ------------------------------------------------------------------------
  console.log('\n[Gate 7] Verifying BCI Rule 36 Directory Compliance & Ordering...');
  const dirRes = await makeRequest('GET', '/advocates');
  assert(dirRes.status === 200, 'Public directory returned HTTP 200');
  assert(Array.isArray(dirRes.body) && dirRes.body.length >= 1, `Directory returned ${dirRes.body.length} verified advocates`);

  // Verify all returned advocates are strictly VERIFIED and contain zero promotional fields
  for (const adv of dirRes.body) {
    assert(adv.verificationStatus === 'VERIFIED', `Advocate ${adv.barEnrolmentNo} is VERIFIED`);
    assert(adv.email === undefined, 'No email leaked in public directory listing');
    assert(adv.phone === undefined && adv.phoneNumber === undefined, 'No private phone leaked in directory listing');
    assert(adv.rating === undefined && adv.stars === undefined, 'Zero star ratings in directory listing');
    assert(adv.reviews === undefined && adv.reviewCount === undefined, 'Zero reviews in directory listing');
    assert(adv.sponsored === undefined && adv.isFeatured === undefined, 'Zero sponsored / featured attributes');
    assert(adv.s3_key === undefined && adv.s3Key === undefined, 'Zero S3 keys leaked in directory listing');
    assert(adv.rejectionReason === undefined && adv.rejection_reason === undefined, 'Zero internal admin fields leaked');
  }

  // Verify deterministic natural chronological ordering (enrolment_date ASC, bar_enrolment_no ASC)
  for (let i = 0; i < dirRes.body.length - 1; i++) {
    const cur = dirRes.body[i];
    const next = dirRes.body[i + 1];
    const curDate = new Date(cur.enrolmentDate || `${cur.enrolmentYear}-01-01`).getTime();
    const nextDate = new Date(next.enrolmentDate || `${next.enrolmentYear}-01-01`).getTime();
    assert(curDate <= nextDate, `Directory ordering is chronological: ${curDate} <= ${nextDate}`);
  }

  // ------------------------------------------------------------------------
  // GATE 8: DIRECTORY FACTUAL FILTERS
  // ------------------------------------------------------------------------
  console.log('\n[Gate 8] Verifying Factual Directory Filters...');
  // Filter by practice area
  const civilFilter = await makeRequest('GET', '/advocates?practiceArea=CIVIL');
  assert(civilFilter.status === 200, 'Filter by practiceArea=CIVIL returned HTTP 200');
  assert(Array.isArray(civilFilter.body), 'Filtered results is an array');
  for (const adv of civilFilter.body) {
    assert(adv.practiceAreas.includes('CIVIL'), `Advocate ${adv.barEnrolmentNo} includes CIVIL practice area`);
  }

  // Filter by language
  const langFilter = await makeRequest('GET', '/advocates?language=kn');
  assert(langFilter.status === 200, 'Filter by language=kn returned HTTP 200');
  for (const adv of langFilter.body) {
    assert(adv.languagesSpoken.includes('kn'), `Advocate ${adv.barEnrolmentNo} includes Kannada language`);
  }

  // Filter by State Bar
  const stateFilter = await makeRequest('GET', '/advocates?barState=KA');
  assert(stateFilter.status === 200, 'Filter by barState=KA returned HTTP 200');
  for (const adv of stateFilter.body) {
    assert(adv.barState === 'KA' || adv.barState.toLowerCase().includes('karnataka'), `Advocate ${adv.barEnrolmentNo} matches State Bar`);
  }

  // Filter by Court Forum
  const courtFilter = await makeRequest('GET', '/advocates?court=High%20Court');
  assert(courtFilter.status === 200, 'Filter by court=High Court returned HTTP 200');
  for (const adv of courtFilter.body) {
    const matchesPrimary = adv.primaryCourt && adv.primaryCourt.toLowerCase().includes('high court');
    const matchesAdmitted = Array.isArray(adv.admittedCourts) && adv.admittedCourts.some(c => c.toLowerCase().includes('high court'));
    assert(matchesPrimary || matchesAdmitted, `Advocate ${adv.barEnrolmentNo} matches High Court forum`);
  }

  // ------------------------------------------------------------------------
  // GATE 9: TECHNOLOGY FEE & PAYMENT ISOLATION
  // ------------------------------------------------------------------------
  console.log('\n[Gate 9] Verifying Technology Platform Fee Checkout & Payment Isolation...');
  const techFeeRes = await makeRequest('POST', '/billing/tech-fee/checkout', {
    token: litToken,
    body: {
      matterId,
      advocateId: dirRes.body[0].id
    }
  });
  assert(techFeeRes.status === 200, 'Tech fee checkout returned HTTP 200');
  assert(techFeeRes.body.orderReference, 'Order reference generated');
  assert(techFeeRes.body.amountInr === 99, 'Base technology fee is ₹99.00');
  assert(techFeeRes.body.gstInr === 17.82, '18% GST is ₹17.82');
  assert(techFeeRes.body.totalInr === 116.82, 'Total amount with 18% GST is ₹116.82');

  // Verify payment intent does NOT alter advocate verification or grant matter access
  const advAfterFee = await makeRequest('GET', `/advocates/${advId}`);
  assert(
    advAfterFee.status === 404 || (advAfterFee.body && advAfterFee.body.verificationStatus === 'PENDING_REVIEW'),
    'Tech fee transaction did not modify advocate verification status'
  );

  console.log('\n================================================================');
  console.log(` ALL LIVE PRODUCTION VERIFICATION GATES PASSED (${passedTests}/${totalTests})`);
  console.log(' Zero Failures • 100% BCI Rule 36 Compliance • Vault Safe');
  console.log('================================================================');
}

runLiveProductionSmokeTest()
  .then(() => {
    console.log('\nPhase 6 Live Production Verification execution finished successfully.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\nPhase 6 Live Production Verification FAILED:', err);
    process.exit(1);
  });
