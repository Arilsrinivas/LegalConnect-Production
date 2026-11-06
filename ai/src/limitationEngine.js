/**
 * Exact Statutory Limitation Calculator
 * Compliant with:
 * - Limitation Act, 1963
 * - Negotiable Instruments Act, 1881 (Section 142)
 * - Consumer Protection Act, 2019 (Section 69)
 * - Payment of Wages Act, 1936 (Section 15)
 * - Commercial Courts Act, 2015 / CPC Order XXXVII
 */

function parseDate(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  return isNaN(d.getTime()) ? null : d;
}

function formatDate(date) {
  if (!date) return null;
  return date.toISOString().split('T')[0];
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function addCalendarMonths(date, months) {
  const result = new Date(date);
  const currentDay = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + months);
  // Handle month boundary overflow (e.g. Jan 31 + 1 month -> Feb 28/29)
  if (result.getUTCDate() !== currentDay) {
    result.setUTCDate(0); // Last day of target month
  }
  return result;
}

function addCalendarYears(date, years) {
  const result = new Date(date);
  result.setUTCFullYear(result.getUTCFullYear() + years);
  return result;
}

function diffInCalendarDays(startDate, endDate) {
  const MS_PER_DAY = 1000 * 60 * 60 * 24;
  const utc1 = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const utc2 = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  return Math.floor((utc2 - utc1) / MS_PER_DAY);
}

/**
 * Calculates exact limitation period and deadline.
 * 
 * @param {Object} params
 * @param {string} params.matterType - One of MatterType enum
 * @param {string} params.causeOfActionDate - ISO date string
 * @param {string} [params.noticeReceiptDate] - Specific to Section 138 NI Act
 * @param {boolean} [params.isContinuingDispute] - For continuing wrongs (Sec 22 Limitation Act)
 * @param {string} [params.evaluationDate] - Baseline date for calculation (defaults to current date)
 */
