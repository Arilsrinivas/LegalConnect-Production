/**
 * LegalConnect Hybrid RAG Corpus Indexer & Tenant-Isolated Retriever
 * Bridges PostgreSQL `legal_document_chunks`, `evidence_parsed_texts`,
 * structure-aware legal chunking, and the Hybrid BM25+Vector Retriever.
 */

const crypto = require('crypto');
const { getDatabase } = require('../db');
const { CONCORDANCE_REGISTRY, routeTemporalCorpus } = require('../../../ai/src/concordance');
const {
  chunkStatutoryText,
  chunkJudicialPrecedent,
  chunkEvidenceText
} = require('../../../ai/src/chunkers/legalChunker');
const {
  computeSparseTerms,
  computeSemanticVector,
  hybridRetrieve
} = require('../../../ai/src/retrieval/hybridRetriever');

let publicCorpusIndexed = false;

async function insertChunkBatch(db, chunks = []) {
  for (const c of chunks) {
    const embedding = computeSemanticVector(c.contentText);
    const sparseTerms = computeSparseTerms(c.contentText);
    await db.query(
      `INSERT INTO legal_document_chunks (
         source_table, source_record_id, matter_id, document_title, hierarchy_path,
         act_name, section_number, chunk_type, chunk_index, content_text, token_count,
         embedding_json, sparse_terms_json, court_level, source_url, official_domain,
         is_repealed, content_sha256
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14, $15, $16, $17, $18);`,
      [
        c.sourceTable,
        c.sourceRecordId,
        c.matterId || null,
        c.documentTitle,
        c.hierarchyPath,
        c.actName || null,
        c.sectionNumber || null,
        c.chunkType,
        c.chunkIndex || 0,
        c.contentText,
        c.tokenCount || 0,
        JSON.stringify(embedding),
        JSON.stringify(sparseTerms),
        c.courtLevel || 3,
        c.sourceUrl || null,
        c.officialDomain || null,
        Boolean(c.isRepealed),
        c.contentSha256
      ]
    );
  }
}

/**
 * Ensures the public authoritative Indian legal corpus is indexed in `legal_document_chunks`.
 * Safe and idempotent across server restarts and test runs.
 */
async function ensurePublicCorpusIndexed(db) {
  if (publicCorpusIndexed) return;
  const database = db || (await getDatabase());

  const existing = await database.query(
    `SELECT COUNT(*) AS count FROM legal_document_chunks WHERE matter_id IS NULL;`
  );
  if (parseInt(existing.rows[0].count, 10) > 0) {
    publicCorpusIndexed = true;
    return;
  }

  const chunksToInsert = [];

  // 1. Index statutory_provisions
  const statRes = await database.query(
    `SELECT id, act_name, act_year, section_number, section_title, section_body, is_active
     FROM statutory_provisions;`
  );
  for (const row of statRes.rows) {
    chunksToInsert.push(
      ...chunkStatutoryText({
        actName: row.act_name,
        actYear: row.act_year,
        sectionNumber: row.section_number,
        sectionTitle: row.section_title,
        sectionBody: row.section_body,
        sourceTable: 'statutory_provisions',
        sourceRecordId: row.id,
        isRepealed: !row.is_active
      })
    );
  }

  // 2. Index verified Supreme Court / High Court citations
  const citRes = await database.query(
    `SELECT id, neutral_citation, legacy_citation, case_title, court_name, judgment_date, is_overruled, ratio_summary
     FROM citations;`
  );
  for (const row of citRes.rows) {
    chunksToInsert.push(
      ...chunkJudicialPrecedent({
        citationId: row.id,
        neutralCitation: row.neutral_citation,
        legacyCitation: row.legacy_citation,
        caseTitle: row.case_title,
        courtName: row.court_name,
        judgmentDate: row.judgment_date ? new Date(row.judgment_date).toISOString().slice(0, 10) : null,
        ratioSummary: row.ratio_summary,
        isOverruled: Boolean(row.is_overruled)
      })
    );
  }

  // 3. Index Supplemental Core Indian Enactments & Concordance Provisions
  const supplementalStatutes = [
    {
      id: 'supp-bns-318',
      actName: 'Bharatiya Nyaya Sanhita',
      actYear: 2023,
      sectionNumber: '318(4)',
      sectionTitle: 'Cheating and dishonestly inducing delivery of property (including cyber/UPI fraud)',
      sectionBody: 'Whoever cheats and thereby dishonestly induces the person deceived to deliver any property to any person, or to make, alter or destroy the whole or any part of a valuable security, shall be punished with imprisonment up to seven years and fine. Replaces Section 420 IPC effective July 1, 2024.'
    },
    {
      id: 'supp-it-66d',
      actName: 'Information Technology Act',
      actYear: 2000,
      sectionNumber: '66D',
      sectionTitle: 'Punishment for cheating by personation by using computer resource',
      sectionBody: 'Whoever, by means of any communication device or computer resource cheats by personation, including phishing, fake KYC links, or unauthorized UPI inducement, shall be punished with imprisonment up to three years and fine up to one lakh rupees.'
    },
    {
      id: 'supp-mva-166',
      actName: 'Motor Vehicles Act',
      actYear: 1988,
      sectionNumber: '166',
      sectionTitle: 'Application for compensation before Motor Accidents Claims Tribunal (MACT)',
      sectionBody: 'An application for compensation arising out of an accident of the nature specified in sub-section (1) of section 165 may be made by the person who has sustained the injury, or by the owner of the property, or legal representatives of the deceased. Under the 2019 Amendment, no application shall be entertained unless made within six months of the occurrence of the accident.'
    },
    {
      id: 'supp-hma-13',
      actName: 'Hindu Marriage Act',
      actYear: 1955,
      sectionNumber: '13',
      sectionTitle: 'Divorce and Matrimonial Relief',
      sectionBody: 'Any marriage solemnized may, on a petition presented by either the husband or the wife, be dissolved by a decree of divorce on grounds including cruelty, desertion for a continuous period of not less than two years, or mutual consent under Section 13B. Maintenance pendente lite and permanent alimony are governed by Sections 24 and 25.'
    },
    {
      id: 'supp-cpc-37',
      actName: 'Code of Civil Procedure',
      actYear: 1908,
      sectionNumber: 'Order XXXVII',
      sectionTitle: 'Summary Procedure for Liquidated Debt Recovery',
      sectionBody: 'Applies to suits upon bills of exchange, hundies and promissory notes, or suits in which the plaintiff seeks only to recover a debt or liquidated demand in money payable by the defendant arising on a written contract or enactment.'
    },
    {
      id: 'supp-lim-22',
      actName: 'Limitation Act',
      actYear: 1963,
      sectionNumber: 'Article 22',
      sectionTitle: 'For money deposited under an agreement that it shall be payable on demand (including rental security deposit)',
      sectionBody: 'Period of limitation is three years from when the demand for refund is made after surrender of possession.'
    }
  ];

  for (const s of supplementalStatutes) {
    chunksToInsert.push(
      ...chunkStatutoryText({
        ...s,
        sourceTable: 'statutory_provisions',
        sourceRecordId: s.id,
        isRepealed: false
      })
    );
  }

  // Index Concordance entries so both colonial and 2024 laws are semantically retrievable
  for (let i = 0; i < CONCORDANCE_REGISTRY.length; i++) {
    const entry = CONCORDANCE_REGISTRY[i];
    chunksToInsert.push(
      ...chunkStatutoryText({
        actName: `${entry.modernAct} (${entry.modernYear}) [Concordance: ${entry.colonialAct} Sec ${entry.colonialSection}]`,
        actYear: entry.modernYear,
        sectionNumber: entry.modernSection,
        sectionTitle: entry.modernTitle,
        sectionBody: `Category: ${entry.category}. Effective July 1, 2024, ${entry.modernAct} Section ${entry.modernSection} replaces ${entry.colonialAct} (${entry.colonialYear}) Section ${entry.colonialSection} (${entry.colonialTitle}). Under Article 20(1) of the Constitution of India, incidents prior to 2024-07-01 remain governed by ${entry.colonialAct} Section ${entry.colonialSection}.`,
        sourceTable: 'concordance_registry',
        sourceRecordId: `conc-${i}-${entry.modernSection}`,
        isRepealed: false
      })
    );
  }

  await insertChunkBatch(database, chunksToInsert);
  publicCorpusIndexed = true;
}

