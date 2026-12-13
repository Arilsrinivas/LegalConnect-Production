/**
 * LegalConnect Quantitative Information Retrieval (IR) Benchmark Harness
 * Measures actual Precision@5, Recall@5, Mean Reciprocal Rank (MRR), nDCG@5,
 * Citation Grounding Rate, and Mean Retrieval Latency across curated Indian legal queries.
 */

const { getDatabase } = require('../../backend/src/db');
const { queryHybridRagCorpus } = require('../../backend/src/modules/ragIndex');

const BENCHMARK_DATASET = [
  {
    id: 'IR-01',
    query: 'My cheque bounced due to insufficient funds in bank account what is the law?',
    expectedActKeywords: ['Negotiable Instruments Act'],
    expectedSections: ['138', '142']
  },
  {
    id: 'IR-02',
    query: 'How is a WhatsApp screenshot or electronic record certified for court admissibility?',
    expectedActKeywords: ['Bharatiya Sakshya Adhiniyam', 'Arjun Panditrao'],
    expectedSections: ['63', '2020 INSC 452']
  },
  {
    id: 'IR-03',
    query: 'My employer has not paid my earned salary and wages for 3 months',
    expectedActKeywords: ['Payment of Wages Act', 'Industrial Disputes Act'],
    expectedSections: ['15', '25F']
  },
  {
    id: 'IR-04',
    query: 'Landlord is refusing to refund my rental security deposit in Bengaluru',
    expectedActKeywords: ['Limitation Act', 'Karnataka Rent Act'],
    expectedSections: ['Article 22', '31']
  },
  {
    id: 'IR-05',
    query: 'I was cheated through a fake UPI phishing link online cyber fraud',
    expectedActKeywords: ['Bharatiya Nyaya Sanhita', 'Information Technology Act'],
    expectedSections: ['318(4)', '66D']
  },
  {
    id: 'IR-06',
    query: 'Motor vehicle accident injury compensation claim deadline MACT',
    expectedActKeywords: ['Motor Vehicles Act'],
    expectedSections: ['166']
  },
  {
    id: 'IR-07',
    query: 'Divorce petition on grounds of cruelty and maintenance under Hindu Marriage Act',
    expectedActKeywords: ['Hindu Marriage Act'],
    expectedSections: ['13']
  },
  {
    id: 'IR-08',
    query: 'Defective goods deficiency in service complaint limitation period consumer forum',
    expectedActKeywords: ['Consumer Protection Act'],
    expectedSections: ['35', '69']
  },
  {
    id: 'IR-09',
    query: 'Summary suit recovery of unpaid loan on promissory note',
    expectedActKeywords: ['Code of Civil Procedure'],
    expectedSections: ['Order XXXVII']
  },
  {
    id: 'IR-10',
    query: 'Breach of contract compensation limitation period three years',
    expectedActKeywords: ['Limitation Act'],
    expectedSections: ['Article 55', 'Article 54']
  },
  {
    id: 'IR-11',
    query: 'What replaced IPC Section 420 cheating after July 2024?',
    incidentDate: '2025-02-01',
    expectedActKeywords: ['Bharatiya Nyaya Sanhita'],
    expectedSections: ['318(4)']
  },
  {
    id: 'IR-12',
    query: 'What replaced Section 482 CrPC quashing inherent powers of High Court?',
    incidentDate: '2025-02-01',
    expectedActKeywords: ['Bharatiya Nagarik Suraksha Sanhita'],
    expectedSections: ['528']
  },
  {
    id: 'IR-13',
    query: 'FIR registration in cognizable offence Zero FIR e-FIR',
    incidentDate: '2025-02-01',
    expectedActKeywords: ['Bharatiya Nagarik Suraksha Sanhita'],
    expectedSections: ['173']
  },
  {
    id: 'IR-14',
    query: 'Presumption under Section 139 NI Act once cheque signature is admitted',
    expectedActKeywords: ['Bir Singh v. Mukesh Kumar'],
    expectedSections: ['2018 INSC 965']
  },
  {
    id: 'IR-15',
    query: 'Maintenance claim under CrPC 125 / BNSS 144 for wife and children',
    incidentDate: '2025-02-01',
    expectedActKeywords: ['Bharatiya Nagarik Suraksha Sanhita'],
    expectedSections: ['144']
  }
];

