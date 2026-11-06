/**
 * LegalConnect Multilingual Plain-Language Intake & DPDP Affirmative Consent
 * Kannada, Hindi, and English Grievance Processing
 */

const crypto = require('crypto');
const config = require('../config');
const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');
const {
  extractStructuredFacts,
  generateClarifyingQuestions,
  applyClarifications
} = require('../../../ai/src/intakeExtraction');

function parseGrievanceNarrative(narrativeText, language = 'en') {
  const lower = (narrativeText || '').toLowerCase();

  let matterType = 'GENERAL_CIVIL';
  const extractedClaims = [];
  const extractedParties = [];
  const governingStatutes = [];
  let plainLanguageSummary = '';
  const recommendedCourts = [];
  let nextAction = null;
  let limitation = null;
  const checklist = [];

  // Cheque Dishonour NI 138
  const hasKannadaCheque = /ಚೆಕ್|ಬೌನ್ಸ್|ಅಮಾನ್ಯ|ಖಾತೆ|ಬ್ಯಾಂಕ್ ಮೆಮೊ/.test(narrativeText);
  const hasHindiCheque = /चेक|बाउंस|अनादर|खाता|रिटर्न मेमो/.test(narrativeText);
  const hasCheque = lower.includes('cheque') || lower.includes('dishonour') || lower.includes('bounce') || lower.includes('138') || lower.includes('drawer');

  // Tenancy / Rental Deposit
  const hasKannadaRent = /ಬಾಡಿಗೆ|ಮನೆ|ಖಾಲಿ|ಮುಂಗಡ|ಲೀಸ್|ಮನೆ ಮಾಲೀಕ/.test(narrativeText);
  const hasHindiRent = /किराया|मकान|खाली|डिपॉजिट|मकान मालिक|किरायेदार|लीज/.test(narrativeText);
  const hasRent = lower.includes('rent') || lower.includes('landlord') || lower.includes('tenant') || lower.includes('eviction') || lower.includes('deposit') || lower.includes('lease');

  // Employment / Salary / Wages
  const hasKannadaSalary = (/ಸಂಬಳ|ವೇತನ|ಕೆಲಸ|ಬಾಕಿ|ನೌಕರ|ಉದ್ಯೋಗ|ರಿಲೀವಿಂಗ್ ಲೆಟರ್/.test(narrativeText)) || (/ಮಾಲೀಕರು/.test(narrativeText) && !hasKannadaRent);
  const hasHindiSalary = (/वेतन|सैलरी|नौकरी|नियोक्ता|कर्मचारी|बकाया|कार्यमुक्ति/.test(narrativeText)) || (/मालिक/.test(narrativeText) && !hasHindiRent);
  const hasSalary = (lower.includes('salary') || lower.includes('unpaid') || lower.includes('wages') || lower.includes('relieving letter') || lower.includes('employment') || lower.includes('employer') || lower.includes('gratuity') || lower.includes('provident fund') || lower.includes('layoff')) && !hasRent;

  // Cyber Crime / Financial Fraud / UPI Scam / Phishing
  const hasKannadaCyber = /ಸೈಬರ್|ವಂಚನೆ|ಮೋಸ|ಹ್ಯಾಕ್|ಯುಪಿಐ|ಟೆಲಿಗ್ರಾಂ|ವಾಟ್ಸಾಪ್|ಓಟಿಪಿ|ಆನ್‌ಲೈನ್ ವಂಚನೆ/.test(narrativeText);
  const hasHindiCyber = /साइबर|धोखाधड़ी|फ्रॉड|ठगी|यूपीआई|टेलीग्राम|व्हाट्सएप|ओटीपी|हैक|ऑनलाइन ठगी/.test(narrativeText);
  const hasCyber = lower.includes('cyber') || lower.includes('upi') || lower.includes('scam') || lower.includes('phishing') || lower.includes('telegram') || lower.includes('whatsapp scam') || lower.includes('otp') || lower.includes('hacked') || lower.includes('online fraud') || lower.includes('scammed') || lower.includes('fake link') || lower.includes('crypto scam') || lower.includes('unauthorized transaction');

  // Matrimonial / Family / Domestic Violence
  const hasKannadaFamily = /ವಿಚ್ಛೇದನ|ಗಂಡ|ಹೆಂಡತಿ|ಮದುವೆ|ವರದಕ್ಷಿಣೆ|ಗೃಹಹಿಂಸೆ|ಜೀವನಾಂಶ|ಮಗುವಿನ ಪಾಲನೆ|ಸಂಸಾರ/.test(narrativeText);
  const hasHindiFamily = /तलाक|पति|पत्नी|विवाह|शादी|दहेज|घरेलू हिंसा|भरण-पोषण|गुजारा भत्ता|कस्टडी|वैवाहिक/.test(narrativeText);
  const hasFamily = lower.includes('divorce') || lower.includes('husband') || lower.includes('wife') || lower.includes('marriage') || lower.includes('dowry') || lower.includes('domestic violence') || lower.includes('498a') || lower.includes('maintenance') || lower.includes('alimony') || lower.includes('child custody') || lower.includes('matrimonial') || lower.includes('spouse');

  // Motor Accident / Vehicular Damage / MACT
  const hasKannadaAccident = /ಅಪಘಾತ|ಡಿಕ್ಕಿ|ವಾಹನ|ರಸ್ತೆ ಅಪಘಾತ|ಚಾಲಕ|ಗಾಯ|ಆಸ್ಪತ್ರೆ ಖರ್ಚು|ಹಿಟ್ ಅಂಡ್ ರನ್/.test(narrativeText);
  const hasHindiAccident = /सड़क दुर्घटना|एक्सीडेंट|टक्कर|वाहन|लापरवाही|चोट|अस्पताल|मुआवजा|एमएसीटी|हिट एंड रन/.test(narrativeText);
  const hasAccident = lower.includes('accident') || lower.includes('hit and run') || lower.includes('mact') || lower.includes('rash driving') || lower.includes('rashly driven') || lower.includes('struck by') || lower.includes('truck') || lower.includes('bus hit') || lower.includes('car hit') || lower.includes('collision') || lower.includes('vehicular') || lower.includes('run over');

  // Property / Land Encroachment / Real Estate
  const hasKannadaProperty = /ಆಸ್ತಿ|ಭೂಮಿ|ಜಮೀನು|ಅತಿಕ್ರಮಣ|ಗಡಿ|ಗೋಡೆ|ಪಾಲು|ಖಾತಾ|ಕ್ರಯಪತ್ರ|ತಡೆಯಾಜ್ಞೆ/.test(narrativeText);
  const hasHindiProperty = /संपत्ति|जमीन|प्लॉट|अतिक्रमण|सीमा|अवैध निर्माण|पैतृक संपत्ति|बंटवारा|बैनामा|रजिस्ट्री|खाता|इंजंक्शन/.test(narrativeText);
  const hasProperty = lower.includes('encroach') || lower.includes('ancestral property') || lower.includes('boundary') || lower.includes('land dispute') || lower.includes('plot') || lower.includes('partition suit') || lower.includes('title deed') || lower.includes('sale deed') || lower.includes('trespass') || lower.includes('illegal construction') || lower.includes('khata');

  // Debt Recovery / Promissory Note
  const hasKannadaDebt = /ಸಾಲ|ಬಾಕಿ ಹಣ|ವಸೂಲಾತಿ|ಪ್ರಾಮಿಸರಿ ನೋಟ್|ಸಾಲಗಾರ/.test(narrativeText);
  const hasHindiDebt = /ऋण|उधार|कर्ज|बकाया वसूली|प्रॉमिसरी नोट|देनदार/.test(narrativeText);
  const hasDebt = lower.includes('promissory note') || lower.includes('pro-note') || lower.includes('loan repayment') || lower.includes('unpaid loan') || lower.includes('debt recovery') || lower.includes('borrowed money') || lower.includes('lent money');

  // Consumer Deficiency / Medical Negligence / Builder Delay
  const hasKannadaConsumer = /ದೋಷಯುಕ್ತ|ಗ್ರಾಹಕ|ವಾರಂಟಿ|ಬಿಲ್ಡರ್|ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ವಿಳಂಬ|ವೈದ್ಯ|ತಪ್ಪಾದ ಚಿಕಿತ್ಸೆ|ರೇರಾ/.test(narrativeText);
  const hasHindiConsumer = /दोषपूर्ण|उपभोक्ता|वारंटी|बिल्डर|फ्लैट पजेशन|रेरा|डॉक्टर|गलत इलाज|चिकित्सा लापरवाही/.test(narrativeText);
  const hasConsumer = lower.includes('defective') || lower.includes('refund') || lower.includes('consumer') || lower.includes('warranty') || lower.includes('builder') || lower.includes('rera') || lower.includes('delayed possession') || lower.includes('apartment handover') || lower.includes('medical negligence') || lower.includes('hospital negligence') || lower.includes('doctor negligence');

  // Commercial / Contract Breach
  const hasCommercial = lower.includes('commercial contract') || lower.includes('vendor agreement') || lower.includes('breach of contract') || lower.includes('supply agreement') || lower.includes('procurement dispute');

  if (hasKannadaCheque || hasHindiCheque || hasCheque) {
    matterType = 'CHEQUE_DISHONOUR_NI138';
    extractedClaims.push('Dishonour of Cheque for Insufficiency of Funds');
    extractedClaims.push('Statutory Recovery of Liquidated Liability with Interest');
    governingStatutes.push('Negotiable Instruments Act, 1881 (Section 138/142)', 'Bharatiya Sakshya Adhiniyam, 2023 (Section 63)');
    recommendedCourts.push('Court of Judicial Magistrate First Class / Metropolitan Magistrate, Bengaluru');
    plainLanguageSummary = 'Dishonour of cheque drawn on bank account due to insufficiency of funds or exceeding arrangements.';
    extractedParties.push({ role: 'Complainant / Payee', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Respondent / Drawer', name: 'Drawer of Cheque' });
    nextAction = {
      step: 'Upload your bank return memo and cheque leaf copy',
      subtext: 'The official drawee bank return memo with unpaid reason code is required before issuing a statutory notice.',
      actionType: 'vault'
    };
    limitation = {
      countdown: '21 days remaining',
      caption: 'Statutory demand notice dispatch deadline: 30 days from receiving return memo under Section 138(b) NI Act.',
      daysRemaining: 21
    };
    checklist.push(
      { name: 'Original Cheque Leaf', ready: true, purpose: 'Proof of drawer signature and unconditional debt instrument.' },
      { name: 'Bank Dishonour Return Memo', ready: true, purpose: 'Official drawee bank document certifying unpaid return reason.' },
      { name: 'Statutory Demand Notice Copy', ready: true, purpose: 'Written demand calling upon drawer to pay within 15 days.' },
      { name: 'Speed Post Dispatch & Delivery Tracking Proof', ready: false, purpose: 'Statutory proof of notice service under Section 27 General Clauses Act.' }
    );
  } else if (hasKannadaCyber || hasHindiCyber || hasCyber) {
    matterType = 'CRIMINAL_DEFENSE';
    extractedClaims.push('Cyber Financial Fraud / Unauthorized Electronic Fund Transfer');
    extractedClaims.push('Cheating & Criminal Deception via Electronic Communication (BNS Sec 318 / IPC 420)');
    governingStatutes.push('Information Technology Act, 2000 (Section 66C/66D)', 'Bharatiya Nyaya Sanhita, 2023 (Section 318 - Cheating) / IPC Section 420', 'Bharatiya Sakshya Adhiniyam, 2023 (Section 63)');
    recommendedCourts.push('Cyber Crime Police Station / Court of Additional Chief Metropolitan Magistrate, Bengaluru');
    plainLanguageSummary = 'Cyber fraud and financial deception through unauthorized electronic communications or phishing links.';
    extractedParties.push({ role: 'Complainant / Victim', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Opposite Party / Accused', name: 'Electronic Beneficiary / Unidentified Perpetrator' });
    nextAction = {
      step: 'Preserve transaction IDs (UTR) and lodge report on cybercrime.gov.in (Helpline 1930)',
      subtext: 'Immediate reporting within the 24-hour "Golden Hour" maximizes bank lien freezing chances.',
      actionType: 'vault'
    };
    limitation = {
      countdown: 'Immediate (Golden Hour 24-48 hrs)',
      caption: 'Urgent reporting required to freeze beneficiary bank account; 3 years limitation for civil recovery.',
      daysRemaining: 1
    };
    checklist.push(
      { name: 'Bank Statement Showing Fraudulent Debit & UTR', ready: true, purpose: 'Proof of electronic money deduction and beneficiary account trail.' },
      { name: 'Screenshots of Messages / Fake Link / Telegram Chat', ready: true, purpose: 'Evidentiary trail of false inducement and deception.' },
      { name: 'National Cyber Crime Reporting Portal Acknowledgement (1930)', ready: true, purpose: 'Official police acknowledgement number from cybercrime.gov.in.' },
      { name: 'Section 63 BSA Electronic Certificate', ready: false, purpose: 'Mandatory certificate for admissibility of electronic screenshots in court.' }
    );
  } else if (hasKannadaFamily || hasHindiFamily || hasFamily) {
    matterType = 'FAMILY_MATRIMONIAL';
    extractedClaims.push('Matrimonial Relief / Dissolution of Marriage / Judicial Separation');
    extractedClaims.push('Interim Maintenance & Protection under Domestic Violence Enactments');
    governingStatutes.push('Hindu Marriage Act, 1955 (Section 13) / Special Marriage Act, 1954', 'Protection of Women from Domestic Violence Act, 2005 (Section 12/18)', 'Family Courts Act, 1984');
    recommendedCourts.push('Principal Family Court, Bengaluru');
    plainLanguageSummary = 'Matrimonial grievance regarding marital separation, domestic welfare, maintenance, or child custody.';
    extractedParties.push({ role: 'Petitioner / Applicant', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Respondent / Spouse', name: 'Opposing Spouse / In-laws' });
    nextAction = {
      step: 'Collate marriage registration proof and financial income statements',
      subtext: 'Documenting asset statements and incident chronology prepares your matter for family court counseling or petition.',
      actionType: 'details'
    };
    limitation = {
      countdown: 'Continuing Cause of Action',
      caption: 'Statutory claims for maintenance and domestic protection remain continuing causes of action.',
      daysRemaining: null
    };
    checklist.push(
      { name: 'Marriage Registration Certificate / Wedding Proof', ready: true, purpose: 'Statutory proof of solemnization of legal marriage.' },
      { name: 'Income Statements & Salary Slips / ITR', ready: true, purpose: 'Affidavits of assets and liabilities for maintenance evaluation.' },
      { name: 'Written Incident Chronology & Communication Records', ready: true, purpose: 'Factual record of matrimonial discord, cruelty, or desertion.' },
      { name: 'Police / Medical / Counseling Records (if applicable)', ready: false, purpose: 'Corroborative documentation for domestic protection orders.' }
    );
  } else if (hasKannadaAccident || hasHindiAccident || hasAccident) {
    matterType = 'MOTOR_ACCIDENT_CLAIMS';
    extractedClaims.push('Statutory Compensation for Bodily Injury / Vehicular Loss under Motor Vehicles Act');
    extractedClaims.push('Third-Party Insurance Statutory Indemnification');
    governingStatutes.push('Motor Vehicles Act, 1988 (Section 166)', 'Motor Vehicles (Amendment) Act, 2019', 'Limitation Act, 1963');
    recommendedCourts.push('Motor Accident Claims Tribunal (MACT), Court of Small Causes, Bengaluru');
    plainLanguageSummary = 'Motor vehicular accident resulting in bodily injury or property damage with compensation claim.';
    extractedParties.push({ role: 'Injured Claimant / Victim', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Respondent / Driver & Insurer', name: 'Driver / Vehicle Owner & Insurance Co.' });
    nextAction = {
      step: 'Procure Police FIR copy, Detailed Accident Report (DAR), and medical discharge summaries',
      subtext: 'The DAR prepared by investigating police officers is mandatory for MACT claim registration.',
      actionType: 'vault'
    };
    limitation = {
      countdown: 'Within 6 months limitation',
      caption: 'Claim petition must be filed within 6 months from accident date under Section 166(3) Motor Vehicles Act, 2019.',
      daysRemaining: 180
    };
    checklist.push(
      { name: 'Police FIR, Panchanama & Detailed Accident Report (DAR)', ready: true, purpose: 'Primary police records establishing vehicular collision and identity.' },
      { name: 'Hospital Discharge Summary & Medical Expense Bills', ready: true, purpose: 'Documentation of physical injuries, hospitalization, and treatment expenses.' },
      { name: 'Driving Licence, Vehicle RC & Third-Party Insurance Policy', ready: true, purpose: 'Documents identifying offending vehicle and insurer liability.' },
      { name: 'Disability Certificate / Income Proof of Claimant', ready: false, purpose: 'Proof for computation of pecuniary loss and future earning impairment.' }
    );
  } else if (hasKannadaRent || hasHindiRent || hasRent) {
    matterType = 'TENANCY_DISPUTE';
    extractedClaims.push('Recovery of Tenancy Security Deposit / Eviction Defense');
    extractedClaims.push('Interest on Unlawfully Retained Rental Advance');
    governingStatutes.push('Karnataka Rent Act, 1999', 'Transfer of Property Act, 1882', 'Limitation Act, 1963 (Article 22)');
    recommendedCourts.push('Court of Small Causes, Bengaluru');
    plainLanguageSummary = 'Dispute between landlord and tenant regarding rental premises, deposit refund, or tenancy covenants.';
    extractedParties.push({ role: 'Tenant / Complainant', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Landlord / Property Owner', name: 'Property Owner / Lessor' });
    nextAction = {
      step: 'Upload your rental agreement and deposit bank transfer receipt',
      subtext: 'Verifying the terms of refund upon vacating and the initial deposit transaction is required for recovery.',
      actionType: 'vault'
    };
    limitation = {
      countdown: 'Within limitation (3 years)',
      caption: 'Statutory claim limitation: 3 years from notice of refund default under Article 22 of the Limitation Act, 1963.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Registered Lease / Rental Agreement', ready: true, purpose: 'Primary contract establishing tenancy period, monthly rent, and deposit refund clauses.' },
      { name: 'Security Deposit Bank Transfer Receipt', ready: true, purpose: 'Conclusive proof of advance deposit consideration paid to landlord.' },
      { name: 'Vacating Notice / Key Handover Confirmation', ready: true, purpose: 'Written proof establishing handover of vacant possession of premises.' },
      { name: 'Written Refund Demand Notice', ready: false, purpose: 'Formal legal demand calling upon landlord to refund deposit with interest.' }
    );
  } else if (hasKannadaSalary || hasHindiSalary || hasSalary) {
    matterType = 'EMPLOYMENT_DISPUTE';
    extractedClaims.push('Unpaid Salary Arrears & Withholding of Relieving Documentation');
    extractedClaims.push('Payment of Statutory Interest and Service Credentials');
    governingStatutes.push('Payment of Wages Act, 1936', 'Industrial Disputes Act, 1947', 'Limitation Act, 1963');
    recommendedCourts.push('Labour Court / Authority under Payment of Wages Act, Bengaluru', 'City Civil Court, Bengaluru');
    plainLanguageSummary = 'Dispute concerning non-payment of earned wages/salary and retention of service credentials by employer.';
    extractedParties.push({ role: 'Employee / Claimant', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Employer / Management', name: 'Company / Employer Entity' });
    nextAction = {
      step: 'Add your employment contract, missing salary slips, and written demand to HR',
      subtext: 'Establishing the precise timeline of non-payment helps calculate statutory interest and jurisdiction.',
      actionType: 'details'
    };
    limitation = {
      countdown: 'Within limitation (3 years)',
      caption: 'Statutory claim filing window: 3 years from the date wages fell due under the Limitation Act, 1963.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Employment Contract / Appointment Letter', ready: true, purpose: 'Contractual document establishing employer-employee relationship and salary terms.' },
      { name: 'Bank Account Statements Showing Salary Credits & Default', ready: true, purpose: 'Documentary proof of non-payment of salary for disputed months.' },
      { name: 'Salary Slips / Computation Sheet', ready: true, purpose: 'Breakup of basic salary, allowances, and statutory deductions.' },
      { name: 'Written Demand / Email to HR for Pending Settlement', ready: false, purpose: 'Pre-litigation demand calling upon employer for full and final settlement.' }
    );
  } else if (hasKannadaProperty || hasHindiProperty || hasProperty) {
    matterType = 'GENERAL_CIVIL';
    extractedClaims.push('Suit for Permanent Injunction against Boundary Encroachment & Trespass');
    extractedClaims.push('Declaration of Title & Demarcation of Immovable Property');
    governingStatutes.push('Specific Relief Act, 1963 (Section 34 & 38)', 'Transfer of Property Act, 1882', 'Code of Civil Procedure, 1908 (Order XXXIX)');
    recommendedCourts.push('City Civil Court / Senior Civil Judge Court, Bengaluru');
    plainLanguageSummary = 'Immovable property dispute concerning boundary encroachment, title declaration, or partition of rights.';
    extractedParties.push({ role: 'Plaintiff / Property Owner', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Defendant / Neighboring Occupant', name: 'Encroaching Party / Neighbor' });
    nextAction = {
      step: 'Collate registered sale deeds, Encumbrance Certificate (EC), and revenue survey sketch',
      subtext: 'Demonstrating lawful title and physical possession is required to obtain interim injunction against encroachment.',
      actionType: 'vault'
    };
    limitation = {
      countdown: 'Within limitation (3 to 12 years)',
      caption: '3 years for injunction / damages; 12 years for recovery of possession based on title under Limitation Act, 1963.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Registered Sale Deed / Title Deed / Partition Deed', ready: true, purpose: 'Primary title instrument proving lawful ownership and property boundaries.' },
      { name: 'Encumbrance Certificate (EC) & Property Tax Paid Receipts', ready: true, purpose: 'Government certificate proving unencumbered title and continuous possession.' },
      { name: 'Revenue Survey Sketch / Khata Certificate & Extract', ready: true, purpose: 'Municipal or revenue record depicting exact boundary demarcation.' },
      { name: 'Written Objection Notice / Police Complaint for Trespass', ready: false, purpose: 'Immediate objection asserting resistance to unauthorized construction or encroachment.' }
    );
  } else if (hasKannadaDebt || hasHindiDebt || hasDebt) {
    matterType = 'SUMMARY_CONTRACT_DEBT';
    extractedClaims.push('Summary Suit for Recovery of Liquidated Debt under Order XXXVII CPC');
    extractedClaims.push('Claim for Contractual / Statutory Interest on Defaulted Amount');
    governingStatutes.push('Code of Civil Procedure, 1908 (Order XXXVII)', 'Limitation Act, 1963 (Article 19/21)', 'Indian Contract Act, 1872');
    recommendedCourts.push('City Civil Court / Dedicated Commercial Court, Bengaluru');
    plainLanguageSummary = 'Recovery of liquidated debt or unpaid borrowed funds under summary civil procedure.';
    extractedParties.push({ role: 'Plaintiff / Creditor', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Defendant / Debtor', name: 'Defaulting Debtor' });
    nextAction = {
      step: 'Compile promissory note, bank transfer proof, and formal legal demand notice',
      subtext: 'Order XXXVII CPC requires documentary proof of liquidated debt without disputable oral terms.',
      actionType: 'vault'
    };
    limitation = {
      countdown: 'Within limitation (3 years)',
      caption: '3 years from the date debt fell due or written acknowledgment under Article 19/21 Limitation Act, 1963.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Promissory Note / Loan Agreement / Debt Acknowledgment', ready: true, purpose: 'Signed instrument proving liquidated debt obligation.' },
      { name: 'Bank Statement Proving Disbursement of Funds', ready: true, purpose: 'Proof of actual financial consideration transferred to borrower.' },
      { name: 'Formal Written Demand Notice for Repayment', ready: true, purpose: 'Formal notice putting debtor on notice of default and accrual of interest.' },
      { name: 'Balance Confirmation / Statement of Accounts', ready: false, purpose: 'Ledger record confirming outstanding balance.' }
    );
  } else if (hasKannadaConsumer || hasHindiConsumer || hasConsumer) {
    matterType = 'CONSUMER_COMPLAINT';
    extractedClaims.push('Deficiency in Service & Unfair Trade Practice');
    extractedClaims.push('Claim for Refund, Compensation for Mental Agony & Litigation Costs');
    governingStatutes.push('Consumer Protection Act, 2019 (Section 35)', 'Consumer Protection Act, 2019 (Section 69 - Limitation)');
    recommendedCourts.push('District Consumer Disputes Redressal Commission, Bengaluru Urban');
    plainLanguageSummary = 'Consumer grievance alleging deficiency of goods or services, delayed possession, or medical negligence.';
    extractedParties.push({ role: 'Complainant / Consumer', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Opposite Party / Merchant / Provider', name: 'Service Provider / Builder / Merchant' });
    nextAction = {
      step: 'Review purchase invoice/agreement and formal written deficiency notice sent to seller',
      subtext: 'Consumer Commissions require documentary proof that the merchant was given notice of defect/deficiency.',
      actionType: 'details'
    };
    limitation = {
      countdown: 'Within limitation (2 years)',
      caption: 'Filing window: 2 years from the date cause of action arose under Section 69 Consumer Protection Act, 2019.',
      daysRemaining: 730
    };
    checklist.push(
      { name: 'Tax Invoice / Retail Bill / Builder-Buyer Agreement', ready: true, purpose: 'Proof of consumer relationship, consideration paid, and terms of service.' },
      { name: 'Payment Receipts & Bank Account Statements', ready: true, purpose: 'Proof of full consideration paid to opposite party.' },
      { name: 'Written Complaint / Email Records to Merchant', ready: true, purpose: 'Proof that merchant was formally notified of defect or deficiency.' },
      { name: 'Merchant Rejection / Expert Report / Delay Notice', ready: false, purpose: 'Evidence corroborating deficiency or unrectified defect.' }
    );
  } else if (hasCommercial) {
    matterType = 'COMMERCIAL_DISPUTE';
    extractedClaims.push('Breach of Commercial Agreement & Recovery of Outstanding Invoices');
    extractedClaims.push('Pre-Institution Mediation & Commercial Damages');
    governingStatutes.push('Commercial Courts Act, 2015', 'Indian Contract Act, 1872', 'Specific Relief Act, 1963');
    recommendedCourts.push('Dedicated Commercial Court, Bengaluru');
    plainLanguageSummary = 'Dispute between commercial contracting entities regarding performance, supply, or breach of covenants.';
    extractedParties.push({ role: 'Plaintiff / Commercial Entity', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Defendant / Commercial Vendor', name: 'Defaulting Commercial Entity' });
    nextAction = {
      step: 'Review contract terms, default notice, and mandatory pre-institution mediation requirements',
      subtext: 'Section 12A of Commercial Courts Act 2015 mandates pre-institution mediation before filing suit.',
      actionType: 'details'
    };
    limitation = {
      countdown: 'Within limitation (3 years)',
      caption: '3 years from breach under Limitation Act, 1963; Section 12A pre-institution mediation required.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Executed Commercial Agreement / Purchase Order / SLA', ready: true, purpose: 'Binding commercial contract establishing mutual covenants.' },
      { name: 'Invoices, Delivery Challans & Acceptance Records', ready: true, purpose: 'Proof of goods supplied or services rendered.' },
      { name: 'Notice of Default / Termination & Reply Correspondence', ready: true, purpose: 'Formal communication putting opposite party on breach notice.' },
      { name: 'Statement of Commercial Accounts & Loss Calculation', ready: false, purpose: 'Quantification of direct damages under Section 73 Indian Contract Act.' }
    );
  } else {
    // DYNAMIC GENERALIZED FALLBACK FOR ANY ARBITRARY QUESTION
    matterType = 'GENERAL_CIVIL';

    const cleanSentences = narrativeText
      .split(/[.!?\n\r]+/)
      .map(s => s.trim())
      .filter(s => s.length > 5);

    const primaryGrievanceSentence = cleanSentences[0] || 'Civil grievance requiring legal assessment';
    extractedClaims.push(`Grievance regarding: ${primaryGrievanceSentence.slice(0, 120)}`);
    extractedClaims.push('Remedy for Breach of Legal Duty & Claim for Adjudication');

    governingStatutes.push('Code of Civil Procedure, 1908', 'Specific Relief Act, 1963', 'Limitation Act, 1963');
    recommendedCourts.push('City Civil Court / Competent Civil Jurisdiction, Bengaluru');

    plainLanguageSummary = `Civil legal grievance based on citizen narrative: "${primaryGrievanceSentence.slice(0, 140)}".`;
    extractedParties.push({ role: 'Complainant / Litigant', name: 'Primary Seeker' });
    extractedParties.push({ role: 'Respondent / Opposite Party', name: 'Opposing Party / Named Entity' });

    nextAction = {
      step: 'Consolidate transaction records, communications, and written timeline for advocate appraisal',
      subtext: 'A qualified advocate will review the factual basis to identify specific cause of action and relief.',
      actionType: 'details'
    };
    limitation = {
      countdown: 'Within limitation (3 years)',
      caption: 'General civil suits and breach of contract are subject to a 3-year limitation period from cause of action.',
      daysRemaining: 1095
    };
    checklist.push(
      { name: 'Primary Agreement / Written Correspondence', ready: true, purpose: 'Documents setting forth agreed terms, understanding, or rights.' },
      { name: 'Proof of Financial Consideration or Incident Proof', ready: true, purpose: 'Bank records, receipts, or photos corroborating the grievance.' },
      { name: 'Written Communication / Demand Letter to Opposite Party', ready: true, purpose: 'Proof of calling upon opposite party to resolve dispute.' },
      { name: 'Identity Proof of Complainant', ready: false, purpose: 'Standard Aadhaar / PAN proof for verification.' }
    );
  }

  if (nextAction) {
    nextAction.title = nextAction.title || nextAction.step;
    nextAction.description = nextAction.description || nextAction.subtext;
    nextAction.badge = nextAction.badge || (nextAction.actionType === 'vault' ? 'Urgent' : 'Procedural');
  }

  return {
    matterType,
    extractedClaims,
    extractedParties,
    governingStatutes,
    plainLanguageSummary,
    recommendedCourts,
    nextAction,
    limitation,
    checklist
  };
}

async function handleIntakeProcess(req, res) {
  try {
    const { narrativeText, language = 'en', jurisdictionState = 'Karnataka', jurisdictionDistrict = 'Bengaluru Urban', isConsentGranted } = req.body;

    if (!narrativeText || typeof narrativeText !== 'string' || narrativeText.trim().length < 5) {
      return res.status(400).json({ code: 'INVALID_NARRATIVE', message: 'Grievance narrative must be at least 5 characters long' });
    }

    // DPDP Act Section 6 affirmative consent enforcement
    if (isConsentGranted !== true) {
      return res.status(400).json({
        code: 'DPDP_CONSENT_REQUIRED',
        message: 'Affirmative data principal consent is mandatory under Section 6 of the Digital Personal Data Protection Act, 2023 before grievance ingestion.'
      });
    }

    const parsed = parseGrievanceNarrative(narrativeText, language);
    const structuredFacts = extractStructuredFacts(narrativeText, language, {
      userName: req.user ? req.user.full_name : 'Primary Seeker',
      jurisdictionState,
      jurisdictionDistrict
    });
    const clarifyingQuestions = generateClarifyingQuestions(structuredFacts, language);

    const db = await getDatabase();

    const insertRes = await db.query(
      `INSERT INTO intake_records
       (user_id, narrative_text, language, jurisdiction_state, jurisdiction_district, matter_type,
        extracted_claims, extracted_parties, governing_statutes, plain_language_summary, recommended_courts,
        structured_facts, clarifying_questions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, created_at;`,
      [
        req.user ? req.user.id : null,
        narrativeText,
        language,
        jurisdictionState,
        jurisdictionDistrict,
        parsed.matterType,
        JSON.stringify(parsed.extractedClaims),
        JSON.stringify(parsed.extractedParties),
        JSON.stringify(parsed.governingStatutes),
        parsed.plainLanguageSummary,
        JSON.stringify(parsed.recommendedCourts),
        JSON.stringify(structuredFacts),
        JSON.stringify(clarifyingQuestions)
      ]
    );

    const intakeRecord = insertRes.rows[0];

    // Log DPDP Affirmative Consent Record
    const noticeVersion = `DPDP_NOTICE_V1_${language.toUpperCase()}`;
    const noticeSha = crypto.createHash('sha256').update(noticeVersion + narrativeText).digest('hex');

    if (req.user) {
      await db.query(
        `INSERT INTO consent_records (user_id, notice_version, notice_sha256, client_ip, user_agent, is_granted)
         VALUES ($1, $2, $3, $4, $5, TRUE);`,
        [req.user.id, noticeVersion, noticeSha, req.ip || '127.0.0.1', req.headers['user-agent'] || 'LegalConnect-Client']
      );

      await recordAuditEvent({
        matterId: null,
        actorUserId: req.user.id,
        actionType: 'INTAKE_SUBMITTED',
        entityAffected: 'intake_records',
        entityId: intakeRecord.id,
        currentState: { intakeId: intakeRecord.id, matterType: parsed.matterType },
        clientIp: req.ip || '127.0.0.1'
      });
    }

    return res.status(200).json({
      intakeId: intakeRecord.id,
      matterType: parsed.matterType,
      issueCategory: structuredFacts.issueCategory,
      extractedClaims: parsed.extractedClaims,
      extractedParties: parsed.extractedParties,
      governingStatutes: parsed.governingStatutes,
      plainLanguageSummary: parsed.plainLanguageSummary,
      recommendedCourts: parsed.recommendedCourts,
      structuredFacts,
      clarifyingQuestions,
      confidence: structuredFacts.confidence,
      checklist: parsed.checklist || [],
      nextAction: parsed.nextAction || null,
      limitation: parsed.limitation || null
    });
  } catch (err) {
    return res.status(500).json({ code: 'INTAKE_PROCESSING_FAILED', message: err.message });
  }
}

async function getClarifications(req, res) {
  try {
    const { id } = req.params; // matterId
    const db = await getDatabase();

    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const row = intakeRes.rows[0];
    const clarifyingQuestions = row.clarifying_questions || [];
    const clarificationAnswers = row.clarification_answers || [];
    const structuredFacts = row.structured_facts || {};

    return res.status(200).json({
      matterId: id,
      intakeId: row.id,
      clarifyingQuestions,
      clarificationAnswers,
      structuredFacts,
      isComplete: clarifyingQuestions.length === 0 || (structuredFacts.missingInformation && structuredFacts.missingInformation.length === 0)
    });
  } catch (err) {
    return res.status(500).json({ code: 'GET_CLARIFICATIONS_FAILED', message: err.message });
  }
}

async function submitClarifications(req, res) {
  try {
    const { id } = req.params; // matterId
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ code: 'INVALID_CLARIFICATIONS', message: 'answers array is required' });
    }

    const db = await getDatabase();
    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const intake = intakeRes.rows[0];
    const currentFacts = intake.structured_facts || {};
    const existingAnswers = intake.clarification_answers || [];

    const updatedFacts = applyClarifications(currentFacts, answers);
    const combinedAnswers = [...existingAnswers, ...answers];

    const answeredIds = new Set(combinedAnswers.map(a => a.questionId));
    const currentQuestions = intake.clarifying_questions || [];
    const remainingQuestions = currentQuestions.filter(q => !answeredIds.has(q.id));

    await db.query(
      `UPDATE intake_records
       SET structured_facts = $1,
           clarification_answers = $2,
           clarifying_questions = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4;`,
      [
        JSON.stringify(updatedFacts),
        JSON.stringify(combinedAnswers),
        JSON.stringify(remainingQuestions),
        intake.id
      ]
    );

    await recordAuditEvent({
      matterId: id,
      actorUserId: req.user.id,
      actionType: 'INTAKE_CLARIFICATION_ANSWERED',
      entityAffected: 'intake_records',
      entityId: intake.id,
      currentState: { answersCount: answers.length, remainingQuestions: remainingQuestions.length },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      matterId: id,
      intakeId: intake.id,
      structuredFacts: updatedFacts,
      clarificationAnswers: combinedAnswers,
      clarifyingQuestions: remainingQuestions,
      isComplete: remainingQuestions.length === 0
    });
  } catch (err) {
    return res.status(500).json({ code: 'SUBMIT_CLARIFICATIONS_FAILED', message: err.message });
  }
}

async function getMatterIntake(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const intakeRes = await db.query(
      `SELECT i.* FROM intake_records i
       JOIN case_graph_nodes n ON n.matter_id = $1 AND n.node_type = 'MATTER'
       WHERE (n.properties->>'intakeId')::text = i.id::text OR i.matter_id = $1
       ORDER BY i.created_at DESC LIMIT 1;`,
      [id]
    );

    if (intakeRes.rows.length === 0) {
      return res.status(404).json({ code: 'INTAKE_NOT_FOUND', message: 'No intake record found for this matter' });
    }

    const row = intakeRes.rows[0];
    return res.status(200).json({
      intakeId: row.id,
      matterId: id,
      narrativeText: row.narrative_text,
      language: row.language,
      jurisdictionState: row.jurisdiction_state,
      jurisdictionDistrict: row.jurisdiction_district,
      matterType: row.matter_type,
      extractedClaims: row.extracted_claims,
      extractedParties: row.extracted_parties,
      governingStatutes: row.governing_statutes,
      plainLanguageSummary: row.plain_language_summary,
      recommendedCourts: row.recommended_courts,
      structuredFacts: row.structured_facts || {},
      clarifyingQuestions: row.clarifying_questions || [],
      clarificationAnswers: row.clarification_answers || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (err) {
    return res.status(500).json({ code: 'GET_INTAKE_FAILED', message: err.message });
  }
}

async function handleRecordConsent(req, res) {
  try {
    const { noticeVersion, noticeSha256, isGranted, matterId } = req.body;
    if (!noticeVersion || !noticeSha256 || typeof isGranted !== 'boolean') {
      return res.status(400).json({ code: 'INVALID_CONSENT_PAYLOAD', message: 'noticeVersion, noticeSha256 and isGranted are required' });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO consent_records (user_id, matter_id, notice_version, notice_sha256, client_ip, user_agent, is_granted)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, granted_at;`,
      [req.user.id, matterId || null, noticeVersion, noticeSha256, req.ip || '127.0.0.1', req.headers['user-agent'] || 'Client', isGranted]
    );

    return res.status(201).json({
      consentId: result.rows[0].id,
      recordedAt: result.rows[0].granted_at,
      status: isGranted ? 'ACTIVE' : 'REVOKED'
    });
  } catch (err) {
    return res.status(500).json({ code: 'CONSENT_RECORD_FAILED', message: err.message });
  }
}

async function handleDataPrincipalSummary(req, res) {
  try {
    const userId = req.query.userId || req.user.id;
    const db = await getDatabase();

    const mattersCountRes = await db.query('SELECT COUNT(*) as count FROM matters WHERE primary_seeker_id = $1', [userId]);
    const docsCountRes = await db.query('SELECT COUNT(*) as count FROM evidence_documents WHERE uploaded_by_user_id = $1', [userId]);
    const userRes = await db.query('SELECT email FROM users WHERE id = $1', [userId]);

    return res.status(200).json({
      userId,
      registeredEmail: userRes.rows.length > 0 ? userRes.rows[0].email : '',
      activeMattersCount: parseInt(mattersCountRes.rows[0].count, 10),
      storedDocumentsCount: parseInt(docsCountRes.rows[0].count, 10),
      dpoContact: config.DPO_CONTACT.email,
      erasureEligible: true
    });
  } catch (err) {
    return res.status(500).json({ code: 'DPDP_SUMMARY_FAILED', message: err.message });
  }
}

module.exports = {
  parseGrievanceNarrative,
  handleIntakeProcess,
  handleRecordConsent,
  handleDataPrincipalSummary,
  getClarifications,
  submitClarifications,
  getMatterIntake
};