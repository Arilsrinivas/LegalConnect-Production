/**
 * Structure-Aware Indian Legal Document Chunker
 * Preserves legislative hierarchy: [Act > Chapter > Section > Proviso > Explanation]
 * Preserves judicial hierarchy: [Coram > Facts > Issues > Ratio Decidendi > Order]
 * Never severs a statutory proviso or explanation from its governing section.
 */

const crypto = require('crypto');

function estimateTokenCount(text) {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.trim().split(/\s+/).length * 1.3));
}

function sha256(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex');
}

/**
 * Chunks statutory enactments while keeping Provisos & Explanations attached to their Section.
 */
function chunkStatutoryText({
  actName,
  actYear = null,
  sectionNumber = null,
  sectionTitle = '',
  sectionBody = '',
  sourceTable = 'statutory_provisions',
  sourceRecordId = 'unknown',
  sourceUrl = 'https://www.indiacode.nic.in',
  officialDomain = 'indiacode.nic.in',
  isRepealed = false
}) {
  const fullText = [
    `${actName}${actYear ? ` (${actYear})` : ''}`,
    sectionNumber ? `Section ${sectionNumber}: ${sectionTitle}` : sectionTitle,
    sectionBody
  ]
    .filter(Boolean)
    .join('\n')
    .trim();

  // Split only if a single section exceeds ~450 tokens, keeping Proviso/Explanation together
  const MAX_CHARS = 1600;
  if (fullText.length <= MAX_CHARS) {
    return [
      {
        sourceTable,
        sourceRecordId: String(sourceRecordId),
        matterId: null,
        documentTitle: `${actName}${sectionNumber ? ` — Section ${sectionNumber}` : ''}`,
        hierarchyPath: `${actName} > ${sectionNumber ? `Section ${sectionNumber}` : 'General'}`,
        actName,
        sectionNumber: sectionNumber ? String(sectionNumber) : null,
        chunkType: 'STATUTE_SECTION',
        chunkIndex: 0,
        contentText: fullText,
        tokenCount: estimateTokenCount(fullText),
        courtLevel: 2,
        sourceUrl,
        officialDomain,
        isRepealed: Boolean(isRepealed),
        contentSha256: sha256(fullText)
      }
    ];
  }

  // Split along Proviso / Explanation boundaries if oversized, prefixing governing header
  const header = `${actName}${actYear ? ` (${actYear})` : ''} — Section ${sectionNumber || ''}: ${sectionTitle}`;
  const parts = sectionBody.split(/(?=(?:Provided\s+that|Explanation\s*[\d.:-]*))/i);
  const chunks = [];
  let buffer = header;
  let idx = 0;

  for (const part of parts) {
    if ((buffer + '\n' + part).length > MAX_CHARS && buffer !== header) {
      chunks.push({
        sourceTable,
        sourceRecordId: String(sourceRecordId),
        matterId: null,
        documentTitle: `${actName}${sectionNumber ? ` — Section ${sectionNumber}` : ''}`,
        hierarchyPath: `${actName} > ${sectionNumber ? `Section ${sectionNumber}` : 'General'} > Part ${idx + 1}`,
        actName,
        sectionNumber: sectionNumber ? String(sectionNumber) : null,
        chunkType: /provided\s+that/i.test(buffer) ? 'PROVISO' : 'STATUTE_SECTION',
        chunkIndex: idx++,
        contentText: buffer.trim(),
        tokenCount: estimateTokenCount(buffer),
        courtLevel: 2,
        sourceUrl,
        officialDomain,
        isRepealed: Boolean(isRepealed),
        contentSha256: sha256(buffer.trim())
      });
      buffer = `${header}\n${part}`;
    } else {
      buffer += `\n${part}`;
    }
  }

  if (buffer.trim()) {
    chunks.push({
      sourceTable,
      sourceRecordId: String(sourceRecordId),
      matterId: null,
      documentTitle: `${actName}${sectionNumber ? ` — Section ${sectionNumber}` : ''}`,
      hierarchyPath: `${actName} > ${sectionNumber ? `Section ${sectionNumber}` : 'General'} > Part ${idx + 1}`,
      actName,
      sectionNumber: sectionNumber ? String(sectionNumber) : null,
      chunkType: /provided\s+that/i.test(buffer) ? 'PROVISO' : 'STATUTE_SECTION',
      chunkIndex: idx,
      contentText: buffer.trim(),
      tokenCount: estimateTokenCount(buffer),
      courtLevel: 2,
      sourceUrl,
      officialDomain,
      isRepealed: Boolean(isRepealed),
      contentSha256: sha256(buffer.trim())
    });
  }

  return chunks;
}

