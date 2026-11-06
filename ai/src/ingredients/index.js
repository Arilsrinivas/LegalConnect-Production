/**
 * Statutory Ingredients Registry & Dispatcher
 * Multilingual & Multi-domain Statutory Ingredient Decomposition
 */

const { evaluateNI138Ingredients } = require('./ni138');
const { evaluateWageTheftIngredients } = require('./wageTheft');
const { evaluateTenancyDepositIngredients } = require('./tenancyDeposit');
const { evaluateConsumerDeficiencyIngredients } = require('./consumerDeficiency');
const { evaluateCommercialBreachIngredients } = require('./commercialBreach');

function evaluateIngredients(matterType, facts = [], documents = []) {
  switch (matterType) {
    case 'CHEQUE_DISHONOUR_NI138':
      return evaluateNI138Ingredients(facts, documents);

    case 'EMPLOYMENT_DISPUTE':
      return evaluateWageTheftIngredients(facts, documents);

    case 'TENANCY_DISPUTE':
      return evaluateTenancyDepositIngredients(facts, documents);

    case 'CONSUMER_COMPLAINT':
      return evaluateConsumerDeficiencyIngredients(facts, documents);

    case 'COMMERCIAL_DISPUTE':
      return evaluateCommercialBreachIngredients(facts, documents);

    case 'SUMMARY_CONTRACT_DEBT':
      return {
        statute: 'Code of Civil Procedure, 1908 (Order XXXVII)',
        section: 'Order XXXVII Rule 1 & 2 read with Article 19/21 Limitation Act',
        ingredients: [
          {
            ingredientNumber: 1,
            description: 'Liquidated demand of money arising on a written contract, enactment, or promissory note.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('note') || (d.file_name || d.fileName || '').toLowerCase().includes('agreement')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 2,
            description: 'Proof of disbursement of loan consideration to debtor.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('statement') || (d.file_name || d.fileName || '').toLowerCase().includes('bank')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 3,
            description: 'Service of written demand notice calling for repayment within reasonable notice period.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('notice')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 4,
            description: 'Failure or refusal of debtor to pay admitted debt within limitation period.',
            status: 'PENDING_PROOF',
            substantiatingDocumentId: null
          }
        ],
        evidentiaryGaps: [
          '[Ingredient 1 - Liquidated Debt]: Missing signed promissory note or loan agreement.',
          '[Ingredient 2 - Consideration]: Missing bank account statement proving financial disbursement.',
          '[Ingredient 3 - Demand Notice]: Missing formal demand notice served upon borrower.'
        ],
        isComplete: false
      };

    case 'CRIMINAL_DEFENSE':
      return {
        statute: 'Information Technology Act, 2000 / Bharatiya Nyaya Sanhita, 2023',
        section: 'Section 66C/66D IT Act read with Section 318 BNS (Cheating)',
        ingredients: [
          {
            ingredientNumber: 1,
            description: 'Deceptive or fraudulent communication originating by electronic computer or telecommunication device.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('chat') || (d.file_name || d.fileName || '').toLowerCase().includes('screenshot')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 2,
            description: 'Dishonest inducement causing unauthorized transfer of property or electronic funds.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('statement') || (d.file_name || d.fileName || '').toLowerCase().includes('bank')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 3,
            description: 'Formal reporting and generation of crime acknowledgement on National Cyber Crime Reporting Portal (1930 / cybercrime.gov.in).',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('portal') || (d.file_name || d.fileName || '').toLowerCase().includes('fir')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 4,
            description: 'Admissibility of electronic records and digital screenshots certified under Section 63 Bharatiya Sakshya Adhiniyam, 2023.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('bsa') || (d.file_name || d.fileName || '').toLowerCase().includes('certificate')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          }
        ],
        evidentiaryGaps: [
          '[Ingredient 1 - Electronic Deception]: Missing digital screenshots of phishing messages, chat logs, or spoofed URLs.',
          '[Ingredient 2 - Unauthorized Debit]: Missing bank statement showing transaction UTR reference.',
          '[Ingredient 3 - Portal Acknowledgment]: Missing cybercrime portal complaint acknowledgement copy.'
        ],
        isComplete: false
      };

    case 'FAMILY_MATRIMONIAL':
      return {
        statute: 'Hindu Marriage Act, 1955 / Protection of Women from Domestic Violence Act, 2005',
        section: 'Section 13 HMA / Section 12 DV Act',
        ingredients: [
          {
            ingredientNumber: 1,
            description: 'Solemnization of lawful marriage under applicable personal or civil marriage enactments.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('marriage') || (d.file_name || d.fileName || '').toLowerCase().includes('certificate')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 2,
            description: 'Substantiation of statutory grounds (cruelty, continuous desertion for 2+ years, or non-cohabitation).',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('timeline') || (d.file_name || d.fileName || '').toLowerCase().includes('report')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 3,
            description: 'Disclosure of assets, liabilities, and monthly income statements for maintenance and custody assessment.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('salary') || (d.file_name || d.fileName || '').toLowerCase().includes('itr')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          }
        ],
        evidentiaryGaps: [
          '[Ingredient 1 - Marriage Solemnization]: Missing marriage registration certificate or wedding ceremony proof.',
          '[Ingredient 2 - Matrimonial Grounds]: Missing documentary chronology of matrimonial discord or desertion.',
          '[Ingredient 3 - Income Affidavits]: Missing income tax returns and salary slips for maintenance assessment.'
        ],
        isComplete: false
      };

    case 'MOTOR_ACCIDENT_CLAIMS':
      return {
        statute: 'Motor Vehicles Act, 1988 (Section 166)',
        section: 'Section 166 read with Section 146 & 147 Motor Vehicles Act',
        ingredients: [
          {
            ingredientNumber: 1,
            description: 'Involvement of motor vehicle arising out of use in a public road or place.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('fir') || (d.file_name || d.fileName || '').toLowerCase().includes('dar')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 2,
            description: 'Actionable rashness, negligence, or statutory liability attributable to driver of offending vehicle.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('panchanama') || (d.file_name || d.fileName || '').toLowerCase().includes('fir')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 3,
            description: 'Resultant bodily injury, permanent disability, medical expense, or loss of earnings.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('discharge') || (d.file_name || d.fileName || '').toLowerCase().includes('bill')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 4,
            description: 'Valid third-party insurance policy indemnifying owner and insurer against statutory claims.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('insurance') || (d.file_name || d.fileName || '').toLowerCase().includes('policy')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          }
        ],
        evidentiaryGaps: [
          '[Ingredient 1 - Police Accident Report]: Missing Police FIR, Spot Panchanama, or Detailed Accident Report (DAR).',
          '[Ingredient 2 - Medical Treatment Records]: Missing hospital discharge summary and original medical expense bills.',
          '[Ingredient 3 - Vehicular Insurance]: Missing insurance certificate and vehicle registration copy.'
        ],
        isComplete: false
      };

    default:
      return {
        statute: 'Specific Relief Act, 1963 / Code of Civil Procedure, 1908',
        section: 'Section 34 & 38 Specific Relief Act read with Order XXXIX CPC',
        ingredients: [
          {
            ingredientNumber: 1,
            description: 'Lawful legal character, contractual right, or property title of claimant.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('deed') || (d.file_name || d.fileName || '').toLowerCase().includes('agreement')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 2,
            description: 'Actionable interference, breach of duty, or denial of legal right by opposite party.',
            status: documents.some(d => (d.file_name || d.fileName || '').toLowerCase().includes('notice') || (d.file_name || d.fileName || '').toLowerCase().includes('letter')) ? 'SATISFIED' : 'PENDING_PROOF',
            substantiatingDocumentId: null
          },
          {
            ingredientNumber: 3,
            description: 'Accrual of cause of action within the statutory limitation period under Limitation Act, 1963.',
            status: 'PENDING_PROOF',
            substantiatingDocumentId: null
          }
        ],
        evidentiaryGaps: [
          '[Ingredient 1 - Legal Right]: Missing title deed, agreement, or documentary basis establishing claimant rights.',
          '[Ingredient 2 - Actionable Breach]: Missing formal notice of objection or demand served upon opposite party.'
        ],
        isComplete: false
      };
  }
}

module.exports = {
  evaluateIngredients,
  evaluateNI138Ingredients,
  evaluateWageTheftIngredients,
  evaluateTenancyDepositIngredients,
  evaluateConsumerDeficiencyIngredients,
  evaluateCommercialBreachIngredients
};
