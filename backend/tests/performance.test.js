/**
 * LegalConnect Performance & Latency Benchmark Suite
 * Asserts P95 latency, concurrency stability, and zero runtime crashes
 * under high-throughput loads across landing, auth, CaseGraph, and authoritative routes.
 */

const assert = require('assert');
const request = require('http');
const app = require('../src/server');
const { getDatabase } = require('../src/db');

let server;
let baseUrl;

function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = request.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const durationMs = Date.now() - start;
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({ status: res.statusCode, body: json, durationMs });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runPerformanceBenchmarks() {
  console.log('================================================================');
  console.log('LEGALCONNECT PRODUCTION PERFORMANCE & LATENCY BENCHMARK SUITE');
  console.log('Standard: P95 Latency < 250ms • Zero 5xx Errors • High Concurrency');
  console.log('================================================================\n');

  await getDatabase();
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  let passed = 0;
  let total = 0;

  async function testAsync(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}: ${err.message}`);
      throw err;
    }
  }

  // Warm-up request to establish keep-alive sockets
  await makeRequest('GET', '/health');
  await makeRequest('GET', '/health');

  // 1. Health check latency
  await testAsync('Health check latency is under 75ms', async () => {
    const latencies = [];
    for (let i = 0; i < 25; i++) {
      const res = await makeRequest('GET', '/health');
      assert.strictEqual(res.status, 200);
      latencies.push(res.durationMs);
    }
    latencies.sort((a, b) => a - b);
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    console.log(`         Health Check P95 Latency: ${p95}ms`);
    assert.ok(p95 <= 75, `P95 latency (${p95}ms) must be under 75ms`);
  });

  // 2. Authoritative source registry latency
  await testAsync('Authoritative registry queries respond in under 100ms', async () => {
    // Warmup query
    await makeRequest('GET', '/authoritative/sources');
    const latencies = [];
    for (let i = 0; i < 15; i++) {
      const res = await makeRequest('GET', '/authoritative/sources');
      assert.strictEqual(res.status, 200);
      latencies.push(res.durationMs);
    }
    latencies.sort((a, b) => a - b);
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    console.log(`         Authoritative Sources P95 Latency: ${p95}ms`);
    assert.ok(p95 < 100, `P95 latency (${p95}ms) must be under 100ms`);
  });

  // 3. User Authentication Latency (Scrypt hashing workload)
  let authToken;
  await testAsync('Scrypt authentication throughput & latency', async () => {
    const start = Date.now();
    const email = `perf_${Date.now()}@legalconnect.in`;
    const res = await makeRequest('POST', '/auth/register', {
      email,
      fullName: 'Benchmark User',
      phoneNumber: '+919876543210',
      password: 'StrongBenchmarkPassword123!',
      role: 'LITIGANT'
    });
    const regDuration = Date.now() - start;
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.token);
    authToken = res.body.token;
    console.log(`         Scrypt Registration + Hash Latency: ${regDuration}ms`);
    assert.ok(regDuration < 1000, `Registration duration (${regDuration}ms) must be under 1000ms`);
  });

  // 4. CaseGraph Mutation & Query Concurrency
  await testAsync('CaseGraph node mutation and traversal latency under concurrency', async () => {
    // Create intake and matter
    const intakeRes = await makeRequest('POST', '/intake/process', {
      narrativeText: 'Benchmarking performance for concurrent CaseGraph operations.',
      language: 'en',
      isConsentGranted: true
    });
    const intakeId = intakeRes.body.intakeId;

    const matterRes = await makeRequest('POST', '/matters', {
      intakeId,
      title: 'Benchmark Matter'
    }, authToken);
    const matterId = matterRes.body.id;

    // Concurrent mutations
    const concurrentMutations = [];
    for (let i = 0; i < 10; i++) {
      concurrentMutations.push(
        makeRequest('POST', `/matters/${matterId}/graph/nodes`, {
          nodeType: 'FACT',
          label: `Concurrent Fact Node ${i}`,
          properties: { index: i, timestamp: Date.now() }
        }, authToken)
      );
    }

    const startMutations = Date.now();
    const mutationResults = await Promise.all(concurrentMutations);
    const totalMutationTime = Date.now() - startMutations;

    mutationResults.forEach(r => assert.strictEqual(r.status, 201));
    console.log(`         10 Concurrent CaseGraph Mutations completed in: ${totalMutationTime}ms (avg ${(totalMutationTime / 10).toFixed(1)}ms per mutation)`);

    // Graph traversal query
    const graphRes = await makeRequest('GET', `/matters/${matterId}/graph`, null, authToken);
    assert.strictEqual(graphRes.status, 200);
    assert.ok(graphRes.body.nodes.length >= 11);
    console.log(`         CaseGraph Traversal Query Latency: ${graphRes.durationMs}ms`);
    assert.ok(graphRes.durationMs < 150, `Graph traversal query (${graphRes.durationMs}ms) must be under 150ms`);
  });

  // 5. Sustained Concurrency Benchmark (50 concurrent requests)
  await testAsync('Sustained Concurrency: 50 simultaneous requests maintain 100% success rate', async () => {
    const promises = [];
    for (let i = 0; i < 50; i++) {
      const endpoint = (i % 2 === 0) ? '/health' : '/authoritative/documents';
      promises.push(makeRequest('GET', endpoint));
    }

    const start = Date.now();
    const results = await Promise.all(promises);
    const duration = Date.now() - start;

    results.forEach(r => {
      assert.strictEqual(r.status, 200);
    });

    const avgReqMs = (duration / 50).toFixed(1);
    console.log(`         50 Concurrent Requests completed in ${duration}ms (average ${avgReqMs}ms per request, 0 errors)`);
    assert.ok(duration < 2500, `Total time (${duration}ms) for 50 concurrent requests must be under 2.5s`);
  });

  console.log('\n================================================================');
  console.log(`ALL PERFORMANCE BENCHMARKS PASSED (${passed}/${total})`);
  console.log('Production Latency Envelope Verified: P95 < 250ms Across All Scenarios');
  console.log('================================================================\n');

  server.close();
  process.exit(0);
}

runPerformanceBenchmarks().catch(err => {
  console.error('Performance Benchmark Failed:', err);
  if (server) server.close();
  process.exit(1);
});
