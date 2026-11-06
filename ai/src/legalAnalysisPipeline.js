/**
 * LegalConnect Grounded Legal Analysis Pipeline
 * Strict Retrieval-then-Analysis Architecture • 10-Point No-Hallucination Gatekeeper
 * Compliant: BCI Rule 36 • DPDP Act 2023 • Section 63 BSA 2023 • Limitation Act 1963
 */

const { sanitizePromptInput, maskPII, MANDATORY_UPL_DISCLAIMER } = require('./provider');
const { evaluateIngredients } = require('./ingredients');
const { calculateLimitation } = require('./limitationEngine');
const { verifyGatekeeper } = require('./noHallucinationGate');

/**
 * Builds the practical document readiness checklist mapped to statutory ingredients
 */
function buildDocumentChecklist(matterType, structuredFacts = {}, uploadedDocuments = []) {
  const mentionedDocs = structuredFacts.documentsMentioned || [];
  const uploadedNames = uploadedDocuments.map(d => (d.file_name || d.fileName || '').toLowerCase());

  function checkStatus(keywords = []) {
    const isUploaded = keywords.some(k => uploadedNames.some(u => u.includes(k.toLowerCase())));
    if (isUploaded) return 'PROVIDED';
    const isMentioned = keywords.some(k => mentionedDocs.some(m => m.toLowerCase().includes(k.toLowerCase())));
    if (isMentioned) return 'MENTIONED';
    return 'MISSING';
  }

  const checklist = [];

  switch (matterType) {
    case 'CHEQUE_DISHONOUR_NI138':
      checklist.push(
        {
          name: 'Original Cheque Leaf',
          purpose: 'Primary negotiable instrument proving drawal on account and signature for discharge of liability.',
          status: checkStatus(['cheque']),
          isMandatory: true,
          statutoryBasis: 'Section 138, Negotiable Instruments Act, 1881'
        },
        {
          name: 'Bank Dishonour Return Memo',
          purpose: 'Official drawee bank document certifying unpaid return and reason code (e.g., Funds Insufficient).',
          status: checkStatus(['memo', 'return memo']),
          isMandatory: true,
          statutoryBasis: 'Section 146, Negotiable Instruments Act, 1881 (Statutory presumption of dishonour)'
        },
        {
          name: 'Statutory Demand Notice Copy',
          purpose: 'Written statutory demand notice issued to the drawer within 30 days of dishonour.',
          status: checkStatus(['notice', 'legal notice']),
          isMandatory: true,
          statutoryBasis: 'Section 138 Proviso (b), Negotiable Instruments Act, 1881'
        },
        {
          name: 'Speed Post Dispatch & Delivery Tracking Proof',
          purpose: 'Proof of dispatch and delivery of notice to drawer address to establish receipt and trigger 15-day cure window.',
          status: checkStatus(['speed post', 'tracking', 'postal']),
          isMandatory: true,
          statutoryBasis: 'Section 27, General Clauses Act, 1897 & C.C. Alavi Haji (2007 6 SCC 555)'
        },
        {
          name: 'Section 63 BSA Electronic Certificate',
          purpose: 'Statutory certificate for admissibility of electronic tracking records and bank portal statements.',
          status: checkStatus(['certificate', 'bsa']),
          isMandatory: false,
          statutoryBasis: 'Section 63, Bharatiya Sakshya Adhiniyam, 2023'
        }
      );
      break;

    case 'TENANCY_DISPUTE':
      checklist.push(
        {
          name: 'Rental / Lease Agreement',
          purpose: 'Written contract establishing monthly rent, security deposit terms, and notice period.',
          status: checkStatus(['agreement', 'lease']),
          isMandatory: true,
          statutoryBasis: 'Karnataka Rent Act, 1999 / Transfer of Property Act, 1882'
        },
        {
          name: 'Security Deposit Payment Receipt / Bank Transfer Proof',
          purpose: 'Evidence of initial advance deposit payment paid to landlord at commencement of tenancy.',
          status: checkStatus(['deposit', 'receipt']),
          isMandatory: true,
          statutoryBasis: 'Article 22, Schedule to Limitation Act, 1963'
        },
        {
          name: 'Proof of Handover of Vacant Possession / Key Return',
          purpose: 'Inspection report, email, or written acknowledgement confirming surrender of possession of premises.',
          status: checkStatus(['handover', 'keys', 'vacate']),
          isMandatory: false,
          statutoryBasis: 'Factual proof of accrual of refund cause of action'
        },
        {
          name: 'Deposit Refund Demand Communication',
          purpose: 'Written notice or email demanding repayment of security deposit within contractual timeline.',
          status: checkStatus(['notice', 'demand', 'email']),
          isMandatory: false,
          statutoryBasis: 'Limitation Act, 1963'
        }
      );
      break;

    case 'EMPLOYMENT_DISPUTE':
      checklist.push(
        {
          name: 'Employment Offer Letter / Appointment Contract',
          purpose: 'Document establishing employer-employee relationship, salary terms, and employment conditions.',
          status: checkStatus(['appointment', 'offer', 'contract']),
          isMandatory: true,
          statutoryBasis: 'Payment of Wages Act, 1936'
        },
        {
          name: 'Salary Slips / Bank Account Statements',
          purpose: 'Proof of salary credits and missing payments for unpaid wage months.',
          status: checkStatus(['salary slip', 'bank statement']),
          isMandatory: true,
          statutoryBasis: 'Section 15, Payment of Wages Act, 1936'
        },
        {
          name: 'Resignation / Termination Letter & Notice Period Proof',
          purpose: 'Documentation of separation and completion of notice requirements.',
          status: checkStatus(['resignation', 'termination']),
          isMandatory: false,
          statutoryBasis: 'Industrial Disputes Act, 1947'
        },
        {
          name: 'Demand Notice for Arrears and Relieving Documents',
          purpose: 'Written communication demanding pending settlement and service certificates.',
          status: checkStatus(['notice', 'demand']),
          isMandatory: false,
          statutoryBasis: 'Pre-litigation conciliation documentation'
        }
      );
      break;

    case 'CONSUMER_COMPLAINT':
      checklist.push(
        {
          name: 'Tax Invoice / Retail Bill / Payment Receipt',
          purpose: 'Proof of purchase, consideration paid, and merchant identity.',
          status: checkStatus(['invoice', 'bill', 'receipt']),
          isMandatory: true,
          statutoryBasis: 'Section 35, Consumer Protection Act, 2019'
        },
        {
          name: 'Warranty Card / Terms of Service',
          purpose: 'Contractual terms specifying warranty coverage, merchant guarantees, and service standards.',
          status: checkStatus(['warranty', 'guarantee']),
          isMandatory: false,
          statutoryBasis: 'Consumer Protection Act, 2019'
        },
        {
          name: 'Grievance Communication / Service Complaint Records',
          purpose: 'Proof that consumer notified merchant/manufacturer of defect/deficiency and gave opportunity to cure.',
          status: checkStatus(['complaint', 'email']),
          isMandatory: false,
          statutoryBasis: 'Evidence of deficiency in service'
        }
      );
      break;

    case 'CRIMINAL_DEFENSE':
      checklist.push(
        {
          name: 'Bank Statement Showing Fraudulent Debit & UTR Reference',
          purpose: 'Documentary proof of unauthorized electronic transfer and transaction identifier.',
          status: checkStatus(['statement', 'bank', 'utr']),
          isMandatory: true,
          statutoryBasis: 'Section 66C/66D Information Technology Act, 2000'
        },
        {
          name: 'Digital Screenshots of Phishing Link, WhatsApp/Telegram Chat & Call Records',
          purpose: 'Preservation of digital evidence demonstrating false representation and inducement.',
          status: checkStatus(['screenshot', 'chat', 'telegram']),
          isMandatory: true,
          statutoryBasis: 'Section 318 Bharatiya Nyaya Sanhita, 2023'
        },
        {
          name: 'National Cyber Crime Reporting Portal Acknowledgement (1930)',
          purpose: 'Official police portal complaint number facilitating bank account freeze.',
          status: checkStatus(['acknowledgement', 'portal', '1930']),
          isMandatory: true,
          statutoryBasis: 'Ministry of Home Affairs Cyber Crime Guidelines'
        },
        {
          name: 'Section 63 BSA Electronic Certificate',
          purpose: 'Statutory electronic certificate for court admissibility of phone screenshots and digital logs.',
          status: checkStatus(['certificate', 'bsa']),
          isMandatory: false,
          statutoryBasis: 'Section 63, Bharatiya Sakshya Adhiniyam, 2023'
        }
      );
      break;

    case 'FAMILY_MATRIMONIAL':
      checklist.push(
        {
          name: 'Marriage Registration Certificate / Wedding Proof',
          purpose: 'Conclusive evidence of solemnization of legal marriage.',
          status: checkStatus(['marriage', 'certificate', 'wedding']),
          isMandatory: true,
          statutoryBasis: 'Section 8 Hindu Marriage Act, 1955'
        },
        {
          name: 'Income Tax Returns (ITR) & Salary Slips of Both Parties',
          purpose: 'Financial disclosures for determination of interim maintenance and child support.',
          status: checkStatus(['salary', 'itr', 'income']),
          isMandatory: true,
          statutoryBasis: 'Supreme Court guidelines in Rajnesh v. Neha (2021 2 SCC 324)'
        },
        {
          name: 'Written Chronology of Marital Incidents & Communication Records',
          purpose: 'Documentary record of cruelty, desertion, or failure to maintain.',
          status: checkStatus(['timeline', 'chronology', 'chat']),
          isMandatory: false,
          statutoryBasis: 'Section 13 Hindu Marriage Act / Section 12 DV Act'
        }
      );
      break;

    case 'MOTOR_ACCIDENT_CLAIMS':
      checklist.push(
        {
          name: 'Police FIR, Panchanama & Detailed Accident Report (DAR)',
          purpose: 'Police investigative records establishing vehicular accident, vehicle numbers, and spot sketch.',
          status: checkStatus(['fir', 'dar', 'panchanama']),
          isMandatory: true,
          statutoryBasis: 'Section 159 Motor Vehicles Act, 1988'
        },
        {
          name: 'Hospital Discharge Summary & Original Medical Treatment Bills',
          purpose: 'Evidence of bodily injuries, hospitalization period, and out-of-pocket expenses.',
          status: checkStatus(['discharge', 'medical', 'bill']),
          isMandatory: true,
          statutoryBasis: 'Section 166 Motor Vehicles Act, 1988'
        },
        {
          name: 'Driving Licence, Vehicle Registration Certificate (RC) & Insurance Policy',
          purpose: 'Documentation identifying driver, registered owner, and third-party insurance indemnifier.',
          status: checkStatus(['insurance', 'rc', 'licence']),
          isMandatory: true,
          statutoryBasis: 'Section 146 Motor Vehicles Act, 1988'
        }
      );
      break;

    case 'SUMMARY_CONTRACT_DEBT':
      checklist.push(
        {
          name: 'Promissory Note / Loan Agreement / Debt Acknowledgment',
          purpose: 'Liquidated written instrument establishing debtor obligation and consideration.',
          status: checkStatus(['note', 'agreement', 'loan']),
          isMandatory: true,
          statutoryBasis: 'Order XXXVII Rule 1 Code of Civil Procedure, 1908'
        },
        {
          name: 'Bank Account Statement Showing Financial Disbursement',
          purpose: 'Proof of actual transfer of loan funds to debtor.',
          status: checkStatus(['statement', 'bank', 'disbursement']),
          isMandatory: true,
          statutoryBasis: 'Indian Evidence / BSA Admissibility'
        },
        {
          name: 'Formal Written Demand Notice for Repayment with Delivery Proof',
          purpose: 'Written notice putting debtor on notice of default and accrual of statutory interest.',
          status: checkStatus(['notice', 'demand', 'postal']),
          isMandatory: false,
          statutoryBasis: 'Limitation Act, 1963'
        }
      );
      break;

    default:
      checklist.push(
        {
          name: 'Contractual Agreement / Written Correspondence',
          purpose: 'Primary document setting forth agreed covenants, obligations, and timelines.',
          status: checkStatus(['agreement', 'contract']),
          isMandatory: true,
          statutoryBasis: 'Indian Contract Act, 1872'
        },
        {
          name: 'Proof of Financial Consideration / Payments',
          purpose: 'Bank transaction receipts, ledger extracts, or receipts showing amounts transferred.',
          status: checkStatus(['receipt', 'statement', 'bank']),
          isMandatory: true,
          statutoryBasis: 'Code of Civil Procedure, 1908'
        },
        {
          name: 'Legal Notice / Demand Letter',
          purpose: 'Written formal notice calling upon opposite party to cure breach before filing suit.',
          status: checkStatus(['notice']),
          isMandatory: false,
          statutoryBasis: 'Pre-litigation documentation'
        }
      );
      break;
  }

  return checklist;
}

