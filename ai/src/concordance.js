/**
 * Colonial-to-2024 Statutory Concordance Table
 * Governs transition from colonial statutes to 2024 enactments:
 * - IPC (1860) <-> BNS (2023)
 * - CrPC (1973) <-> BNSS (2023)
 * - IEA (1872) <-> BSA (2023)
 * 
 * Effective Date Cutoff: 2024-07-01 (1 July 2024)
 * Standard: Article 20(1) Constitution of India (Protection against ex post facto criminal laws)
 */

const EFFECTIVE_CUTOFF_DATE = '2024-07-01';

const CONCORDANCE_REGISTRY = [
  // IPC <-> BNS
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '420',
    colonialTitle: 'Cheating and dishonestly inducing delivery of property',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '318(4)',
    modernTitle: 'Cheating and dishonestly inducing delivery of property',
    category: 'CRIMINAL_FRAUD'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '406',
    colonialTitle: 'Punishment for criminal breach of trust',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '316',
    modernTitle: 'Criminal breach of trust',
    category: 'CRIMINAL_BREACH_OF_TRUST'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '468',
    colonialTitle: 'Forgery for purpose of cheating',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '336',
    modernTitle: 'Forgery',
    category: 'FORGERY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '471',
    colonialTitle: 'Using as genuine a forged document',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '337',
    modernTitle: 'Using forged document as genuine',
    category: 'FORGERY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '498A',
    colonialTitle: 'Husband or relative of husband of a woman subjecting her to cruelty',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '85',
    modernTitle: 'Husband or relative of husband of a woman subjecting her to cruelty',
    category: 'DOMESTIC_CRUELTY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '302',
    colonialTitle: 'Punishment for murder',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '103',
    modernTitle: 'Punishment for murder',
    category: 'HOMICIDE'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '307',
    colonialTitle: 'Attempt to murder',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '109',
    modernTitle: 'Attempt to murder',
    category: 'HOMICIDE'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '378',
    colonialTitle: 'Theft',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '303',
    modernTitle: 'Theft',
    category: 'PROPERTY_OFFENSE'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '379',
    colonialTitle: 'Punishment for theft',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '303(2)',
    modernTitle: 'Punishment for theft',
    category: 'PROPERTY_OFFENSE'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '506',
    colonialTitle: 'Punishment for criminal intimidation',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '351',
    modernTitle: 'Criminal intimidation',
    category: 'INTIMIDATION'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '34',
    colonialTitle: 'Acts done by several persons in furtherance of common intention',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '3(5)',
    modernTitle: 'Joint liability and common intention',
    category: 'GENERAL_EXPLANATIONS'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '120B',
    colonialTitle: 'Punishment of criminal conspiracy',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '61',
    modernTitle: 'Criminal conspiracy',
    category: 'CONSPIRACY'
  },

  // CrPC <-> BNSS
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '154',
    colonialTitle: 'Information in cognizable cases',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '173',
    modernTitle: 'Information in cognizable cases and e-FIR',
    category: 'PROCEDURE_INVESTIGATION'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '41A',
    colonialTitle: 'Notice of appearance before police officer',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '35(3)',
    modernTitle: 'Notice of appearance before police officer',
    category: 'ARREST_PROCEDURE'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '164',
    colonialTitle: 'Recording of confessions and statements',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '183',
    modernTitle: 'Recording of confessions and statements',
    category: 'MAGISTERIAL_INQUIRY'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '173',
    colonialTitle: 'Report of police officer on completion of investigation',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '193',
    modernTitle: 'Report of police officer on completion of investigation',
    category: 'CHARGE_SHEET'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '437',
    colonialTitle: 'When bail may be taken in case of non-bailable offence',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '480',
    modernTitle: 'When bail may be taken in case of non-bailable offence',
    category: 'BAIL'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '438',
    colonialTitle: 'Direction for grant of bail to person apprehending arrest',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '482',
    modernTitle: 'Direction for grant of bail to person apprehending arrest (Anticipatory Bail)',
    category: 'ANTICIPATORY_BAIL'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '439',
    colonialTitle: 'Special powers of High Court or Court of Session regarding bail',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '483',
    modernTitle: 'Special powers of High Court or Court of Session regarding bail',
    category: 'REGULAR_BAIL'
  },

  // IEA <-> BSA
  {
    colonialAct: 'Indian Evidence Act',
    colonialYear: 1872,
    colonialSection: '65B',
    colonialTitle: 'Admissibility of electronic records',
    modernAct: 'Bharatiya Sakshya Adhiniyam',
    modernYear: 2023,
    modernSection: '63',
    modernTitle: 'Admissibility of electronic records',
    category: 'ELECTRONIC_EVIDENCE'
  },
  {
    colonialAct: 'Indian Evidence Act',
    colonialYear: 1872,
    colonialSection: '45',
    colonialTitle: 'Opinions of experts',
    modernAct: 'Bharatiya Sakshya Adhiniyam',
    modernYear: 2023,
    modernSection: '39',
    modernTitle: 'Opinions of experts',
    category: 'EXPERT_EVIDENCE'
  },
  {
    colonialAct: 'Indian Evidence Act',
    colonialYear: 1872,
    colonialSection: '114A',
    colonialTitle: 'Presumption as to absence of consent in certain prosecutions',
    modernAct: 'Bharatiya Sakshya Adhiniyam',
    modernYear: 2023,
    modernSection: '119',
    modernTitle: 'Presumption as to absence of consent in certain prosecutions',
    category: 'EVIDENTIARY_PRESUMPTIONS'
  },
  // Additional IPC <-> BNS Core Offences
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '302',
    colonialTitle: 'Punishment for murder',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '103(1)',
    modernTitle: 'Punishment for murder',
    category: 'OFFENCES_AGAINST_BODY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '304',
    colonialTitle: 'Punishment for culpable homicide not amounting to murder',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '105',
    modernTitle: 'Punishment for culpable homicide not amounting to murder',
    category: 'OFFENCES_AGAINST_BODY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '304A',
    colonialTitle: 'Causing death by negligence',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '106(1)',
    modernTitle: 'Causing death by negligence',
    category: 'OFFENCES_AGAINST_BODY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '323',
    colonialTitle: 'Punishment for voluntarily causing hurt',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '115(2)',
    modernTitle: 'Punishment for voluntarily causing hurt',
    category: 'OFFENCES_AGAINST_BODY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '354',
    colonialTitle: 'Assault or criminal force to woman with intent to outrage her modesty',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '74',
    modernTitle: 'Assault or use of criminal force to woman with intent to outrage her modesty',
    category: 'OFFENCES_AGAINST_WOMEN'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '379',
    colonialTitle: 'Punishment for theft',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '303(2)',
    modernTitle: 'Punishment for theft',
    category: 'PROPERTY_OFFENCES'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '384',
    colonialTitle: 'Punishment for extortion',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '308(2)',
    modernTitle: 'Punishment for extortion',
    category: 'PROPERTY_OFFENCES'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '498A',
    colonialTitle: 'Husband or relative of husband of a woman subjecting her to cruelty',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '85',
    modernTitle: 'Husband or relative of husband of a woman subjecting her to cruelty',
    category: 'MATRIMONIAL_OFFENCES'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '499',
    colonialTitle: 'Defamation',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '356(1)',
    modernTitle: 'Defamation',
    category: 'DEFAMATION'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '506',
    colonialTitle: 'Punishment for criminal intimidation',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '351(2)',
    modernTitle: 'Punishment for criminal intimidation',
    category: 'CRIMINAL_INTIMIDATION'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '34',
    colonialTitle: 'Acts done by several persons in furtherance of common intention',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '3(5)',
    modernTitle: 'Acts done by several persons in furtherance of common intention',
    category: 'GENERAL_LIABILITY'
  },
  {
    colonialAct: 'Indian Penal Code',
    colonialYear: 1860,
    colonialSection: '120B',
    colonialTitle: 'Punishment of criminal conspiracy',
    modernAct: 'Bharatiya Nyaya Sanhita',
    modernYear: 2023,
    modernSection: '61(2)',
    modernTitle: 'Criminal conspiracy',
    category: 'CONSPIRACY'
  },
  // Additional CrPC <-> BNSS Procedural Provisions
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '154',
    colonialTitle: 'Information in cognizable cases (FIR)',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '173',
    modernTitle: 'Information in cognizable cases (Zero FIR & e-FIR)',
    category: 'FIR_INVESTIGATION'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '156(3)',
    colonialTitle: 'Magistrate power to order investigation',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '175(3)',
    modernTitle: 'Magistrate power to order investigation',
    category: 'FIR_INVESTIGATION'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '41A',
    colonialTitle: 'Notice of appearance before police officer',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '35(3)',
    modernTitle: 'Notice of appearance before police officer',
    category: 'ARREST_SAFEGUARDS'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '91',
    colonialTitle: 'Summons to produce document or other thing',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '94',
    modernTitle: 'Summons to produce document or other thing',
    category: 'INVESTIGATION_SUMMONS'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '125',
    colonialTitle: 'Order for maintenance of wives, children and parents',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '144',
    modernTitle: 'Order for maintenance of wives, children and parents',
    category: 'MAINTENANCE'
  },
  {
    colonialAct: 'Code of Criminal Procedure',
    colonialYear: 1973,
    colonialSection: '482',
    colonialTitle: 'Saving of inherent powers of High Court (Quashing)',
    modernAct: 'Bharatiya Nagarik Suraksha Sanhita',
    modernYear: 2023,
    modernSection: '528',
    modernTitle: 'Saving of inherent powers of High Court',
    category: 'HIGH_COURT_INHERENT_POWERS'
  },
  // Additional IEA <-> BSA Provisions
  {
    colonialAct: 'Indian Evidence Act',
    colonialYear: 1872,
    colonialSection: '32',
    colonialTitle: 'Cases in which statement of relevant fact by person who is dead or cannot be found is relevant',
    modernAct: 'Bharatiya Sakshya Adhiniyam',
    modernYear: 2023,
    modernSection: '26',
    modernTitle: 'Cases in which statement of relevant fact by person who is dead or cannot be found is relevant',
    category: 'DYING_DECLARATION'
  },
  {
    colonialAct: 'Indian Evidence Act',
    colonialYear: 1872,
    colonialSection: '101',
    colonialTitle: 'Burden of proof',
    modernAct: 'Bharatiya Sakshya Adhiniyam',
    modernYear: 2023,
    modernSection: '104',
    modernTitle: 'Burden of proof',
    category: 'BURDEN_OF_PROOF'
  }
];

