/**
 * LegalConnect Structured Intake & Clarifying Questions Engine
 * Multilingual (Kannada, Hindi, English) • DPDP Act 2023 Compliant
 * Strict safety: Only populates facts supported by narrative; unknown values remain null.
 */

const { sanitizePromptInput } = require('./provider');

// Approved matter types & issue categories
const MATTER_CATEGORIES = {
  CHEQUE_DISHONOUR_NI138: {
    category: 'CHEQUE_DISHONOUR',
    relationship: 'Drawer and Payee',
    governingStatutes: ['Negotiable Instruments Act, 1881 (Section 138/142)'],
    recommendedCourts: ['Court of Judicial Magistrate First Class / Metropolitan Magistrate, Bengaluru']
  },
  TENANCY_DISPUTE: {
    category: 'TENANCY',
    relationship: 'Landlord and Tenant',
    governingStatutes: ['Karnataka Rent Act, 1999', 'Transfer of Property Act, 1882'],
    recommendedCourts: ['Court of Small Causes, Bengaluru']
  },
  EMPLOYMENT_DISPUTE: {
    category: 'EMPLOYMENT',
    relationship: 'Employer and Employee',
    governingStatutes: ['Payment of Wages Act, 1936', 'Industrial Disputes Act, 1947'],
    recommendedCourts: ['Labour Court / Authority under Payment of Wages Act, Bengaluru']
  },
  CONSUMER_COMPLAINT: {
    category: 'CONSUMER',
    relationship: 'Merchant and Consumer',
    governingStatutes: ['Consumer Protection Act, 2019 (Section 35)'],
    recommendedCourts: ['District Consumer Disputes Redressal Commission, Bengaluru Urban']
  },
  COMMERCIAL_DISPUTE: {
    category: 'COMMERCIAL',
    relationship: 'Commercial Contracting Parties',
    governingStatutes: ['Commercial Courts Act, 2015', 'Indian Contract Act, 1872'],
    recommendedCourts: ['Dedicated Commercial Court, Bengaluru']
  },
  SUMMARY_CONTRACT_DEBT: {
    category: 'DEBT_RECOVERY',
    relationship: 'Creditor and Debtor',
    governingStatutes: ['Code of Civil Procedure, 1908 (Order XXXVII)'],
    recommendedCourts: ['City Civil Court, Bengaluru']
  },
  GENERAL_CIVIL: {
    category: 'GENERAL_CIVIL',
    relationship: null,
    governingStatutes: ['Code of Civil Procedure, 1908'],
    recommendedCourts: ['City Civil Court, Bengaluru']
  }
};

/**
 * Parses monetary amount from text (e.g. ₹50,000, Rs. 1.5 Lakh, 25000)
 */
function extractMonetaryAmounts(text) {
  if (!text) return { disputedAmount: null, claimedAmount: null, currency: 'INR' };

  // Match expressions like ₹ 50,000 | Rs. 2,00,000 | 50000 rupees | 2.5 lakh
  const lakhMatch = text.match(/(?:(?:rs\.?|inr|₹)\s*)?([0-9]+(?:\.[0-9]+)?)\s*(?:lakh|lac)s?/i);
  if (lakhMatch) {
    const val = parseFloat(lakhMatch[1]) * 100000;
    return { disputedAmount: val, claimedAmount: val, currency: 'INR' };
  }

  const croreMatch = text.match(/(?:(?:rs\.?|inr|₹)\s*)?([0-9]+(?:\.[0-9]+)?)\s*crores?/i);
  if (croreMatch) {
    const val = parseFloat(croreMatch[1]) * 10000000;
    return { disputedAmount: val, claimedAmount: val, currency: 'INR' };
  }

  const standardMatch = text.match(/(?:(?:rs\.?|inr|₹)\s*|amount\s*(?:of)?\s*)([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{2})?|[0-9]{3,8})/i);
  if (standardMatch) {
    const cleanNum = standardMatch[1].replace(/,/g, '');
    const val = parseFloat(cleanNum);
    if (!isNaN(val) && val > 0) {
      return { disputedAmount: val, claimedAmount: val, currency: 'INR' };
    }
  }

  const trailingRupeesMatch = text.match(/([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]{3,8})\s*(?:rupees|\/-)/i);
  if (trailingRupeesMatch) {
    const cleanNum = trailingRupeesMatch[1].replace(/,/g, '');
    const val = parseFloat(cleanNum);
    if (!isNaN(val) && val > 0) {
      return { disputedAmount: val, claimedAmount: val, currency: 'INR' };
    }
  }

  return { disputedAmount: null, claimedAmount: null, currency: 'INR' };
}