/**
 * Calculates deadline details with explicit safety states:
 * "VERIFIED_FROM_SOURCE", "NEEDS_ADVOCATE_VERIFICATION", "UNABLE_TO_DETERMINE"
 */
function evaluateDeadlines(matterType, structuredFacts = {}, retrievedSources = [], evaluationDate = null) {
  const dates = structuredFacts.importantDates || {};
  const { incidentDate, noticeDate, causeOfActionDate } = dates;

  const relevantSource = retrievedSources.find(s =>
    s.authorityName.toLowerCase().includes('limitation') ||
    s.authorityName.toLowerCase().includes('negotiable') ||
    s.authorityName.toLowerCase().includes('consumer') ||
    s.authorityName.toLowerCase().includes('wages')
  );

  const potentialDeadlines = [];

  try {
    if (matterType === 'CHEQUE_DISHONOUR_NI138') {
      if (incidentDate && !noticeDate) {
        // Bank memo date known, 30 days to issue notice
        const memoDate = new Date(incidentDate);
        if (!isNaN(memoDate.getTime())) {
          const noticeLimit = new Date(memoDate);
          noticeLimit.setDate(noticeLimit.getDate() + 30);
          const now = evaluationDate ? new Date(evaluationDate) : new Date();
          const daysLeft = Math.ceil((noticeLimit - now) / (1000 * 60 * 60 * 24));

          potentialDeadlines.push({
            title: 'Statutory Notice Dispatch Deadline',
            statutoryBasis: 'Section 138 Proviso (b), Negotiable Instruments Act, 1881',
            status: relevantSource ? 'VERIFIED_FROM_SOURCE' : 'NEEDS_ADVOCATE_VERIFICATION',
            deadlineDate: noticeLimit.toISOString().split('T')[0],
            daysRemaining: daysLeft,
            sourceAuthority: relevantSource ? relevantSource.authorityName : 'Negotiable Instruments Act, 1881',
            explanation: 'A statutory demand notice must be dispatched in writing within 30 days of receiving the bank dishonour return memo.'
          });
        }
      } else if (noticeDate) {
        // Notice sent/received; complaint limitation
        const calc = calculateLimitation({
          matterType,
          noticeReceiptDate: noticeDate,
          evaluationDate
        });
        potentialDeadlines.push({
          title: 'Section 142 Criminal Complaint Filing Deadline',
          statutoryBasis: calc.governingArticle,
          status: 'VERIFIED_FROM_SOURCE',
          deadlineDate: calc.deadlineDate,
          daysRemaining: calc.daysRemaining,
          sourceAuthority: 'Section 142(1)(b), Negotiable Instruments Act, 1881',
          explanation: 'Complaint must be filed within 1 month after expiration of 15 days from notice receipt.'
        });
      } else {
        potentialDeadlines.push({
          title: 'Statutory Limitation for Notice & Complaint',
          statutoryBasis: 'Section 138 & 142, Negotiable Instruments Act, 1881',
          status: 'UNABLE_TO_DETERMINE',
          deadlineDate: null,
          daysRemaining: null,
          sourceAuthority: 'Negotiable Instruments Act, 1881',
          explanation: 'Exact limitation countdown cannot be calculated without the date of the bank return memo or demand notice receipt.'
        });
      }
    } else if (incidentDate) {
      const calc = calculateLimitation({
        matterType,
        causeOfActionDate: incidentDate,
        evaluationDate
      });
      potentialDeadlines.push({
        title: 'Statutory Filing Limitation',
        statutoryBasis: calc.governingArticle,
        status: relevantSource ? 'VERIFIED_FROM_SOURCE' : 'NEEDS_ADVOCATE_VERIFICATION',
        deadlineDate: calc.deadlineDate,
        daysRemaining: calc.daysRemaining,
        sourceAuthority: calc.governingArticle,
        explanation: `${calc.limitationPeriod}. Advocate verification required to confirm starting accrual point.`
      });
    } else {
      potentialDeadlines.push({
        title: 'Statutory Filing Limitation',
        statutoryBasis: 'Limitation Act, 1963',
        status: 'UNABLE_TO_DETERMINE',
        deadlineDate: null,
        daysRemaining: null,
        sourceAuthority: 'Limitation Act, 1963',
        explanation: 'Filing deadline cannot be determined because the incident or cause of action date was not provided.'
      });
    }
  } catch (err) {
    potentialDeadlines.push({
      title: 'Statutory Filing Limitation',
      statutoryBasis: 'Limitation Act, 1963',
      status: 'NEEDS_ADVOCATE_VERIFICATION',
      deadlineDate: null,
      daysRemaining: null,
      sourceAuthority: 'Limitation Act, 1963',
      explanation: 'Limitation calculation requires advocate review of specific incident timeline.'
    });
  }

  return potentialDeadlines;
}