/**
 * Indexes a private Evidence Vault document's extracted text scoped strictly to `matterId`.
 */
async function indexEvidenceDocumentChunks({ db, documentId, matterId, fileName, category, extractedText }) {
  if (!extractedText || !extractedText.trim()) return 0;
  const database = db || (await getDatabase());

  // Remove stale chunks for this document if re-indexed
  await database.query(
    `DELETE FROM legal_document_chunks WHERE source_table = 'evidence_documents' AND source_record_id = $1;`,
    [String(documentId)]
  );

  const chunks = chunkEvidenceText({
    documentId,
    matterId,
    fileName,
    category,
    extractedText
  });

  await insertChunkBatch(database, chunks);
  return chunks.length;
}

/**
 * Executes Tenant-Isolated Hybrid RAG Retrieval over:
 *  - Public authoritative Indian legal corpus (matter_id IS NULL)
 *  - Optional private Matter Evidence Vault chunks (matter_id = $1)
 */
async function queryHybridRagCorpus({
  db = null,
  queryText,
  matterId = null,
  incidentDate = null,
  topK = 6,
  includeEvidence = true
}) {
  const database = db || (await getDatabase());
  await ensurePublicCorpusIndexed(database);

  const temporal = routeTemporalCorpus(queryText, incidentDate);

  let sql;
  let params;
  if (matterId && includeEvidence) {
    sql = `
      SELECT id, source_table, source_record_id, matter_id, document_title, hierarchy_path,
             act_name, section_number, chunk_type, content_text, embedding_json, sparse_terms_json,
             court_level, source_url, official_domain, is_repealed
      FROM legal_document_chunks
      WHERE matter_id IS NULL OR matter_id = $1;
    `;
    params = [matterId];
  } else {
    sql = `
      SELECT id, source_table, source_record_id, matter_id, document_title, hierarchy_path,
             act_name, section_number, chunk_type, content_text, embedding_json, sparse_terms_json,
             court_level, source_url, official_domain, is_repealed
      FROM legal_document_chunks
      WHERE matter_id IS NULL;
    `;
    params = [];
  }

  const res = await database.query(sql, params);
  const preferEvidence = /\b(document|uploaded|evidence|pdf|contract|agreement|memo|receipt|notice|letter|my file)\b/i.test(queryText || '');

  const retrieval = hybridRetrieve({
    queryText,
    chunks: res.rows,
    topK,
    expandedTerms: temporal.expandedTerms,
    includeRepealed: !temporal.isPostJuly2024,
    preferEvidence
  });

  return {
    ...retrieval,
    temporalRegime: temporal.regime,
    concordanceNotes: temporal.concordanceNotes,
    corpusSize: res.rows.length
  };
}

module.exports = {
  ensurePublicCorpusIndexed,
  indexEvidenceDocumentChunks,
  queryHybridRagCorpus
};
