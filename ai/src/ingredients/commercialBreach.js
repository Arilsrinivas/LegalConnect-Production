/**
 * Statutory Ingredients Tree: Commercial Contract Breach
 * Mandatory Ingredients:
 * I1: Valid commercial contract with mutual consideration (Sec 10 Contract Act)
 * I2: Performance or readiness/willingness to perform by claimant (Sec 51 & 52)
 * I3: Material breach or repudiation by defendant (Sec 39 & 73)
 * I4: Direct, quantifiable financial loss or liquidated damages (Sec 73 & 74)
 */

const COMMERCIAL_BREACH_INGREDIENTS = [
  {
    ingredientNumber: 1,
    name: 'VALID_COMMERCIAL_CONTRACT',
    description: 'Enforceable contract between commercial parties supported by lawful consideration and lawful object (Section 10 & 25 Indian Contract Act 1872).',
    evaluator: (facts, docs) => {
      const hasContract = docs.some(d => ['COMMERCIAL_CONTRACT', 'MASTER_SERVICES_AGREEMENT', 'PURCHASE_ORDER', 'PARTNERSHIP_DEED'].includes(d.classification));
      if (hasContract) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['COMMERCIAL_CONTRACT', 'MASTER_SERVICES_AGREEMENT'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing executed commercial contract, purchase order, or binding master services agreement.'
      };
    }
  },
  {
    ingredientNumber: 2,
    name: 'CLAIMANT_READINESS_AND_PERFORMANCE',
    description: 'Claimant has performed its reciprocal contractual promises or was ready and willing to perform (Section 51 & 52).',
    evaluator: (facts, docs) => {
      const hasPerformance = docs.some(d => ['DELIVERY_CHALLAN', 'MILESTONE_ACCEPTANCE', 'WORK_COMPLETION_CERTIFICATE', 'INVOICE'].includes(d.classification));
      if (hasPerformance) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['DELIVERY_CHALLAN', 'WORK_COMPLETION_CERTIFICATE'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing delivery challan, work completion signoff, or milestone acceptance report proving claimant performance.'
      };
    }
  },
  {
    ingredientNumber: 3,
    name: 'MATERIAL_BREACH_BY_DEFENDANT',
    description: 'Defendant failed to perform obligations, refused payment, or repudiated the contract without legal excuse (Section 39).',
    evaluator: (facts, docs) => {
      const hasDefaultProof = docs.some(d => ['DEFAULT_NOTICE', 'TERMINATION_LETTER', 'BREACH_NOTICE', 'DEMAND_LETTER'].includes(d.classification));
      if (hasDefaultProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['DEFAULT_NOTICE', 'BREACH_NOTICE'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing formal breach notice or default reminder notifying defendant of contractual default.'
      };
    }
  },
  {
    ingredientNumber: 4,
    name: 'QUANTIFIABLE_DAMAGES',
    description: 'Direct compensation for loss or damage which naturally arose in the usual course of things, or agreed liquidated damages (Section 73 & 74).',
    evaluator: (facts, docs) => {
      const hasLossDoc = docs.some(d => ['AUDITED_LOSS_STATEMENT', 'UNPAID_INVOICES', 'DAMAGE_CALCULATION_SHEET'].includes(d.classification));
      if (hasLossDoc) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['AUDITED_LOSS_STATEMENT', 'UNPAID_INVOICES'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing detailed unpaid invoices, financial ledger, or damage computation ledger.'
      };
    }
  }
];

function evaluateCommercialBreachIngredients(facts = [], documents = []) {
  const ingredients = [];
  const evidentiaryGaps = [];

  for (const item of COMMERCIAL_BREACH_INGREDIENTS) {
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
    statute: 'Indian Contract Act, 1872',
    section: 'Section 73 read with Section 39 and 74',
    ingredients,
    evidentiaryGaps,
    isComplete: ingredients.every(i => i.status === 'SATISFIED')
  };
}

module.exports = {
  COMMERCIAL_BREACH_INGREDIENTS,
  evaluateCommercialBreachIngredients
};