/**
 * Extracts date patterns from text (YYYY-MM-DD, DD/MM/YYYY, or Month DD, YYYY)
 */
function extractDates(text) {
  const dates = {
    incidentDate: null,
    transactionDate: null,
    noticeDate: null,
    paymentDate: null,
    deadlineDate: null,
    causeOfActionDate: null
  };

  if (!text) return dates;

  // ISO format: YYYY-MM-DD
  const isoMatch = text.match(/\b(20[12][0-9]-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01]))\b/);
  // Indian format: DD/MM/YYYY or DD-MM-YYYY
  const inMatch = text.match(/\b([0-3]?[0-9][\/\-](?:0?[1-9]|1[0-2])[\/\-](?:20[12][0-9]))\b/);

  let foundDate = null;
  if (isoMatch) {
    foundDate = isoMatch[1];
  } else if (inMatch) {
    const parts = inMatch[1].split(/[\/\-]/);
    const day = parts[0].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[2];
    foundDate = `${year}-${month}-${day}`;
  }

  if (foundDate) {
    const lower = text.toLowerCase();
    if (lower.includes('notice') && (lower.includes('sent') || lower.includes('received') || lower.includes('issued'))) {
      dates.noticeDate = foundDate;
    } else if (lower.includes('cheque') && (lower.includes('bounced') || lower.includes('return') || lower.includes('dishonour'))) {
      dates.incidentDate = foundDate;
      dates.causeOfActionDate = foundDate;
    } else if (lower.includes('vacate') || lower.includes('evict') || lower.includes('fired') || lower.includes('terminated')) {
      dates.incidentDate = foundDate;
    } else {
      dates.incidentDate = foundDate;
    }
  }

  return dates;
}

/**
 * Extracts documents mentioned in grievance text
 */
function extractDocumentsMentioned(text) {
  const docs = [];
  const lower = text.toLowerCase();

  const docKeywords = [
    { name: 'Cheque Leaf', patterns: ['cheque', 'check', 'ಚೆಕ್', 'चेक'] },
    { name: 'Bank Return Memo', patterns: ['return memo', 'dishonour memo', 'memo', 'ಬ್ಯಾಂಕ್ ಮೆಮೊ', 'रिटर्न मेमो'] },
    { name: 'Statutory Demand Notice', patterns: ['legal notice', 'demand notice', 'statutory notice', 'ಕಾನೂನು ನೋಟಿಸ್', 'लीगल नोटिस'] },
    { name: 'Postal Dispatch Receipt / Tracking', patterns: ['speed post', 'postal receipt', 'tracking', 'registered post', 'ಅಂಚೆ ರಶೀದಿ', 'स्पीड पोस्ट'] },
    { name: 'Rental / Lease Agreement', patterns: ['rental agreement', 'lease agreement', 'rent agreement', 'lease deed', 'ಬಾಡಿಗೆ ಒಪ್ಪಂದ', 'किरायानामा', 'एग्रीमेंट'] },
    { name: 'Security Deposit Receipt', patterns: ['deposit receipt', 'security deposit', 'advance payment receipt', 'ಮುಂಗಡ ರಶೀದಿ'] },
    { name: 'Appointment Letter / Employment Contract', patterns: ['appointment letter', 'offer letter', 'employment contract', 'ನೇಮಕಾತಿ ಪತ್ರ', 'अपॉइंटमेंट लेटर'] },
    { name: 'Salary Slips / Bank Statement', patterns: ['salary slip', 'pay slip', 'bank statement', 'ವೇತನ ಚೀಟಿ', 'सैलरी स्लिप'] },
    { name: 'Purchase Invoice / Receipt', patterns: ['invoice', 'bill', 'receipt', 'ಖರೀದಿ ಬಿಲ್', 'बिल', 'रसीद'] },
    { name: 'Warranty Card / Guarantee', patterns: ['warranty', 'guarantee', 'ಖಾತರಿ ಕಾರ್ಡ್', 'वारंटी'] }
  ];

  for (const item of docKeywords) {
    if (item.patterns.some(p => lower.includes(p))) {
      docs.push(item.name);
    }
  }

  return docs;
}