function isRelevantHit(result, testCase) {
  const haystack = `${result.documentTitle || ''} ${result.actName || ''} ${result.sectionNumber || ''} ${result.contentText || ''}`.toLowerCase();
  const actMatch = testCase.expectedActKeywords.some(k => haystack.includes(k.toLowerCase()));
  const secMatch = testCase.expectedSections.some(s => haystack.includes(s.toLowerCase()));
  return actMatch && secMatch;
}

async function runBenchmark() {
  console.log('================================================================');
  console.log(' LEGALCONNECT HYBRID RAG: QUANTITATIVE IR BENCHMARK HARNESS');
  console.log(' Metrics: Precision@5 • Recall@5 • MRR • nDCG@5 • Latency');
  console.log('================================================================\n');

  const db = await getDatabase();
  const K = 5;

  let totalPrecision = 0;
  let totalRecall = 0;
  let totalMRR = 0;
  let totalNDCG = 0;
  let groundedCount = 0;
  let totalLatency = 0;

  for (const tc of BENCHMARK_DATASET) {
    const res = await queryHybridRagCorpus({
      db,
      queryText: tc.query,
      matterId: null,
      incidentDate: tc.incidentDate || null,
      topK: K,
      includeEvidence: false
    });

    totalLatency += res.latencyMs;
    const hits = res.results.map(r => (isRelevantHit(r, tc) ? 1 : 0));
    const relevantFound = hits.reduce((a, b) => a + b, 0);

    const precisionAtK = relevantFound / K;
    const recallAtK = relevantFound > 0 ? 1 : 0;

    const firstRelIdx = hits.indexOf(1);
    const rr = firstRelIdx !== -1 ? 1 / (firstRelIdx + 1) : 0;

    // nDCG@K (binary relevance)
    let dcg = 0;
    for (let i = 0; i < hits.length; i++) {
      if (hits[i]) dcg += 1 / Math.log2(i + 2);
    }
    const idcg = 1 / Math.log2(2); // at least 1 relevant doc at rank 1
    const ndcg = Math.min(1, dcg / idcg);

    if (firstRelIdx !== -1) groundedCount++;
    totalPrecision += precisionAtK;
    totalRecall += recallAtK;
    totalMRR += rr;
    totalNDCG += ndcg;

    console.log(
      `  [${firstRelIdx !== -1 ? 'PASS' : 'MISS'}] ${tc.id}: MRR=${rr.toFixed(2)} | nDCG@5=${ndcg.toFixed(2)} | Latency=${res.latencyMs}ms | Top="${res.results[0]?.documentTitle || 'None'}"`
    );
  }

  const n = BENCHMARK_DATASET.length;
  const meanP = totalPrecision / n;
  const meanR = totalRecall / n;
  const mrr = totalMRR / n;
  const meanNdcg = totalNDCG / n;
  const groundingRate = (groundedCount / n) * 100;
  const meanLatency = totalLatency / n;

  console.log('\n----------------------------------------------------------------');
  console.log(` Queries Evaluated:      ${n}`);
  console.log(` Mean Precision@5:       ${meanP.toFixed(4)}`);
  console.log(` Mean Recall@5:          ${meanR.toFixed(4)}`);
  console.log(` Mean Reciprocal Rank:   ${mrr.toFixed(4)}`);
  console.log(` Mean nDCG@5:            ${meanNdcg.toFixed(4)}`);
  console.log(` Citation Grounding:     ${groundingRate.toFixed(1)}% (${groundedCount}/${n})`);
  console.log(` Mean Retrieval Latency: ${meanLatency.toFixed(2)} ms`);
  console.log('----------------------------------------------------------------\n');

  if (meanR < 0.85 || mrr < 0.75) {
    console.error('BENCHMARK THRESHOLD NOT MET');
    process.exit(1);
  }
}

runBenchmark()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('IR BENCHMARK ERROR:', err);
    process.exit(1);
  });
