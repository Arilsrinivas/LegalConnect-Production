/**
 * LegalConnect Dynamic Intake Generalization Test Suite
 * Verifies that the grievance intake engine dynamically handles ANY arbitrary citizen narrative
 * without falling back to hardcoded demo data (cheque dishonour).
 */

const assert = require('assert');
const { parseGrievanceNarrative } = require('../src/modules/intake');
const { extractStructuredFacts } = require('../../ai/src/intakeExtraction');
const { evaluateIngredients } = require('../../ai/src/ingredients');
const { calculateLimitation } = require('../../ai/src/limitationEngine');

console.log('================================================================');
console.log('LEGALCONNECT DYNAMIC INTAKE GENERALIZATION TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  [PASS] ${description}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${description}:`, err.message);
    failed++;
  }
}

async function runTests() {
  // 1. Cyber fraud narrative
  test('Cyber Fraud: Correctly classifies UPI phishing scam with IT Act & Golden Hour', () => {
    const text = 'I received a fake link on Telegram pretending to be electricity bill update and lost 75,000 rupees via unauthorized UPI transfer from my bank.';
    const result = parseGrievanceNarrative(text, 'en');
    
    assert.strictEqual(result.matterType, 'CRIMINAL_DEFENSE');
    assert(result.governingStatutes.some(s => s.includes('Information Technology Act') || s.includes('Bharatiya Nyaya Sanhita')));
    assert(result.recommendedCourts.some(c => c.includes('Cyber Crime Police Station') || c.includes('ACJM')));
    assert(result.limitation.countdown.includes('Immediate') || result.limitation.countdown.includes('Golden Hour'));
    assert(result.nextAction.title.includes('1930') || result.nextAction.title.includes('cybercrime.gov.in') || result.nextAction.description.includes('lien'));
    assert(result.checklist.some(d => d.name.includes('Bank Statement') || d.name.includes('UTR')));
  });

  // 2. Matrimonial dispute narrative
  test('Matrimonial Dispute: Classifies divorce & maintenance with continuing limitation', () => {
    const text = 'My spouse deserted me 6 months ago, refuses to communicate, and has stopped providing financial maintenance for our minor child.';
    const result = parseGrievanceNarrative(text, 'en');
    
    assert.strictEqual(result.matterType, 'FAMILY_MATRIMONIAL');
    assert(result.governingStatutes.some(s => s.includes('Hindu Marriage Act') || s.includes('Code of Criminal Procedure') || s.includes('Bharatiya Nagarik Suraksha Sanhita')));
    assert(result.recommendedCourts.some(c => c.includes('Family Court')));
    assert(result.limitation.countdown.includes('Continuing'));
    assert(result.checklist.some(d => d.name.includes('Marriage') || d.name.includes('Income')));
  });

  // 3. Motor accident claim narrative
  test('Motor Accident Claim: Classifies accident with 6-month statutory MACT limitation', () => {
    const text = 'I was struck by a rashly driven commercial truck at an intersection, sustained compound fractures, and the insurer is disputing third-party liability.';
    const result = parseGrievanceNarrative(text, 'en');
    
    assert.strictEqual(result.matterType, 'MOTOR_ACCIDENT_CLAIMS');
    assert(result.governingStatutes.some(s => s.includes('Motor Vehicles Act')));
    assert(result.recommendedCourts.some(c => c.includes('MACT') || c.includes('Motor Accident Claims Tribunal')));
    assert.strictEqual(result.limitation.daysRemaining, 180);
    assert(result.checklist.some(d => d.name.includes('FIR') || d.name.includes('Detailed Accident Report')));
  });

  // 4. Summary debt recovery narrative
  test('Summary Contract Debt: Classifies promissory note loan default under Order XXXVII CPC', () => {
    const text = 'My colleague borrowed 4 lakh rupees with an executed demand promissory note and written repayment agreement, but has now defaulted on the due date.';
    const result = parseGrievanceNarrative(text, 'en');
    
    assert.strictEqual(result.matterType, 'SUMMARY_CONTRACT_DEBT');
    assert(result.governingStatutes.some(s => s.includes('Order XXXVII') || s.includes('Limitation Act')));
    assert(result.checklist.some(d => d.name.includes('Promissory Note')));
  });

  // 5. Arbitrary unique question (General Civil fallback)
  test('Arbitrary Legal Question: Dynamically extracts user sentence without cheque hardcoding', () => {
    const text = 'The municipal council unlawfully sealed my commercial warehouse without serving prior statutory show-cause notice under the Municipal Corporation Act.';
    const result = parseGrievanceNarrative(text, 'en');
    
    assert.notStrictEqual(result.matterType, 'CHEQUE_DISHONOUR_NI138');
    assert(result.extractedClaims.length > 0);
    assert(result.extractedClaims[0].includes('municipal council unlawfully sealed') || result.extractedClaims[0].includes('Grievance regarding'));
    assert(result.plainLanguageSummary.includes('municipal council'));
    assert(result.checklist.length >= 3);
    assert(result.recommendedCourts.length > 0);
  });

  // 6. Ingredient decomposition verification for new categories
  test('Ingredients Engine: Evaluates statutory ingredients for criminal, family, and motor accident categories', () => {
    const mactIngredients = evaluateIngredients('MOTOR_ACCIDENT_CLAIMS', {}, []);
    assert(mactIngredients.ingredients.some(i => i.description.includes('motor vehicle')));

    const cyberIngredients = evaluateIngredients('CRIMINAL_DEFENSE', {}, []);
    assert(cyberIngredients.ingredients.some(i => i.description.includes('electronic') || i.description.includes('transfer')));

    const familyIngredients = evaluateIngredients('FAMILY_MATRIMONIAL', {}, []);
    assert(familyIngredients.ingredients.some(i => i.description.includes('marriage') || i.description.includes('Maintenance')));
  });

  // 7. Limitation calculation verification for new categories
  test('Limitation Engine: Evaluates exact deadlines for MACT, criminal defense, and continuing family claims', () => {
    const mactLim = calculateLimitation({ matterType: 'MOTOR_ACCIDENT_CLAIMS', causeOfActionDate: '2026-01-01' });
    assert(mactLim.daysRemaining !== undefined);
    assert(mactLim.governingArticle.includes('Section 166(3)'));

    const familyLim = calculateLimitation({ matterType: 'FAMILY_MATRIMONIAL', isContinuingDispute: true });
    assert.strictEqual(familyLim.status, 'EXEMPT_OR_CONTINUING');
    assert(familyLim.governingArticle.includes('Section 22'));

    const cyberLim = calculateLimitation({ matterType: 'CRIMINAL_DEFENSE', causeOfActionDate: '2026-01-01' });
    assert(cyberLim.daysRemaining !== undefined);
    assert(cyberLim.governingArticle.includes('Article 113') || cyberLim.governingArticle.includes('Section 66'));
  });

  console.log(`\n================================================================`);
  console.log(`GENERALIZATION TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal error in tests:', err);
  process.exit(1);
});