function calculateLimitation(params) {
  const {
    matterType,
    causeOfActionDate,
    noticeReceiptDate,
    isContinuingDispute = false,
    evaluationDate
  } = params;

  const now = evaluationDate ? parseDate(evaluationDate) : new Date();

  if (isContinuingDispute) {
    return {
      status: 'EXEMPT_OR_CONTINUING',
      governingArticle: 'Section 22, Limitation Act, 1963 (Continuing Wrongs and Breaches)',
      limitationPeriod: 'Continuing Cause of Action',
      causeOfActionDate: causeOfActionDate || formatDate(now),
      deadlineDate: 'N/A (Accrues Anew Every Moment)',
      daysRemaining: 99999,
      condonationAvailable: true,
      condonationSection: 'Section 5, Limitation Act, 1963'
    };
  }

  let coaDate = parseDate(causeOfActionDate);
  let deadlineDate = null;
  let governingArticle = '';
  let limitationPeriod = '';
  let condonationAvailable = false;
  let condonationSection = '';

  switch (matterType) {
    case 'CHEQUE_DISHONOUR_NI138': {
      // Cause of action arises on 16th day after receipt of statutory notice (15 days notice window + 1 day)
      if (noticeReceiptDate) {
        const noticeDate = parseDate(noticeReceiptDate);
        if (!noticeDate) {
          throw new Error('Invalid noticeReceiptDate provided for NI Act Section 138 calculation.');
        }
        // 15 days window expires on Day 15; cause of action arises on Day 16
        coaDate = addDays(noticeDate, 15);
      } else if (!coaDate) {
        throw new Error('Section 138 requires either noticeReceiptDate or causeOfActionDate.');
      }

      // Complaint must be filed within 1 month from cause of action date under Section 142(1)(b)
      deadlineDate = addCalendarMonths(coaDate, 1);
      governingArticle = 'Section 142(1)(b), Negotiable Instruments Act, 1881';
      limitationPeriod = '1 calendar month from date of cause of action (16th day after notice receipt)';
      condonationAvailable = true;
      condonationSection = 'Proviso to Section 142(1)(b), NI Act (Delay condonation on sufficient cause)';
      break;
    }

    case 'CONSUMER_COMPLAINT': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Consumer Complaint.');
      // 2 years from date of cause of action under Section 69 CPA 2019
      deadlineDate = addCalendarYears(coaDate, 2);
      governingArticle = 'Section 69(1), Consumer Protection Act, 2019';
      limitationPeriod = '2 years from the date on which the cause of action arose';
      condonationAvailable = true;
      condonationSection = 'Section 69(2), Consumer Protection Act, 2019 (Subject to recording sufficient cause)';
      break;
    }

    case 'EMPLOYMENT_DISPUTE': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Employment / Wage Dispute.');
      // Payment of Wages Act 1936 Sec 15(2): 12 months (1 year)
      deadlineDate = addCalendarYears(coaDate, 1);
      governingArticle = 'Section 15(2), Payment of Wages Act, 1936';
      limitationPeriod = '12 months from the date on which the deduction or wage payment was due';
      condonationAvailable = true;
      condonationSection = 'Proviso to Section 15(2), Payment of Wages Act, 1936';
      break;
    }

    case 'TENANCY_DISPUTE': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Tenancy Dispute.');
      // Article 22 & 113 Limitation Act: 3 years from date of surrender / deposit refund refusal
      deadlineDate = addCalendarYears(coaDate, 3);
      governingArticle = 'Article 22 / Article 113, Schedule to Limitation Act, 1963';
      limitationPeriod = '3 years from the date of handover of vacant possession or refund refusal';
      condonationAvailable = false;
      condonationSection = 'Section 5 Limitation Act does NOT apply to original civil suits (Section 5 applies only to appeals/applications)';
      break;
    }

    case 'MOTOR_ACCIDENT_CLAIMS': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Motor Accident Claims.');
      // Section 166(3) MVA: 6 months from accident date
      deadlineDate = addCalendarMonths(coaDate, 6);
      governingArticle = 'Section 166(3), Motor Vehicles (Amendment) Act, 2019';
      limitationPeriod = '6 months from the date of the occurrence of the vehicular accident';
      condonationAvailable = false;
      condonationSection = 'Statutory limitation under Section 166(3) MVA';
      break;
    }

    case 'CRIMINAL_DEFENSE': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Cyber / Penal Grievance.');
      // 3 years for civil recovery / damages
      deadlineDate = addCalendarYears(coaDate, 3);
      governingArticle = 'Article 113, Limitation Act, 1963 / Section 66 IT Act';
      limitationPeriod = 'Immediate police report (Golden Hour 24-48 hrs); 3 years for civil recovery';
      condonationAvailable = true;
      condonationSection = 'Section 5, Limitation Act, 1963';
      break;
    }

    case 'FAMILY_MATRIMONIAL': {
      // Continuing right to maintenance / protection
      return {
        status: 'EXEMPT_OR_CONTINUING',
        governingArticle: 'Section 22, Limitation Act, 1963 / Section 12 DV Act',
        limitationPeriod: 'Continuing Cause of Action for Maintenance and Domestic Welfare',
        causeOfActionDate: causeOfActionDate || formatDate(now),
        deadlineDate: 'N/A (Continuing Right)',
        daysRemaining: 99999,
        condonationAvailable: true,
        condonationSection: 'Section 5, Limitation Act, 1963'
      };
    }

    case 'COMMERCIAL_DISPUTE':
    case 'SUMMARY_CONTRACT_DEBT': {
      if (!coaDate) throw new Error('causeOfActionDate is required for Commercial / Contract Dispute.');
      // 3 years from breach / default date under Article 18 / 55 Limitation Act
      deadlineDate = addCalendarYears(coaDate, 3);
      governingArticle = 'Article 18, 19 & 55, Schedule to Limitation Act, 1963';
      limitationPeriod = '3 years from date of breach of contract or default';
      condonationAvailable = false;
      condonationSection = 'Original civil suits are strictly barred after 3 years (Section 3 Limitation Act)';
      break;
    }

    default: {
      if (!coaDate) throw new Error('causeOfActionDate is required for General Civil limitation calculation.');
      deadlineDate = addCalendarYears(coaDate, 3);
      governingArticle = 'Article 113, Schedule to Limitation Act, 1963 (Residuary Article)';
      limitationPeriod = '3 years from the date right to sue accrues';
      condonationAvailable = false;
      condonationSection = 'Section 3, Limitation Act, 1963';
      break;
    }
  }

  const daysRemaining = diffInCalendarDays(now, deadlineDate);

  let status = 'WITHIN_LIMITATION';
  if (daysRemaining < 0) {
    status = 'TIME_BARRED';
  } else if (daysRemaining <= 30) {
    status = 'EXPIRING_SOON';
  } else {
    status = 'WITHIN_LIMITATION';
  }

  return {
    status,
    governingArticle,
    limitationPeriod,
    causeOfActionDate: formatDate(coaDate),
    deadlineDate: formatDate(deadlineDate),
    daysRemaining,
    condonationAvailable,
    condonationSection
  };
}

module.exports = {
  calculateLimitation,
  addCalendarMonths,
  addCalendarYears,
  addDays,
  diffInCalendarDays,
  formatDate,
  parseDate
};