/**
 * Extracts mentioned actions already taken
 */
function extractActionsTaken(text) {
  const actions = [];
  const lower = text.toLowerCase();

  if (lower.includes('sent notice') || lower.includes('issued notice') || lower.includes('sent a legal notice')) {
    actions.push('Issued written statutory demand notice');
  }
  if (lower.includes('police') || lower.includes('complaint at police') || lower.includes('fir')) {
    actions.push('Approached police station / lodged grievance');
  }
  if (lower.includes('emailed') || lower.includes('written request') || lower.includes('multiple emails')) {
    actions.push('Communicated demands via email/written correspondence');
  }
  if (lower.includes('vacated') || lower.includes('handed over keys') || lower.includes('surrendered possession')) {
    actions.push('Handed over vacant possession of leased premises');
  }
  if (lower.includes('resigned') || lower.includes('served notice period')) {
    actions.push('Served contractual employment notice period');
  }

  return actions;
}

/**
 * Extracts court or forum mentioned by user
 */
function extractCourtMentioned(text) {
  const lower = text.toLowerCase();
  if (lower.includes('high court')) return 'High Court of Karnataka';
  if (lower.includes('supreme court')) return 'Supreme Court of India';
  if (lower.includes('consumer court') || lower.includes('consumer forum') || lower.includes('consumer commission')) return 'District Consumer Disputes Redressal Commission';
  if (lower.includes('labour court') || lower.includes('labor court')) return 'Labour Court Bengaluru';
  if (lower.includes('small causes')) return 'Court of Small Causes Bengaluru';
  if (lower.includes('city civil court') || lower.includes('civil court')) return 'City Civil Court Bengaluru';
  if (lower.includes('magistrate') || lower.includes('jmfc') || lower.includes('mm court')) return 'Court of Judicial Magistrate First Class';
  return null;
}

/**
 * Extracts structured facts strictly based on narrative
 */