function normalizeActName(name) {
  if (!name) return '';
  const lower = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (lower.includes('indianpenalcode') || lower === 'ipc') return 'IPC';
  if (lower.includes('bharatiyanyayasanhita') || lower === 'bns') return 'BNS';
  if (lower.includes('codeofcriminalprocedure') || lower === 'crpc') return 'CrPC';
  if (lower.includes('bharatiyanagariksurakshasanhita') || lower === 'bnss') return 'BNSS';
  if (lower.includes('indianevidenceact') || lower === 'iea') return 'IEA';
  if (lower.includes('bharatiyasakshyaadhiniyam') || lower === 'bsa') return 'BSA';
  return name.trim();
}

function normalizeSection(sec) {
  if (!sec) return '';
  return sec.toString().trim().replace(/^sec(\.|tion)?\s*/i, '');
}

function findConcordance(actName, sectionNumber) {
  const normAct = normalizeActName(actName);
  const normSec = normalizeSection(sectionNumber);
  const baseSec = normSec.split('(')[0];

  const matchEntry = (exactOnly) => CONCORDANCE_REGISTRY.find(item => {
    const isColonialMatch = (normAct === 'IPC' && item.colonialAct === 'Indian Penal Code') ||
      (normAct === 'CrPC' && item.colonialAct === 'Code of Criminal Procedure') ||
      (normAct === 'IEA' && item.colonialAct === 'Indian Evidence Act');
    if (isColonialMatch) {
      if (exactOnly ? item.colonialSection === normSec : item.colonialSection.split('(')[0] === baseSec) return true;
    }

    const isModernMatch = (normAct === 'BNS' && item.modernAct === 'Bharatiya Nyaya Sanhita') ||
      (normAct === 'BNSS' && item.modernAct === 'Bharatiya Nagarik Suraksha Sanhita') ||
      (normAct === 'BSA' && item.modernAct === 'Bharatiya Sakshya Adhiniyam');
    if (isModernMatch) {
      if (exactOnly ? item.modernSection === normSec : item.modernSection.split('(')[0] === baseSec) return true;
    }

    return false;
  });

  return matchEntry(true) || matchEntry(false) || null;
}

