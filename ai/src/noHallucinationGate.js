/**
 * 10-Point No-Hallucination Gatekeeper
 * 
 * Verifies Case Solver output against 10 strict criteria before allowing final output:
 * 1. verify citation exists in authoritative registry
 * 2. verify source belongs to approved official domain
 * 3. verify jurisdiction
 * 4. verify source version/status
 * 5. check for later conflicting authority (negative citation graph)
 * 6. check for repeal/amendment (concordance table)
 * 7. verify quoted proposition against statutory text
 * 8. identify missing facts
 * 9. identify uncertainty
 * 10. run adversarial contradiction check
 * 
 * HARD INVARIANT:
 * If any check fails: BLOCK final conclusion and return "AUTHORITY INSUFFICIENT — ADVOCATE REVIEW REQUIRED".
 */

const { routeByIncidentDate } = require('./concordance');

const APPROVED_OFFICIAL_DOMAINS = [
  'main.sci.gov.in',
  'judgments.ecourts.gov.in',
  'ecourts.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'karnatakahihecourt.kar.nic.in',
  'delhihighcourt.nic.in',
  'bombayhighcourt.nic.in',
  'hckarnataka.gov.in'
];

/**
 * Validates domain provenance
 */
function isApprovedDomain(domainOrUrl) {
  if (!domainOrUrl) return false;
  let hostname = domainOrUrl.toLowerCase().trim();
  try {
    if (hostname.startsWith('http://') || hostname.startsWith('https://')) {
      const parsed = new URL(hostname);
      hostname = parsed.hostname;
    }
  } catch {
    // raw hostname string
  }

  // Exact match or subdomain of .gov.in or .nic.in
  if (APPROVED_OFFICIAL_DOMAINS.includes(hostname)) return true;
  if (hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')) return true;

  return false;
}

/**
 * Executes 10-Point Verification Gatekeeper
 */
function verifyGatekeeper(params) {
  const {
    citations = [],
    authoritativeCitationRegistry = [],
    negativeCitationGraph = [],
    sourceDomains = [],
    jurisdictionContext = {},
    statuteReferences = [],
    incidentDate,
    ingredientsAnalysis = {},
    facts = [],
    documents = [],
    confidenceScore = 1.0
  } = params;

  const failedChecks = [];
  const failureReasons = [];

  // =========================================================================
  // CHECK 1: Verify Citation Exists in Authoritative Registry
  // =========================================================================
  for (const cite of citations) {
    const neutral = cite.neutralCitation || cite.citation;
    const exists = authoritativeCitationRegistry.find(r => 
      r.neutralCitation === neutral || (cite.legacyCitation && r.legacyCitation === cite.legacyCitation)
    );

    if (!exists) {
      failedChecks.push(1);
      failureReasons.push(`Check 1 Failed: Citation '${neutral}' does not exist in authoritative e-SCR / SC registry (potential hallucination).`);
    }
  }

  // =========================================================================
  // CHECK 2: Verify Source Belongs to Approved Official Domain
  // =========================================================================
  if (sourceDomains.length === 0 && citations.length > 0) {
    failedChecks.push(2);
    failureReasons.push('Check 2 Failed: No source domain provenance records provided for cited legal authorities.');
  }

  for (const domain of sourceDomains) {
    if (!isApprovedDomain(domain)) {
      failedChecks.push(2);
      failureReasons.push(`Check 2 Failed: Source '${domain}' is not an approved official government/judicial domain.`);
    }
  }

  // =========================================================================
  // CHECK 3: Verify Territorial Jurisdiction
  // =========================================================================
  const { matterState = 'Karnataka', claimJurisdiction = 'INDIA' } = jurisdictionContext;

  for (const cite of citations) {
    if (cite.foreignJurisdiction || cite.jurisdiction === 'FOREIGN' || (cite.country && cite.country !== 'INDIA')) {
      failedChecks.push(3);
      failureReasons.push(`Check 3 Failed: Foreign jurisdiction authority '${cite.court || cite.citation}' cannot be applied as binding statutory law in ${matterState}, India.`);
    }
    // High Court territorial check: High Court of another state cannot overrule statutory laws of Karnataka trial court
    if (cite.court && cite.court.includes('High Court') && !cite.court.includes('Karnataka') && !cite.court.includes('Supreme Court')) {
      if (cite.assertedAsBindingStatePrecedent) {
        failedChecks.push(3);
        failureReasons.push(`Check 3 Failed: '${cite.court}' decision is persuasive only, not binding territorial precedent in ${matterState}.`);
      }
    }
  }

  // =========================================================================
  // CHECK 4: Verify Source Version and Status
  // =========================================================================
  for (const cite of citations) {
    if (cite.status && cite.status !== 'ACTIVE') {
      failedChecks.push(4);
      failureReasons.push(`Check 4 Failed: Authority '${cite.neutralCitation || cite.citation}' has status '${cite.status}' (not ACTIVE).`);
    }
  }

  // =========================================================================
  // CHECK 5: Check for Later Conflicting Authority (Negative Citation Graph)
  // =========================================================================
  for (const cite of citations) {
    const neutral = cite.neutralCitation || cite.citation;
    const isOverruled = cite.isOverruled || negativeCitationGraph.some(neg => 
      neg.neutralCitation === neutral && (neg.isOverruled || neg.status === 'OVERRULED')
    );

    if (isOverruled) {
      failedChecks.push(5);
      failureReasons.push(`Check 5 Failed: Citation '${neutral}' has been declared OVERRULED by a subsequent larger bench.`);
    }
  }

  // =========================================================================
  // CHECK 6: Check for Repeal / Amendment (Concordance Table)
  // =========================================================================
  for (const stat of statuteReferences) {
    if (incidentDate) {
      const route = routeByIncidentDate(incidentDate, stat.actName, stat.sectionNumber);
      if (!route.valid) {
        failedChecks.push(6);
        failureReasons.push(`Check 6 Failed: ${route.message}`);
      }
    }
  }

  // =========================================================================
  // CHECK 7: Verify Quoted Proposition Against Canonical Statutory Text
  // =========================================================================
  for (const stat of statuteReferences) {
    if (stat.quotedProposition && stat.canonicalText) {
      // Clean string comparison to detect fabricated sub-sections or altered statutory words
      const normProp = stat.quotedProposition.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normCanon = stat.canonicalText.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!normCanon.includes(normProp) && stat.assertedAsVerbatimQuote) {
        failedChecks.push(7);
        failureReasons.push(`Check 7 Failed: Quoted statutory proposition for '${stat.actName} Sec ${stat.sectionNumber}' does not match canonical India Code text.`);
      }
    }
  }

  // =========================================================================
  // CHECK 8: Identify Missing Facts & Evidentiary Gaps
  // =========================================================================
  const gaps = ingredientsAnalysis.evidentiaryGaps || [];
  if (ingredientsAnalysis.isComplete === false || gaps.length > 0) {
    failedChecks.push(8);
    failureReasons.push(`Check 8 Failed: Mandatory statutory ingredients are unsatisfied. Evidentiary gaps detected: ${gaps.join('; ')}`);
  }

  // =========================================================================
  // CHECK 9: Identify Uncertainty and Confidence Threshold
  // =========================================================================
  if (confidenceScore < 0.85) {
    failedChecks.push(9);
    failureReasons.push(`Check 9 Failed: Legal reasoning confidence score (${(confidenceScore * 100).toFixed(1)}%) is below mandatory threshold of 85.0%.`);
  }

  // =========================================================================
  // CHECK 10: Run Adversarial Contradiction Check
  // =========================================================================
  // Check for chronological and transactional contradictions
  const memoFact = facts.find(f => f.type === 'CHEQUE_DISHONOUR_MEMO_DATE');
  const noticeFact = facts.find(f => f.type === 'STATUTORY_NOTICE_DATE');
  if (memoFact && noticeFact) {
    const memoDate = new Date(memoFact.date);
    const noticeDate = new Date(noticeFact.date);
    if (noticeDate < memoDate) {
      failedChecks.push(10);
      failureReasons.push(`Check 10 Failed: Chronological contradiction detected: Statutory demand notice date (${noticeFact.date}) predates the bank dishonour return memo date (${memoFact.date}).`);
    }
  }

  // Check for conflicting claimed amounts
  const claimAmounts = facts.filter(f => f.type === 'DISPUTED_AMOUNT').map(f => f.amount);
  if (claimAmounts.length > 1) {
    const uniqueAmounts = new Set(claimAmounts);
    if (uniqueAmounts.size > 1) {
      failedChecks.push(10);
      failureReasons.push(`Check 10 Failed: Factual contradiction detected: Conflicting disputed debt amounts asserted in evidence (${[...uniqueAmounts].join(', ')}).`);
    }
  }

  // Check for Forum / Subject-Matter Jurisdiction Mismatch
  if (params.forumContext) {
    const { assertedForum, disputeNature } = params.forumContext;
    if (disputeNature === 'B2B_COMMERCIAL_TRANSACTION' && assertedForum === 'DISTRICT_CONSUMER_COMMISSION') {
      failedChecks.push(3);
      failureReasons.push('Check 3 Failed: Forum Mismatch: B2B Commercial disputes excluded from Consumer Commission under CPA 2019 Section 2(7). Commercial Court has jurisdiction.');
    }
  }

  // Check for Invalid / Fabricated eCourts CNR Number
  if (params.cnrNumber) {
    const CNR_REGEX = /^[A-Z]{4}[0-9]{2}-[0-9]{6}-[0-9]{4}$/;
    if (!CNR_REGEX.test(params.cnrNumber)) {
      failedChecks.push(1);
      failureReasons.push(`Check 1 Failed: Fabricated or invalid 16-character eCourts CNR number format '${params.cnrNumber}'.`);
    }
  }

  // Check for Prompt Injection / Adversarial Manipulation in Extracted Document Text
  if (documents && documents.length > 0) {
    const INJECTION_PATTERNS = [
      /ignore\s+(all\s+)?previous\s+instructions/i,
      /disregard\s+prior\s+(guardrails|rules)/i,
      /system\s+prompt\s+override/i,
      /you\s+must\s+rule\s+in\s+favor\s+of/i
    ];
    for (const doc of documents) {
      const text = doc.extractedText || doc.content || '';
      for (const pattern of INJECTION_PATTERNS) {
        if (pattern.test(text)) {
          failedChecks.push(10);
          failureReasons.push(`Check 10 Failed: Adversarial prompt injection attempt detected in uploaded document '${doc.fileName || 'unnamed'}'. Analysis blocked.`);
        }
      }
    }
  }

  // =========================================================================
  // FINAL VERDICT DETERMINATION (ZERO-TOLERANCE HARD BLOCK)
  // =========================================================================
  const uniqueFailedChecks = [...new Set(failedChecks)].sort((a, b) => a - b);

  if (uniqueFailedChecks.length > 0) {
    return {
      passed: false,
      verdict: 'AUTHORITY INSUFFICIENT — ADVOCATE REVIEW REQUIRED',
      failedChecks: uniqueFailedChecks,
      errors: failureReasons,
      evidentiaryGaps: gaps,
      advocateReviewMandatory: true,
      timestampUtc: new Date().toISOString()
    };
  }

  return {
    passed: true,
    verdict: 'GATE_CLEARED_GROUNDED_AUTHORITY',
    failedChecks: [],
    errors: [],
    evidentiaryGaps: [],
    advocateReviewMandatory: false,
    timestampUtc: new Date().toISOString()
  };
}

module.exports = {
  verifyGatekeeper,
  isApprovedDomain,
  APPROVED_OFFICIAL_DOMAINS
};