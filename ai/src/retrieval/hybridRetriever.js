/**
 * LegalConnect Hybrid Legal Information Retrieval Engine
 * Combines:
 *  1. Sparse Lexical BM25 (k1=1.5, b=0.75) with Indian Legal Ontology Expansion
 *  2. 256-Dim Dense Semantic Vector Cosine Similarity
 *  3. Reciprocal Rank Fusion (RRF, k=60)
 *  4. Judicial Hierarchy & Temporal Concordance Re-Ranking
 */

const VECTOR_DIM = 256;

const LEGAL_STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'of', 'to', 'in', 'for', 'by',
  'with', 'as', 'from', 'or', 'that', 'this', 'be', 'are', 'was', 'were', 'it', 'any',
  'shall', 'may', 'such', 'under', 'into', 'upon', 'have', 'has', 'had', 'not', 'but'
]);

// Domain-specific Indian legal synonym & vernacular concept clusters
const INDIAN_LEGAL_ONTOLOGY = {
  bounce: ['dishonour', 'cheque', 'ni138', '138', 'negotiable', 'insufficient', 'funds', 'drawer', 'payee'],
  dishonour: ['bounce', 'cheque', '138', '142', 'negotiable', 'memo', 'unpaid'],
  cheque: ['dishonour', '138', '142', 'negotiable', 'instrument', 'bank', 'memo'],
  rent: ['tenancy', 'lease', 'landlord', 'tenant', 'deposit', 'premises', 'karnataka', 'eviction'],
  kiraya: ['rent', 'tenancy', 'lease', 'landlord', 'tenant', 'deposit'],
  deposit: ['security', 'refund', 'tenancy', 'landlord', 'article', '22'],
  salary: ['wages', 'employment', 'employer', 'employee', 'deduction', 'payment', '15', '25f'],
  wages: ['salary', 'employment', 'employer', 'payment', '15', 'labour'],
  fired: ['retrenchment', 'termination', 'industrial', '25f', 'employment', 'notice'],
  scam: ['fraud', 'cheating', '318', '420', 'cyber', '66c', '66d', 'phishing', 'upi'],
  phishing: ['cyber', 'fraud', '66c', '66d', 'information', 'technology', '318', 'cheating'],
  upi: ['cyber', 'fraud', 'electronic', 'bank', '66d', 'utr', '1930'],
  cheating: ['fraud', '318', '420', 'dishonestly', 'inducement', 'bns', 'ipc'],
  divorce: ['matrimonial', 'marriage', 'hindu', '13', 'maintenance', 'family', 'alimony', 'cruelty'],
  maintenance: ['alimony', 'family', '125', '144', 'rajnesh', 'neha', 'domestic'],
  accident: ['motor', 'vehicle', 'mact', '166', 'compensation', 'injury', 'fir', 'tribunal'],
  crash: ['accident', 'motor', '166', 'mact', 'negligence', '106'],
  consumer: ['deficiency', 'service', 'goods', 'defect', '35', '69', 'district', 'commission'],
  refund: ['consumer', 'deficiency', 'deposit', 'breach', 'compensation'],
  whatsapp: ['electronic', 'evidence', '63', '65b', 'bsa', 'screenshot', 'certificate', 'admissibility'],
  screenshot: ['electronic', 'evidence', '63', '65b', 'bsa', 'certificate', 'arjun', 'panditrao'],
  electronic: ['63', '65b', 'bsa', 'admissibility', 'certificate', 'hash', 'arjun'],
  loan: ['debt', 'promissory', 'recovery', 'order', 'xxxvii', '37', 'summary', 'contract'],
  contract: ['breach', 'agreement', 'article', '54', '55', 'specific', 'performance', 'damages'],
  fir: ['police', '154', '173', 'cognizable', 'bnss', 'crpc', 'complaint'],
  bail: ['arrest', '438', '439', '482', '483', 'anticipatory', 'bnss', 'crpc'],
  quash: ['482', '528', 'inherent', 'high', 'court', 'fir']
};

function fnv1aHash(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * Tokenizes text into normalized legal terms with optional ontology expansion.
 */
function tokenizeLegalText(text, { expandOntology = false } = {}) {
  if (!text || typeof text !== 'string') return [];
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2 && !LEGAL_STOPWORDS.has(t));

  if (!expandOntology) return rawTokens;

  const expanded = [...rawTokens];
  for (const tok of rawTokens) {
    const syns = INDIAN_LEGAL_ONTOLOGY[tok];
    if (syns) {
      for (const s of syns) expanded.push(s);
    }
  }
  return expanded;
}