/**
 * Route statutory reference based on incident date
 * @param {string} incidentDate - YYYY-MM-DD
 * @param {string} actName - Statutory Act name
 * @param {string} sectionNumber - Statutory Section number
 */
function routeByIncidentDate(incidentDate, actName, sectionNumber) {
  const normAct = normalizeActName(actName);
  const normSec = normalizeSection(sectionNumber);
  const entry = findConcordance(actName, sectionNumber);

  if (!incidentDate) {
    return {
      valid: false,
      error: 'INCIDENT_DATE_REQUIRED',
      message: 'Incident date is mandatory to evaluate statutory temporal validity under 2024 criminal codes transition.'
    };
  }

  const isPostJuly2024 = new Date(incidentDate) >= new Date(EFFECTIVE_CUTOFF_DATE);
  const isColonialAct = ['IPC', 'CrPC', 'IEA'].includes(normAct);
  const isModernAct = ['BNS', 'BNSS', 'BSA'].includes(normAct);

  if (isPostJuly2024 && isColonialAct) {
    return {
      valid: false,
      error: 'REPEALED_COLONIAL_LAW',
      message: `${actName} Section ${sectionNumber} was repealed effective July 1, 2024. For incidents on or after July 1, 2024, the governing enactment is ${entry ? entry.modernAct : 'the 2023 replacement enactments'}.`,
      applicableAct: entry ? entry.modernAct : null,
      applicableSection: entry ? entry.modernSection : null,
      statutoryTransitionDate: EFFECTIVE_CUTOFF_DATE
    };
  }

  if (!isPostJuly2024 && isModernAct) {
    return {
      valid: false,
      error: 'PROSPECTIVE_APPLICATION_VIOLATION',
      message: `${actName} Section ${sectionNumber} came into force on July 1, 2024 and cannot apply retrospectively under Article 20(1) of the Constitution of India.`,
      applicableAct: entry ? entry.colonialAct : null,
      applicableSection: entry ? entry.colonialSection : null,
      statutoryTransitionDate: EFFECTIVE_CUTOFF_DATE
    };
  }

  return {
    valid: true,
    applicableAct: actName,
    applicableSection: normSec,
    concordanceEntry: entry
  };
}

