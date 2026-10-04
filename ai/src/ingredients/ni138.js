/**
 * Statutory Ingredients Tree: Section 138 Negotiable Instruments Act, 1881
 * Mandatory Ingredients:
 * I1: Cheque drawn for discharge of legally enforceable debt/liability
 * I2: Presentation of cheque within 3 months of issuance
 * I3: Dishonour of cheque by bank with return memo
 * I4: Statutory demand notice issued within 30 days of dishonour memo receipt
 * I5: Drawer failure to pay within 15 days of demand notice receipt
 */

const NI138_INGREDIENTS = [
  {
    ingredientNumber: 1,
    name: 'LEGALLY_ENFORCEABLE_DEBT',
    description: 'Drawing of the cheque by drawer on an account maintained by them for discharge, in whole or in part, of a legally enforceable debt or other liability (supported by statutory presumption under Section 139 NI Act).',
    requiredDocTypes: ['CHEQUE', 'LOAN_AGREEMENT', 'COMMERCIAL_INVOICE', 'CONTRACT', 'LEDGER'],
    evaluator: (facts, docs) => {
      const hasChequeDoc = docs.some(d => ['CHEQUE', 'CHEQUE_LEAF', 'BANK_CHEQUE'].includes(d.classification));
      const hasDebtProof = docs.some(d => ['INVOICE', 'CONTRACT', 'LOAN_AGREEMENT', 'LEDGER', 'WORK_ORDER'].includes(d.classification)) ||
        facts.some(f => f.type === 'TRANSACTION_ASSERTION' && f.amount > 0);

      if (hasChequeDoc && hasDebtProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['CHEQUE', 'CHEQUE_LEAF'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing verified cheque leaf copy or primary proof of legally enforceable underlying debt/consideration.'
      };
    }
  },
  {
    ingredientNumber: 2,
    name: 'PRESENTATION_WITHIN_VALIDITY',
    description: 'Presentation of the cheque to the drawee bank within its period of validity (3 months from date of drawal as per RBI notification).',
    requiredDocTypes: ['CHEQUE', 'BANK_DEPOSIT_SLIP', 'BANK_MEMO'],
    evaluator: (facts, docs) => {
      const hasDepositSlip = docs.some(d => ['DEPOSIT_SLIP', 'PAY_IN_SLIP', 'BANK_MEMO'].includes(d.classification));
      const timelineFact = facts.find(f => f.type === 'CHEQUE_PRESENTATION_DATE');

      if (hasDepositSlip || (timelineFact && timelineFact.presentedWithinMonths <= 3)) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['DEPOSIT_SLIP', 'PAY_IN_SLIP', 'BANK_MEMO'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing bank deposit pay-in slip proving presentation of cheque within statutory 3-month validity window.'
      };
    }
  },
  {
    ingredientNumber: 3,
    name: 'DISHONOUR_RETURN_MEMO',
    description: 'Cheque returned unpaid by the bank due to insufficiency of funds or exceeding arranged amount, evidenced by bank return memo (presumption of dishonour under Section 146 NI Act).',
    requiredDocTypes: ['BANK_MEMO', 'RETURN_MEMO', 'DISHONOUR_SLIP'],
    evaluator: (facts, docs) => {
      const memoDoc = docs.find(d => ['BANK_MEMO', 'RETURN_MEMO', 'DISHONOUR_SLIP'].includes(d.classification));
      if (memoDoc) {
        return { status: 'SATISFIED', substantiatingDoc: memoDoc.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Mandatory bank dishonour return memo with official bank seal/code is missing. Presumption under Section 146 cannot be invoked.'
      };
    }
  },
  {
    ingredientNumber: 4,
    name: 'STATUTORY_DEMAND_NOTICE',
    description: 'Payee or holder in due course made a demand for the payment of the cheque amount by giving a notice in writing to the drawer within thirty days of the receipt of information from the bank regarding the return of the cheque as unpaid.',
    requiredDocTypes: ['LEGAL_NOTICE', 'POSTAL_RECEIPT', 'SPEED_POST_RECEIPT'],
    evaluator: (facts, docs) => {
      const hasNotice = docs.some(d => ['LEGAL_NOTICE', 'STATUTORY_DEMAND_NOTICE'].includes(d.classification));
      const hasPostalProof = docs.some(d => ['POSTAL_RECEIPT', 'SPEED_POST_RECEIPT', 'COURIER_RECEIPT', 'EMAIL_NOTICE'].includes(d.classification));

      if (hasNotice && hasPostalProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['POSTAL_RECEIPT', 'SPEED_POST_RECEIPT'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing written statutory demand notice copy or registered postal dispatch receipt proving notice dispatch within 30 days.'
      };
    }
  },
  {
    ingredientNumber: 5,
    name: 'FAILURE_TO_PAY_15_DAYS',
    description: 'Drawer of such cheque failed to make the payment of the said amount of money to the payee or holder in due course within fifteen days of the receipt of the said notice.',
    requiredDocTypes: ['TRACKING_REPORT', 'POSTAL_ACKNOWLEDGEMENT', 'NON_PAYMENT_AFFIDAVIT'],
    evaluator: (facts, docs) => {
      const hasTracking = docs.some(d => ['TRACKING_REPORT', 'DELIVERY_REPORT', 'POSTAL_ACKNOWLEDGEMENT'].includes(d.classification));
      const factNonPayment = facts.some(f => f.type === 'NON_PAYMENT_ASSERTION' && f.daysSinceDelivery >= 15);

      if (hasTracking || factNonPayment) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['TRACKING_REPORT', 'DELIVERY_REPORT', 'POSTAL_ACKNOWLEDGEMENT'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing India Post tracking delivery report / signed acknowledgement card establishing exact date of notice receipt to commence 15-day statutory window.'
      };
    }
  }
];

function evaluateNI138Ingredients(facts = [], documents = []) {
  const ingredients = [];
  const evidentiaryGaps = [];

  for (const item of NI138_INGREDIENTS) {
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

  const allSatisfied = ingredients.every(i => i.status === 'SATISFIED');

  return {
    statute: 'Negotiable Instruments Act, 1881',
    section: 'Section 138',
    ingredients,
    evidentiaryGaps,
    isComplete: allSatisfied
  };
}

module.exports = {
  NI138_INGREDIENTS,
  evaluateNI138Ingredients
};