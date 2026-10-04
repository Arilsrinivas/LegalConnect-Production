/**
 * Statutory Ingredients Tree: Payment of Wages Act, 1936 / Wage Theft
 * Mandatory Ingredients:
 * I1: Establishment of Employer-Employee / Master-Servant Relationship
 * I2: Accrual of earned wages for completed wage period (Sec 3 & 4)
 * I3: Unauthorized withholding, delayed payment, or deduction beyond statutory date (Sec 5 & 7)
 * I4: Absence of lawful statutory justification for deduction under Section 7(2)
 */

const WAGE_THEFT_INGREDIENTS = [
  {
    ingredientNumber: 1,
    name: 'EMPLOYMENT_RELATIONSHIP',
    description: 'Existence of an employer-employee relationship governed by an appointment order, employment contract, or proven course of employment (Section 1(4) & 2(i)).',
    evaluator: (facts, docs) => {
      const hasProof = docs.some(d => ['APPOINTMENT_LETTER', 'OFFER_LETTER', 'EMPLOYMENT_CONTRACT', 'EMPLOYEE_ID'].includes(d.classification));
      if (hasProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['APPOINTMENT_LETTER', 'EMPLOYMENT_CONTRACT'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing formal appointment letter, employment agreement, or employer-issued employee credential.'
      };
    }
  },
  {
    ingredientNumber: 2,
    name: 'EARNED_WAGES_ACCRUAL',
    description: 'Accrual of earned wages for work performed during a designated wage period not exceeding one month (Section 3 & 4).',
    evaluator: (facts, docs) => {
      const hasSalaryProof = docs.some(d => ['PAYSLIP', 'SALARY_SLIP', 'ATTENDANCE_LOG', 'TIMESHEET'].includes(d.classification));
      if (hasSalaryProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['PAYSLIP', 'SALARY_SLIP'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing monthly payslips, timesheet approvals, or attendance register copies demonstrating earned wage accrual.'
      };
    }
  },
  {
    ingredientNumber: 3,
    name: 'UNLAWFUL_WITHHOLDING_OR_DELAY',
    description: 'Non-payment, unauthorized deduction, or unlawful withholding of wages beyond the 7th or 10th day after the wage period (Section 5).',
    evaluator: (facts, docs) => {
      const hasBankStatement = docs.some(d => ['BANK_STATEMENT', 'DEMAND_EMAIL', 'SALARY_DUE_NOTICE'].includes(d.classification));
      if (hasBankStatement) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['BANK_STATEMENT', 'DEMAND_EMAIL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing bank account statement proving non-credit of salary or written employer communication withholding wages.'
      };
    }
  },
  {
    ingredientNumber: 4,
    name: 'LACK_OF_STATUTORY_AUTHORIZATION',
    description: 'Absence of lawful statutory justification for deduction specified under Section 7(2) of the Payment of Wages Act (e.g., absence of written employee consent, court order, or statutory tax mandate).',
    evaluator: (facts, docs) => {
      const hasRebuttal = docs.some(d => ['TERMINATION_NOTICE', 'PROTEST_LETTER', 'REBUTTAL_EMAIL'].includes(d.classification)) ||
        facts.some(f => f.type === 'NO_AUTHORIZATION_ASSERTION');
      if (hasRebuttal) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['PROTEST_LETTER', 'REBUTTAL_EMAIL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing statement/protest record establishing that withheld salary was not a lawful authorized deduction under Section 7(2).'
      };
    }
  }
];

function evaluateWageTheftIngredients(facts = [], documents = []) {
  const ingredients = [];
  const evidentiaryGaps = [];

  for (const item of WAGE_THEFT_INGREDIENTS) {
    const res = item.evaluator(facts, documents);
    ingredients.push({
      ingredientNumber: item.ingredientNumber,
      description: item.description,
      status: res.status,
      substantiatingDocumentId: res.substantiatingDoc || null
    });

    if (res.status === 'PENDING_PROOF') {
      evidentiaryGaps.push(`[Ingredient ${item.ingredientNumber} - ${item.name}]: ${res.gap}`);
    }
  }

  return {
    statute: 'Payment of Wages Act, 1936',
    section: 'Section 15 read with Section 5 and 7',
    ingredients,
    evidentiaryGaps,
    isComplete: ingredients.every(i => i.status === 'SATISFIED')
  };
}

module.exports = {
  WAGE_THEFT_INGREDIENTS,
  evaluateWageTheftIngredients
};