/**
 * Chunks Supreme Court / High Court precedents preserving Ratio Decidendi.
 */
function chunkJudicialPrecedent({
  citationId,
  neutralCitation,
  legacyCitation = '',
  caseTitle,
  courtName = 'Supreme Court of India',
  judgmentDate = null,
  ratioSummary = '',
  isOverruled = false
}) {
  const isSC = /supreme\s+court/i.test(courtName);
  const contentText = [
    `${caseTitle} [${neutralCitation}]`,
    legacyCitation ? `Equivalent Citation: ${legacyCitation}` : null,
    `Court: ${courtName}${judgmentDate ? ` | Date: ${judgmentDate}` : ''}`,
    `Ratio Decidendi: ${ratioSummary}`,
    isOverruled ? 'STATUS: OVERRULED / SUPERSEDED PRECEDENT' : 'STATUS: BINDING / IN FORCE'
  ]
    .filter(Boolean)
    .join('\n');

  return [
    {
      sourceTable: 'citations',
      sourceRecordId: String(citationId || neutralCitation),
      matterId: null,
      documentTitle: `${caseTitle} [${neutralCitation}]`,
      hierarchyPath: `${courtName} > ${neutralCitation} > Ratio Decidendi`,
      actName: courtName,
      sectionNumber: neutralCitation,
      chunkType: 'JUDGMENT_RATIO',
      chunkIndex: 0,
      contentText,
      tokenCount: estimateTokenCount(contentText),
      courtLevel: isSC ? 1 : 2,
      sourceUrl: isSC ? 'https://main.sci.gov.in' : 'https://judgments.ecourts.gov.in',
      officialDomain: isSC ? 'main.sci.gov.in' : 'judgments.ecourts.gov.in',
      isRepealed: Boolean(isOverruled),
      contentSha256: sha256(contentText)
    }
  ];
}

/**
 * Chunks private matter Evidence Vault documents with overlapping semantic windows.
 */
function chunkEvidenceText({
  documentId,
  matterId,
  fileName,
  category = 'GENERAL_RECORD',
  extractedText = ''
}) {
  if (!extractedText || !extractedText.trim()) return [];

  const clean = extractedText.replace(/\r\n/g, '\n').trim();
  const WINDOW = 900;
  const OVERLAP = 150;
  const chunks = [];
  let start = 0;
  let idx = 0;

  while (start < clean.length) {
    const end = Math.min(clean.length, start + WINDOW);
    const slice = clean.slice(start, end).trim();
    if (slice) {
      const contentText = `[Evidence: ${fileName} | Category: ${category}]\n${slice}`;
      chunks.push({
        sourceTable: 'evidence_documents',
        sourceRecordId: String(documentId),
        matterId: String(matterId),
        documentTitle: fileName,
        hierarchyPath: `Evidence Vault > ${category} > ${fileName} > Segment ${idx + 1}`,
        actName: category,
        sectionNumber: `SEG-${idx + 1}`,
        chunkType: 'EVIDENCE_EXTRACT',
        chunkIndex: idx,
        contentText,
        tokenCount: estimateTokenCount(contentText),
        courtLevel: 4,
        sourceUrl: null,
        officialDomain: null,
        isRepealed: false,
        contentSha256: sha256(contentText)
      });
      idx += 1;
    }
    if (end >= clean.length) break;
    start = Math.max(start + 1, end - OVERLAP);
  }

  return chunks;
}

module.exports = {
  chunkStatutoryText,
  chunkJudicialPrecedent,
  chunkEvidenceText,
  estimateTokenCount
};