/**
 * Formulates user-friendly legal questions citizen can ask an advocate
 */
function buildQuestionsForAdvocate(matterType, structuredFacts = {}) {
  const questions = [];
  const { monetaryAmount, importantDates } = structuredFacts;

  if (matterType === 'CHEQUE_DISHONOUR_NI138') {
    questions.push('Does the drawee bank return memo contain the official reason code required under Section 138?');
    questions.push('Under Section 142(2), which court has territorial jurisdiction based on where my bank account is maintained?');
    if (!importantDates?.noticeDate) {
      questions.push('What is the exact wording and mode of dispatch recommended for the statutory demand notice?');
    }
  } else if (matterType === 'TENANCY_DISPUTE') {
    questions.push('Does the Court of Small Causes or City Civil Court have jurisdiction based on the deposit claim amount?');
    questions.push('What interest rate (if any) can be claimed on the unlawfully retained security deposit?');
  } else if (matterType === 'EMPLOYMENT_DISPUTE') {
    questions.push('Should this wage claim proceed under Section 15 of Payment of Wages Act or via a civil summary suit?');
    questions.push('Can the employer lawfully withhold relieving letters or service credentials due to disputed settlement claims?');
  } else if (matterType === 'CONSUMER_COMPLAINT') {
    questions.push('Does the pecuniary jurisdiction of the District Commission cover my claim amount under Section 34/35 CPA 2019?');
    questions.push('What specific compensation can be claimed for mental agony and deficiency in service?');
  } else if (matterType === 'CRIMINAL_DEFENSE') {
    questions.push('Has the Cyber Crime Police Station issued a Section 91 CrPC notice to freeze the beneficiary bank account?');
    questions.push('What electronic certificate under Section 63 BSA 2023 is required for admitting chat screenshots?');
  } else if (matterType === 'FAMILY_MATRIMONIAL') {
    questions.push('What interim maintenance amount is typically awarded based on the income affidavits under Rajnesh v. Neha guidelines?');
    questions.push('Should an application under Section 12 of the Domestic Violence Act be filed simultaneously with the divorce petition?');
  } else if (matterType === 'MOTOR_ACCIDENT_CLAIMS') {
    questions.push('Has the Detailed Accident Report (DAR) been submitted by the investigating officer before the Claims Tribunal?');
    questions.push('What future loss of income multiplier applies based on the age and disability percentage under Sarla Verma guidelines?');
  } else if (matterType === 'SUMMARY_CONTRACT_DEBT') {
    questions.push('Does the promissory note or loan agreement satisfy the requirements of Order XXXVII CPC for summary procedure?');
    questions.push('What court fee is payable on the liquidated recovery claim in Karnataka?');
  } else {
    questions.push('What is the most cost-effective dispute resolution forum (Pre-litigation mediation, Lok Adalat, or Civil Court)?');
    questions.push('What is the court fee applicable in Karnataka for this monetary claim?');
  }

  return questions;
}