/**
 * Builds a sparse term-frequency object for BM25 persistence.
 */
function computeSparseTerms(text) {
  const tokens = tokenizeLegalText(text, { expandOntology: false });
  const tf = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }
  return tf;
}

/**
 * Builds a 256-dimensional L2-normalized semantic vector using feature hashing
 * over unigrams, bigrams, and Indian legal ontology expansions.
 */
function computeSemanticVector(text) {
  const vec = new Float64Array(VECTOR_DIM);
  const tokens = tokenizeLegalText(text, { expandOntology: true });
  if (tokens.length === 0) return Array.from(vec);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const idx = fnv1aHash(tok) % VECTOR_DIM;
    const sign = (fnv1aHash(tok + '#s') & 1) === 0 ? 1 : -1;
    // Boost section numbers and legal acts slightly
    const weight = /^\d+[a-z]?$/.test(tok) ? 1.5 : 1.0;
    vec[idx] += sign * weight;

    if (i + 1 < tokens.length) {
      const bigram = `${tok}_${tokens[i + 1]}`;
      const bIdx = fnv1aHash(bigram) % VECTOR_DIM;
      const bSign = (fnv1aHash(bigram + '#s') & 1) === 0 ? 1 : -1;
      vec[bIdx] += bSign * 0.7;
    }
  }

  let norm = 0;
  for (let i = 0; i < VECTOR_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIM; i++) {
      vec[i] = Number((vec[i] / norm).toFixed(6));
    }
  }
  return Array.from(vec);
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecB.length === 0) {
    return 0;
  }
  const len = Math.min(vecA.length, vecB.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += vecA[i] * vecB[i];
  }
  return Math.max(0, Math.min(1, dot));
}

/**
 * Executes Hybrid Retrieval (BM25 + Dense Cosine + RRF + Judicial Hierarchy Re-Ranking)
 * over candidate chunks.
 */
