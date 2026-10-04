/**
 * Statutory Ingredients Tree: Tenancy Security Deposit Dispute
 * Mandatory Ingredients:
 * I1: Valid Lease/Tenancy Agreement and proof of security deposit paid
 * I2: Lawful termination of tenancy and handover of vacant possession
 * I3: Demand for refund of security deposit
 * I4: Landlord failure/refusal to refund deposit within 30 days without itemized lawful damage deductions
 */

const TENANCY_DEPOSIT_INGREDIENTS = [
  {
    ingredientNumber: 1,
    name: 'TENANCY_AND_DEPOSIT_PAYMENT',
    description: 'Valid rental agreement establishing tenancy and proof of payment of refundable security deposit to landlord.',
    evaluator: (facts, docs) => {
      const hasAgreement = docs.some(d => ['RENTAL_AGREEMENT', 'LEASE_DEED', 'TENANCY_CONTRACT'].includes(d.classification));
      const hasPaymentProof = docs.some(d => ['DEPOSIT_RECEIPT', 'BANK_TRANSFER_RECEIPT', 'CHEQUE_COPY'].includes(d.classification)) ||
        facts.some(f => f.type === 'DEPOSIT_PAID_ASSERTION');

      if (hasAgreement && hasPaymentProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['RENTAL_AGREEMENT', 'LEASE_DEED'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing registered or executed rental agreement copy and bank transfer/receipt proof of security deposit payment.'
      };
    }
  },
  {
    ingredientNumber: 2,
    name: 'SURRENDER_OF_VACANT_POSSESSION',
    description: 'Lawful vacation of premises with due notice and surrender of vacant possession/keys to the landlord.',
    evaluator: (facts, docs) => {
      const hasVacateProof = docs.some(d => ['KEY_HANDOVER_RECEIPT', 'MOVE_OUT_INSPECTION', 'VACATING_NOTICE_CONFIRMATION'].includes(d.classification)) ||
        facts.some(f => f.type === 'POSSESSION_SURRENDER_ASSERTION');

      if (hasVacateProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['KEY_HANDOVER_RECEIPT', 'MOVE_OUT_INSPECTION'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing written key handover receipt, move-out inspection acknowledgment, or vacancy confirmation from landlord.'
      };
    }
  },
  {
    ingredientNumber: 3,
    name: 'FORMAL_REFUND_DEMAND',
    description: 'Written communication/demand notice calling upon landlord to refund the security deposit with bank account details.',
    evaluator: (facts, docs) => {
      const hasDemand = docs.some(d => ['LEGAL_NOTICE', 'REFUND_DEMAND_LETTER', 'DEMAND_EMAIL', 'WHATSAPP_NOTICE'].includes(d.classification));
      if (hasDemand) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['LEGAL_NOTICE', 'REFUND_DEMAND_LETTER', 'DEMAND_EMAIL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing formal written demand notice or email calling upon landlord to refund deposit within statutory/contractual period.'
      };
    }
  },
  {
    ingredientNumber: 4,
    name: 'UNJUSTIFIED_WITHHOLDING',
    description: 'Failure or refusal of the landlord to refund the deposit within thirty days of vacancy, without providing an itemized statement of lawful repair deductions.',
    evaluator: (facts, docs) => {
      const hasBankStatement = docs.some(d => ['BANK_STATEMENT', 'REFUSAL_EMAIL'].includes(d.classification)) ||
        facts.some(f => f.type === 'NON_REFUND_ASSERTION');

      if (hasBankStatement) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['BANK_STATEMENT', 'REFUSAL_EMAIL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing bank statement demonstrating non-receipt of refund or landlord refusal response lacking itemized receipts.'
      };
    }
  }
];

function evaluateTenancyDepositIngredients(facts = [], documents = []) {
  const ingredients = [];
  const evidentiaryGaps = [];

  for (const item of TENANCY_DEPOSIT_INGREDIENTS) {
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
    statute: 'Karnataka Rent Act, 1999 / Indian Contract Act, 1872',
    section: 'Section 73 Indian Contract Act read with State Tenancy Norms',
    ingredients,
    evidentiaryGaps,
    isComplete: ingredients.every(i => i.status === 'SATISFIED')
  };
}

module.exports = {
  TENANCY_DEPOSIT_INGREDIENTS,
  evaluateTenancyDepositIngredients
};