function extractStructuredFacts(narrativeText, language = 'en', options = {}) {
  // 1. Sanitize text against prompt injection patterns
  const cleanNarrative = sanitizePromptInput(narrativeText || '');
  const lower = cleanNarrative.toLowerCase();

  // 2. Classify Matter Type & Category
  let matterType = 'GENERAL_CIVIL';

  const hasKannadaRent = /ಬಾಡಿಗೆ|ಮನೆ|ಖಾಲಿ|ಮುಂಗಡ|ಲೀಸ್/.test(cleanNarrative);
  const hasKannadaSalary = (/ಸಂಬಳ|ವೇತನ|ಕೆಲಸ|ಬಾಕಿ/.test(cleanNarrative)) || (/ಮಾಲೀಕರು/.test(cleanNarrative) && !hasKannadaRent);
  const hasKannadaCheque = /ಚೆಕ್|ಬೌನ್ಸ್|ಅಮಾನ್ಯ|ಖಾತೆ/.test(cleanNarrative);

  const hasHindiRent = /किराया|मकान|खाली|डिपॉजिट|मकान मालिक/.test(cleanNarrative);
  const hasHindiSalary = (/वेतन|सैलरी|नौकरी|नियोक्ता|बकाया/.test(cleanNarrative)) || (/मालिक/.test(cleanNarrative) && !hasHindiRent);
  const hasHindiCheque = /चेक|बाउंस|अनादर|खाता/.test(cleanNarrative);

  const hasRent = lower.includes('rent') || lower.includes('landlord') || lower.includes('tenant') || lower.includes('eviction') || lower.includes('deposit');
  const hasSalary = (lower.includes('salary') || lower.includes('unpaid') || lower.includes('wages') || lower.includes('relieving letter') || lower.includes('employment')) && !hasRent;
  const hasCheque = lower.includes('cheque') || lower.includes('dishonour') || lower.includes('bounce') || lower.includes('138');
  const hasConsumer = lower.includes('defective') || lower.includes('refund') || lower.includes('consumer') || lower.includes('warranty');
  const hasCommercial = lower.includes('commercial') || lower.includes('contract breach') || lower.includes('vendor') || lower.includes('supply agreement');

  if (hasKannadaCheque || hasHindiCheque || hasCheque) {
    matterType = 'CHEQUE_DISHONOUR_NI138';
  } else if (hasKannadaRent || hasHindiRent || hasRent) {
    matterType = 'TENANCY_DISPUTE';
  } else if (hasKannadaSalary || hasHindiSalary || hasSalary) {
    matterType = 'EMPLOYMENT_DISPUTE';
  } else if (hasConsumer) {
    matterType = 'CONSUMER_COMPLAINT';
  } else if (hasCommercial) {
    matterType = 'COMMERCIAL_DISPUTE';
  }

  // Allow explicit override if caller passed one
  if (options.matterType && MATTER_CATEGORIES[options.matterType]) {
    matterType = options.matterType;
  }

  const meta = MATTER_CATEGORIES[matterType] || MATTER_CATEGORIES.GENERAL_CIVIL;

  // 3. Extract Parties
  const parties = [
    {
      role: 'Complainant / Litigant',
      name: options.userName || 'Primary Seeker',
      contact: options.userContact || null
    }
  ];

  // Attempt to extract opposite party entity name if named
  let respondentName = null;
  const oppPartyMatch = cleanNarrative.match(/(?:against|from|landlord|employer|company|drawer|opposite party|merchant)\s+([A-Z][a-zA-Z0-9\s.,&]{2,30}?)(?=[,.\n]|\s+for|\s+who|\s+did|\s+refused)/);
  if (oppPartyMatch) {
    respondentName = oppPartyMatch[1].trim();
  }

  parties.push({
    role: 'Respondent / Opposite Party',
    name: respondentName || 'Opposite Party (Unspecified in Narrative)',
    contact: null
  });

  // 4. Extract Dates & Amounts
  const importantDates = extractDates(cleanNarrative);
  const monetaryAmount = extractMonetaryAmounts(cleanNarrative);
  const documentsMentioned = extractDocumentsMentioned(cleanNarrative);
  const actionsAlreadyTaken = extractActionsTaken(cleanNarrative);
  const courtMentioned = extractCourtMentioned(cleanNarrative);

  // 5. Detect Missing Information & Assumptions
  const missingInformation = [];
  const assumptions = [];

  if (!respondentName) {
    missingInformation.push('Full legal name and address of opposite party');
    assumptions.push('Opposite party name is not yet specified; placeholder used.');
  }

  if (!monetaryAmount.disputedAmount && matterType !== 'GENERAL_CIVIL') {
    missingInformation.push('Exact monetary amount in dispute');
  }

  if (matterType === 'CHEQUE_DISHONOUR_NI138') {
    if (!importantDates.incidentDate && !importantDates.causeOfActionDate) {
      missingInformation.push('Date of cheque return memo from drawee bank');
    }
    if (!importantDates.noticeDate) {
      missingInformation.push('Date of statutory demand notice dispatch and delivery receipt');
    }
    if (!documentsMentioned.includes('Bank Return Memo')) {
      missingInformation.push('Bank return memo with official dishonour reason');
    }
  } else if (matterType === 'TENANCY_DISPUTE') {
    if (!documentsMentioned.includes('Rental / Lease Agreement')) {
      missingInformation.push('Copy of executed rental/lease agreement');
    }
    if (!importantDates.incidentDate) {
      missingInformation.push('Exact date when premises was vacated or deposit refund demanded');
    }
  } else if (matterType === 'EMPLOYMENT_DISPUTE') {
    if (!documentsMentioned.includes('Appointment Letter / Employment Contract')) {
      missingInformation.push('Appointment letter or proof of employment');
    }
    if (!importantDates.incidentDate) {
      missingInformation.push('Period of unpaid wages or last working day');
    }
  } else if (matterType === 'CONSUMER_COMPLAINT') {
    if (!documentsMentioned.includes('Purchase Invoice / Receipt')) {
      missingInformation.push('Purchase invoice, order ID, or payment receipt');
    }
  }

  // Calculate confidence score
  let confidence = 'MEDIUM';
  if (missingInformation.length >= 3) {
    confidence = 'LOW';
  } else if (missingInformation.length === 0 && (monetaryAmount.disputedAmount || importantDates.incidentDate)) {
    confidence = 'HIGH';
  }

  return {
    narrative: cleanNarrative,
    issueCategory: meta.category,
    matterType,
    parties,
    relationshipBetweenParties: meta.relationship,
    importantDates,
    jurisdictionState: options.jurisdictionState || 'Karnataka',
    jurisdictionDistrict: options.jurisdictionDistrict || 'Bengaluru Urban',
    courtMentioned,
    monetaryAmount,
    documentsMentioned,
    witnessesMentioned: [],
    actionsAlreadyTaken,
    desiredAssistance: cleanNarrative.length > 50 ? 'Legal issue analysis and statutory guidance' : null,
    missingInformation,
    assumptions,
    confidence,
    governingStatutes: meta.governingStatutes,
    recommendedCourts: meta.recommendedCourts
  };
}