/**
 * Automated Ex Post Facto Temporal Corpus Router for Hybrid RAG Retrieval.
 * Detects colonial/modern section references in natural language queries and
 * enforces Article 20(1) Constitution of India temporal routing.
 */
function routeTemporalCorpus(queryText = '', incidentDate = null) {
  const effectiveDate = incidentDate ? new Date(incidentDate) : new Date();
  const isValidDate = !isNaN(effectiveDate.getTime());
  const isPostJuly2024 = isValidDate ? effectiveDate >= new Date(EFFECTIVE_CUTOFF_DATE) : true;
  const regime = isPostJuly2024 ? 'MODERN_2023_BNS_BNSS_BSA' : 'COLONIAL_1860_1973_1872';

  const expandedTerms = [];
  const concordanceNotes = [];
  const lower = String(queryText || '').toLowerCase();

  // Detect explicit act+section patterns like "IPC 420", "Section 420 IPC", "BNS 318", "CrPC 482", "65B IEA"
  const secMatch = lower.match(/\b(?:section|sec\.?|s\.?)?\s*(\d+[a-z]?(?:\(\d+\))?)\s*(?:of\s+)?(ipc|bns|crpc|bnss|iea|bsa|indian penal code|bharatiya nyaya sanhita|code of criminal procedure|bharatiya nagarik suraksha sanhita|indian evidence act|bharatiya sakshya adhiniyam)\b/i)
    || lower.match(/\b(ipc|bns|crpc|bnss|iea|bsa)\s*(?:section|sec\.?|s\.?)?\s*(\d+[a-z]?(?:\(\d+\))?)\b/i);

  if (secMatch) {
    const rawA = secMatch[1];
    const rawB = secMatch[2];
    const isActFirst = /^(ipc|bns|crpc|bnss|iea|bsa)/i.test(rawA);
    const act = isActFirst ? rawA : rawB;
    const sec = isActFirst ? rawB : rawA;
    const entry = findConcordance(act, sec);
    if (entry) {
      if (isPostJuly2024) {
        expandedTerms.push(entry.modernAct, entry.modernSection, entry.modernTitle);
        concordanceNotes.push(
          `Post-July 1, 2024 regime: ${entry.colonialAct} Sec ${entry.colonialSection} maps to ${entry.modernAct} Sec ${entry.modernSection} (${entry.modernTitle}).`
        );
      } else {
        expandedTerms.push(entry.colonialAct, entry.colonialSection, entry.colonialTitle);
        concordanceNotes.push(
          `Pre-July 1, 2024 regime (Art. 20(1)): ${entry.colonialAct} Sec ${entry.colonialSection} (${entry.colonialTitle}) governs; modern equivalent is ${entry.modernAct} Sec ${entry.modernSection}.`
        );
      }
    }
  }

  return {
    regime,
    isPostJuly2024,
    cutoffDate: EFFECTIVE_CUTOFF_DATE,
    expandedTerms,
    concordanceNotes
  };
}

module.exports = {
  EFFECTIVE_CUTOFF_DATE,
  CONCORDANCE_REGISTRY,
  findConcordance,
  routeByIncidentDate,
  routeTemporalCorpus,
  normalizeActName,
  normalizeSection
};