function hybridRetrieve({
  queryText,
  chunks = [],
  topK = 8,
  expandedTerms = [],
  includeRepealed = false,
  preferEvidence = false
}) {
  if (!queryText || !chunks || chunks.length === 0) {
    return { results: [], retrievalConfidence: 0, latencyMs: 0 };
  }

  const startMs = Date.now();
  const augmentedQuery = [queryText, ...expandedTerms].filter(Boolean).join(' ');
  const queryTokens = tokenizeLegalText(augmentedQuery, { expandOntology: true });
  const queryVec = computeSemanticVector(augmentedQuery);

  // Filter repealed/overruled chunks unless explicitly permitted
  const eligible = chunks.filter(c => includeRepealed || !(c.isRepealed || c.is_repealed));
  if (eligible.length === 0) {
    return { results: [], retrievalConfidence: 0, latencyMs: Date.now() - startMs };
  }

  // Compute corpus IDF for BM25
  const N = eligible.length;
  let totalLen = 0;
  const docFreq = {};
  const parsedChunks = eligible.map(chunk => {
    const tf = chunk.sparseTerms && Object.keys(chunk.sparseTerms).length > 0
      ? chunk.sparseTerms
      : computeSparseTerms(chunk.contentText || chunk.content_text || '');
    const docLen = Object.values(tf).reduce((acc, v) => acc + v, 0) || 1;
    totalLen += docLen;
    for (const term of Object.keys(tf)) {
      docFreq[term] = (docFreq[term] || 0) + 1;
    }
    return { chunk, tf, docLen };
  });
  const avgDocLen = totalLen / N || 1;

  const k1 = 1.5;
  const b = 0.75;
  const uniqueQueryTerms = Array.from(new Set(queryTokens));

  const scored = parsedChunks.map(({ chunk, tf, docLen }) => {
    // 1. BM25 Score
    let bm25 = 0;
    for (const term of uniqueQueryTerms) {
      const f = tf[term] || 0;
      if (f === 0) continue;
      const df = docFreq[term] || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const denom = f + k1 * (1 - b + b * (docLen / avgDocLen));
      bm25 += idf * ((f * (k1 + 1)) / denom);
    }

    // Exact section/citation number bonus
    const sec = (chunk.sectionNumber || chunk.section_number || '').toLowerCase();
    if (sec && uniqueQueryTerms.includes(sec)) {
      bm25 += 2.5;
    }

    // 2. Dense Cosine Similarity
    const emb = chunk.embedding || chunk.embedding_json || [];
    const denseSim = cosineSimilarity(queryVec, emb);

    return {
      chunk,
      bm25Score: Number(bm25.toFixed(4)),
      cosineSimilarity: Number(denseSim.toFixed(4))
    };
  });

  // Sort for BM25 rank & Dense rank
  const bm25Ranked = [...scored].sort((a, b) => b.bm25Score - a.bm25Score);
  const denseRanked = [...scored].sort((a, b) => b.cosineSimilarity - a.cosineSimilarity);

  const bm25RankMap = new Map();
  bm25Ranked.forEach((item, idx) => bm25RankMap.set(item.chunk.id, idx + 1));
  const denseRankMap = new Map();
  denseRanked.forEach((item, idx) => denseRankMap.set(item.chunk.id, idx + 1));

  // 3. Reciprocal Rank Fusion + Judicial Hierarchy Re-Ranking
  const RRF_K = 60;
  const fused = scored.map(item => {
    const rBm25 = bm25RankMap.get(item.chunk.id) || N;
    const rDense = denseRankMap.get(item.chunk.id) || N;
    const rrfScore = (item.bm25Score > 0 ? 1.15 / (RRF_K + rBm25) : 0) + (0.85 / (RRF_K + rDense));

    const courtLevel = item.chunk.courtLevel || item.chunk.court_level || 3;
    let hierarchyBoost = 0;
    if (courtLevel === 1) hierarchyBoost = 0.008; // Supreme Court
    else if (courtLevel === 2) hierarchyBoost = 0.005; // Statutory / High Court
    else if (courtLevel === 4 && preferEvidence) hierarchyBoost = 0.012; // Matter Evidence boost when relevant

    const finalScore = rrfScore + hierarchyBoost + item.cosineSimilarity * 0.02 + Math.min(item.bm25Score, 10) * 0.003;

    return {
      ...item,
      rrfScore: Number(rrfScore.toFixed(6)),
      hierarchyBoost: Number(hierarchyBoost.toFixed(6)),
      finalScore: Number(finalScore.toFixed(6))
    };
  });

  fused.sort((a, b) => b.finalScore - a.finalScore);
  const topResults = fused.slice(0, topK).map(r => ({
    id: r.chunk.id,
    sourceTable: r.chunk.sourceTable || r.chunk.source_table,
    sourceRecordId: r.chunk.sourceRecordId || r.chunk.source_record_id,
    matterId: r.chunk.matterId || r.chunk.matter_id || null,
    documentTitle: r.chunk.documentTitle || r.chunk.document_title,
    hierarchyPath: r.chunk.hierarchyPath || r.chunk.hierarchy_path,
    actName: r.chunk.actName || r.chunk.act_name,
    sectionNumber: r.chunk.sectionNumber || r.chunk.section_number,
    chunkType: r.chunk.chunkType || r.chunk.chunk_type,
    contentText: r.chunk.contentText || r.chunk.content_text,
    courtLevel: r.chunk.courtLevel || r.chunk.court_level,
    sourceUrl: r.chunk.sourceUrl || r.chunk.source_url,
    officialDomain: r.chunk.officialDomain || r.chunk.official_domain,
    isRepealed: Boolean(r.chunk.isRepealed || r.chunk.is_repealed),
    scores: {
      bm25: r.bm25Score,
      cosine: r.cosineSimilarity,
      rrf: r.rrfScore,
      hierarchyBoost: r.hierarchyBoost,
      final: r.finalScore
    }
  }));

  const topSim = topResults.length > 0 ? topResults[0].scores.cosine : 0;
  const topBm25 = topResults.length > 0 ? Math.min(1, topResults[0].scores.bm25 / 5) : 0;
  const retrievalConfidence = Number(Math.min(0.99, Math.max(0.15, topSim * 0.55 + topBm25 * 0.45)).toFixed(4));

  return {
    results: topResults,
    retrievalConfidence,
    latencyMs: Date.now() - startMs
  };
}

module.exports = {
  VECTOR_DIM,
  tokenizeLegalText,
  computeSparseTerms,
  computeSemanticVector,
  cosineSimilarity,
  hybridRetrieve
};