/**
 * Generates max 2-3 high-value, plain-language clarifying questions
 */
function generateClarifyingQuestions(structuredFacts, language = 'en') {
  const questions = [];
  const { matterType, missingInformation, importantDates, monetaryAmount, documentsMentioned } = structuredFacts;

  if (matterType === 'CHEQUE_DISHONOUR_NI138') {
    if (!importantDates.incidentDate && missingInformation.some(m => m.includes('return memo'))) {
      questions.push({
        id: 'q_memo_date',
        targetField: 'importantDates.incidentDate',
        question: language === 'kn'
          ? 'ಬ್ಯಾಂಕ್ ನಿಮ್ಮ ಚೆಕ್ ಅನ್ನು ಯಾವಾಗ ಅಮಾನ್ಯಗೊಳಿಸಿತು (ರಿಟರ್ನ್ ಮೆಮೊ ದಿನಾಂಕ)?'
          : (language === 'hi'
            ? 'बैंक ने आपका चेक किस तारीख को लौटाया (रिटर्न मेमो की तारीख)?'
            : 'On what date did your bank return the unpaid cheque (bank return memo date)?'),
        whyNeeded: 'This date is required to calculate the mandatory 30-day statutory notice period.'
      });
    }

    if (!importantDates.noticeDate && questions.length < 2) {
      questions.push({
        id: 'q_notice_date',
        targetField: 'importantDates.noticeDate',
        question: language === 'kn'
          ? 'ನೀವು ಎದುರುದಾರರಿಗೆ ಲಿಖಿತ ಕಾನೂನು ನೋಟಿಸ್ ಕಳುಹಿಸಿದ್ದೀರಾ? ಕಳುಹಿಸಿದ್ದರೆ ಯಾವ ದಿನಾಂಕದಂದು?'
          : (language === 'hi'
            ? 'क्या आपने विपक्षी पक्ष को लिखित कानूनी नोटिस भेजा है? यदि हां, तो किस तारीख को?'
            : 'Have you sent a written legal notice to the drawer? If yes, on what date?'),
        whyNeeded: 'Section 138 requires a statutory notice within 30 days of receiving the return memo.'
      });
    }

    if (!monetaryAmount.disputedAmount && questions.length < 2) {
      questions.push({
        id: 'q_amount',
        targetField: 'monetaryAmount.disputedAmount',
        question: language === 'kn'
          ? 'ಚೆಕ್ ಮೊತ್ತ ಎಷ್ಟು ರೂಪಾಯಿಗಳು?'
          : (language === 'hi'
            ? 'चेक की राशि (रुपये में) कितनी है?'
            : 'What was the exact amount written on the cheque?'),
        whyNeeded: 'Needed to evaluate debt liability and jurisdictional thresholds.'
      });
    }
  } else if (matterType === 'TENANCY_DISPUTE') {
    if (!monetaryAmount.disputedAmount) {
      questions.push({
        id: 'q_deposit_amount',
        targetField: 'monetaryAmount.disputedAmount',
        question: language === 'kn'
          ? 'ಮನೆಮಾಲೀಕರು ಮರುಪಾವತಿಸಬೇಕಾದ ಮುಂಗಡ ಠೇವಣಿ (ಸೆಕ್ಯೂರಿಟಿ ಡೆಪಾಸಿಟ್) ಮೊತ್ತ ಎಷ್ಟು?'
          : (language === 'hi'
            ? 'मकान मालिक द्वारा रोकी गई सुरक्षा जमा (डिपॉजिट) राशि कितनी है?'
            : 'What is the exact security deposit amount withheld by your landlord?'),
        whyNeeded: 'Determines the monetary scope of your refund claim.'
      });
    }

    if (!importantDates.incidentDate && questions.length < 2) {
      questions.push({
        id: 'q_vacate_date',
        targetField: 'importantDates.incidentDate',
        question: language === 'kn'
          ? 'ನೀವು ಮನೆಯನ್ನು ಯಾವಾಗ ಖಾಲಿ ಮಾಡಿದ್ದೀರಿ ಅಥವಾ ಠೇವಣಿ ಕೇಳಿದ್ದೀರಿ?'
          : (language === 'hi'
            ? 'आपने परिसर कब खाली किया या जमा राशि की मांग कब की?'
            : 'When did you vacate the premises or formally request the deposit refund?'),
        whyNeeded: 'Used to verify statutory limitation under the Limitation Act, 1963.'
      });
    }
  } else if (matterType === 'EMPLOYMENT_DISPUTE') {
    if (!monetaryAmount.disputedAmount) {
      questions.push({
        id: 'q_salary_amount',
        targetField: 'monetaryAmount.disputedAmount',
        question: language === 'kn'
          ? 'ನಿಮಗೆ ಬರಬೇಕಾದ ಒಟ್ಟು ಬಾಕಿ ವೇತನ ಎಷ್ಟು?'
          : (language === 'hi'
            ? 'आपकी कुल बकाया सैलरी की राशि कितनी है?'
            : 'What is the total unpaid salary amount due to you?'),
        whyNeeded: 'Determines whether Payment of Wages Act or Civil Court applies.'
      });
    }

    if (!importantDates.incidentDate && questions.length < 2) {
      questions.push({
        id: 'q_last_working_day',
        targetField: 'importantDates.incidentDate',
        question: language === 'kn'
          ? 'ನಿಮ್ಮ ಕೊನೆಯ ಕೆಲಸದ ದಿನ (Last Working Day) ಯಾವುದು?'
          : (language === 'hi'
            ? 'संस्था में आपका अंतिम कार्य दिवस (Last Working Day) कौन सा था?'
            : 'What was your last working day or the month of unpaid wages?'),
        whyNeeded: 'Limitation under Section 15 of Payment of Wages Act is 12 months.'
      });
    }
  } else {
    // General questions if needed
    if (!importantDates.incidentDate) {
      questions.push({
        id: 'q_general_date',
        targetField: 'importantDates.incidentDate',
        question: language === 'kn'
          ? 'ಈ ಘಟನೆ ಅಥವಾ ವಿವಾದ ಯಾವಾಗ ಸಂಭವಿಸಿತು?'
          : (language === 'hi'
            ? 'यह घटना या विवाद किस समय हुआ?'
            : 'Around what date did this dispute or incident occur?'),
        whyNeeded: 'Helps evaluate applicable limitation deadlines.'
      });
    }

    if (!monetaryAmount.disputedAmount && questions.length < 2) {
      questions.push({
        id: 'q_general_amount',
        targetField: 'monetaryAmount.disputedAmount',
        question: language === 'kn'
          ? 'ವಿವಾದದಲ್ಲಿರುವ ಹಣದ ಮೊತ್ತ ಎಷ್ಟು (ಏನಾದರೂ ಇದ್ದರೆ)?'
          : (language === 'hi'
            ? 'विवादित राशि कितनी है (यदि कोई हो)?'
            : 'What is the monetary amount involved in this matter (if any)?'),
        whyNeeded: 'Helps determine the appropriate civil court or commission forum.'
      });
    }
  }

  // Maximum 2 questions to prevent overwhelming the user
  return questions.slice(0, 2);
}