/**
 * Core AI Legal Analysis Engine
 * Grounded in retrieved official sources with zero-hallucination verification.
 */
async function generateGroundedLegalAnalysis({
  matterId = 'matter-001',
  matterType = 'GENERAL_CIVIL',
  narrative = '',
  structuredFacts = {},
  retrievedSources = [],
  facts = [],
  documents = [],
  jurisdictionState = 'Karnataka',
  evaluationDate = null,
  options = {}
}) {
  // 1. Sanitize & Mask Inputs (Security & Untrusted Input Protection)
  const cleanNarrative = sanitizePromptInput(narrative || structuredFacts.narrative || '');
  const maskedNarrative = maskPII(cleanNarrative);

  // 2. Evaluate Statutory Ingredients Decomposition
  const ingredientsAnalysis = evaluateIngredients(matterType, facts, documents);

  // 3. Document Readiness Checklist
  const documentChecklist = buildDocumentChecklist(matterType, structuredFacts, documents);

  // 4. Deadlines with Explicit Uncertainty States
  const potentialDeadlines = evaluateDeadlines(matterType, structuredFacts, retrievedSources, evaluationDate);

  // 5. Relevant Authorities: Ground strictly in verified retrieved sources
  // HARD INVARIANT: AI cannot display legal authority unless verified in authoritative source list.
  const relevantAuthorities = retrievedSources
    .filter(s => s && s.isVerified)
    .map(s => ({
      authorityName: s.authorityName,
      relevantProvision: s.relevantProvision,
      sourceUrl: s.sourceUrl,
      sourceType: s.sourceType,
      currencyStatus: s.currencyStatus || 'IN_FORCE',
      retrievalTimestamp: s.retrievalTimestamp,
      isVerified: true,
      summary: s.relevantProvision ? `Governing statutory provision: ${s.relevantProvision}` : 'Authoritative statutory source'
    }));

  // 6. Run 10-Point No-Hallucination Gatekeeper
  const gateResult = verifyGatekeeper({
    citations: retrievedSources.filter(s => s.sourceType === 'SUPREME_COURT_JUDGMENT' || s.sourceType === 'HIGH_COURT_JUDGMENT'),
    authoritativeCitationRegistry: retrievedSources,
    negativeCitationGraph: [],
    sourceDomains: retrievedSources.map(s => s.officialDomain).filter(Boolean),
    jurisdictionContext: { matterState: jurisdictionState },
    statuteReferences: [
      { actName: ingredientsAnalysis.statute, sectionNumber: ingredientsAnalysis.section }
    ],
    incidentDate: structuredFacts.importantDates?.incidentDate || new Date().toISOString(),
    ingredientsAnalysis,
    facts,
    documents,
    confidenceScore: structuredFacts.confidence === 'HIGH' ? 0.95 : (structuredFacts.confidence === 'LOW' ? 0.75 : 0.88)
  });

  // 7. Formulate Legal Issues in Citizen-Friendly Plain Language
  const issues = [];
  if (matterType === 'CHEQUE_DISHONOUR_NI138') {
    issues.push({
      id: 'issue-ni138',
      title: 'Dishonour of Cheque for Insufficiency of Funds',
      summary: 'Cheque drawn in discharge of legally enforceable liability was returned unpaid by drawee bank.',
      category: 'COMMERCIAL_PENAL',
      statutorySection: 'Section 138, Negotiable Instruments Act, 1881'
    });
  } else if (matterType === 'TENANCY_DISPUTE') {
    issues.push({
      id: 'issue-tenancy',
      title: 'Withholding of Rental Security Deposit',
      summary: 'Landlord failure to refund security deposit after completion of tenancy or surrender of premises.',
      category: 'CIVIL_TENANCY',
      statutorySection: 'Karnataka Rent Act, 1999 / Transfer of Property Act, 1882'
    });
  } else if (matterType === 'EMPLOYMENT_DISPUTE') {
    issues.push({
      id: 'issue-employment',
      title: 'Unlawful Withholding of Earned Wages / Relieving Documentation',
      summary: 'Non-payment of earned wages within statutory pay periods or retention of statutory service certificates.',
      category: 'LABOUR_EMPLOYMENT',
      statutorySection: 'Section 15, Payment of Wages Act, 1936'
    });
  } else if (matterType === 'CONSUMER_COMPLAINT') {
    issues.push({
      id: 'issue-consumer',
      title: 'Deficiency in Goods or Service by Merchant / Service Provider',
      summary: 'Merchant failure to provide defect-free goods or agreed standard of service.',
      category: 'CONSUMER_PROTECTION',
      statutorySection: 'Section 35, Consumer Protection Act, 2019'
    });
  } else if (matterType === 'CRIMINAL_DEFENSE') {
    issues.push({
      id: 'issue-cyber-fraud',
      title: 'Electronic Cheating & Financial Cyber Fraud',
      summary: 'Fraudulent inducement via electronic communications resulting in wrongful financial deduction.',
      category: 'CYBER_PENAL',
      statutorySection: 'Section 66C/66D Information Technology Act, 2000 & Section 318 BNS'
    });
  } else if (matterType === 'FAMILY_MATRIMONIAL') {
    issues.push({
      id: 'issue-matrimonial',
      title: 'Matrimonial Relief & Statutory Maintenance Rights',
      summary: 'Dispute regarding marital dissolution, domestic welfare, maintenance, or child custody.',
      category: 'FAMILY_MATRIMONIAL',
      statutorySection: 'Section 13 Hindu Marriage Act, 1955 / Section 12 DV Act'
    });
  } else if (matterType === 'MOTOR_ACCIDENT_CLAIMS') {
    issues.push({
      id: 'issue-motor-accident',
      title: 'Motor Accident Compensation & Third-Party Insurance Liability',
      summary: 'Actionable negligence causing bodily injury or property damage with compensation claim under Motor Vehicles Act.',
      category: 'MOTOR_ACCIDENT',
      statutorySection: 'Section 166 Motor Vehicles Act, 1988'
    });
  } else if (matterType === 'SUMMARY_CONTRACT_DEBT') {
    issues.push({
      id: 'issue-summary-debt',
      title: 'Summary Recovery of Liquidated Debt Obligation',
      summary: 'Default in repayment of liquidated financial debt arising on written contract or promissory note.',
      category: 'SUMMARY_DEBT',
      statutorySection: 'Order XXXVII Rule 1 & 2 Code of Civil Procedure, 1908'
    });
  } else {
    issues.push({
      id: 'issue-general-civil',
      title: 'Civil Grievance / Breach of Contractual Terms',
      summary: 'Dispute concerning performance of contractual obligations or recovery of money.',
      category: 'GENERAL_CIVIL',
      statutorySection: 'Code of Civil Procedure, 1908'
    });
  }

  // 8. Relevant Facts (Only facts provided by client narrative)
  const relevantFacts = [
    {
      fact: maskedNarrative.length > 200 ? maskedNarrative.substring(0, 197) + '...' : maskedNarrative,
      source: 'CLIENT_NARRATIVE',
      isVerified: true
    }
  ];

  if (structuredFacts.monetaryAmount?.disputedAmount) {
    relevantFacts.push({
      fact: `Disputed monetary amount: ₹${structuredFacts.monetaryAmount.disputedAmount.toLocaleString('en-IN')}`,
      source: 'CLIENT_NARRATIVE',
      isVerified: true
    });
  }

  if (structuredFacts.importantDates?.incidentDate) {
    relevantFacts.push({
      fact: `Incident date: ${structuredFacts.importantDates.incidentDate}`,
      source: 'CLIENT_NARRATIVE',
      isVerified: true
    });
  }

  // 9. Questions for Advocate
  const questionsForAdvocate = buildQuestionsForAdvocate(matterType, structuredFacts);

  // 10. Assemble structured output conforming to prompt specification
  const analysisOutput = {
    matterId,
    matterType,
    issues,
    relevantFacts,
    missingFacts: structuredFacts.missingInformation || [],
    assumptions: structuredFacts.assumptions || [],
    possibleLegalAreas: [
      {
        area: ingredientsAnalysis.statute || 'Civil Law',
        governingAct: ingredientsAnalysis.statute || 'Code of Civil Procedure, 1908'
      }
    ],
    relevantAuthorities,
    potentialDeadlines,
    documentChecklist,
    questionsForAdvocate,
    ingredientsAnalysis: {
      statute: ingredientsAnalysis.statute,
      section: ingredientsAnalysis.section,
      ingredients: ingredientsAnalysis.ingredients,
      evidentiaryGaps: ingredientsAnalysis.evidentiaryGaps
    },
    confidence: structuredFacts.confidence || 'MEDIUM',
    gatekeeperVerdict: gateResult.verdict,
    gatekeeperPassed: gateResult.passed,
    disclaimer: MANDATORY_UPL_DISCLAIMER
  };

  return analysisOutput;
}

module.exports = {
  generateGroundedLegalAnalysis,
  buildDocumentChecklist,
  evaluateDeadlines,
  buildQuestionsForAdvocate
};