/**
 * Applies answered clarifications to update structured facts
 */
function applyClarifications(structuredFacts, answers = []) {
  if (!answers || !Array.isArray(answers) || answers.length === 0) {
    return structuredFacts;
  }

  const updated = JSON.parse(JSON.stringify(structuredFacts));

  for (const { questionId, answer } of answers) {
    if (!answer || typeof answer !== 'string' || answer.trim().length === 0) continue;
    const cleanAnswer = sanitizePromptInput(answer.trim());

    if (questionId === 'q_memo_date' || questionId === 'q_vacate_date' || questionId === 'q_last_working_day' || questionId === 'q_general_date') {
      const dates = extractDates(cleanAnswer);
      if (dates.incidentDate) {
        updated.importantDates.incidentDate = dates.incidentDate;
        updated.importantDates.causeOfActionDate = dates.incidentDate;
        // Remove from missing info
        updated.missingInformation = updated.missingInformation.filter(m => !m.toLowerCase().includes('date'));
      }
    } else if (questionId === 'q_notice_date') {
      const dates = extractDates(cleanAnswer);
      if (dates.noticeDate || dates.incidentDate) {
        updated.importantDates.noticeDate = dates.noticeDate || dates.incidentDate;
        updated.actionsAlreadyTaken.push('Issued statutory demand notice: ' + cleanAnswer);
        updated.missingInformation = updated.missingInformation.filter(m => !m.toLowerCase().includes('notice'));
      }
    } else if (questionId === 'q_amount' || questionId === 'q_deposit_amount' || questionId === 'q_salary_amount' || questionId === 'q_general_amount') {
      const amt = extractMonetaryAmounts(cleanAnswer);
      if (amt.disputedAmount) {
        updated.monetaryAmount = amt;
        updated.missingInformation = updated.missingInformation.filter(m => !m.toLowerCase().includes('amount'));
      }
    }
  }

  // Recompute confidence
  if (updated.missingInformation.length === 0) {
    updated.confidence = 'HIGH';
  } else if (updated.missingInformation.length < structuredFacts.missingInformation.length) {
    updated.confidence = 'MEDIUM';
  }

  return updated;
}

module.exports = {
  extractStructuredFacts,
  generateClarifyingQuestions,
  applyClarifications,
  extractMonetaryAmounts,
  extractDates,
  extractDocumentsMentioned,
  MATTER_CATEGORIES
};
