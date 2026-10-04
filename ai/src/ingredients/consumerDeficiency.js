/**
 * Statutory Ingredients Tree: Consumer Protection Act, 2019 (Deficiency in Service / Defect in Goods)
 * Mandatory Ingredients:
 * I1: Complainant is a "Consumer" under Section 2(7) CPA 2019
 * I2: Occurrence of "Deficiency in Service" (Sec 2(11)) or "Defect in Goods" (Sec 2(10))
 * I3: Loss, damage, or unrectified grievance despite notice under Section 35
 */

const CONSUMER_DEFICIENCY_INGREDIENTS = [
  {
    ingredientNumber: 1,
    name: 'CONSUMER_STATUS',
    description: 'Complainant bought goods or availed services for a consideration paid or promised, not for resale or commercial purpose (Section 2(7)).',
    evaluator: (facts, docs) => {
      const hasInvoice = docs.some(d => ['INVOICE', 'RETAIL_BILL', 'BOOKING_RECEIPT', 'TRANSACTION_RECEIPT'].includes(d.classification));
      if (hasInvoice) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['INVOICE', 'RETAIL_BILL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing tax invoice, booking receipt, or proof of payment of consideration establishing consumer status under Section 2(7).'
      };
    }
  },
  {
    ingredientNumber: 2,
    name: 'DEFICIENCY_OR_DEFECT',
    description: 'Existence of fault, imperfection, shortcoming, or inadequacy in the quality, nature, or manner of performance of service or goods (Section 2(10) / 2(11)).',
    evaluator: (facts, docs) => {
      const hasDefectProof = docs.some(d => ['SERVICE_JOB_SHEET', 'EXPERT_REPORT', 'PHOTOGRAPHIC_EVIDENCE', 'COMPLAINT_TICKET'].includes(d.classification));
      if (hasDefectProof) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['SERVICE_JOB_SHEET', 'COMPLAINT_TICKET'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing service breakdown report, photographic evidence of defect, or customer support grievance ticket.'
      };
    }
  },
  {
    ingredientNumber: 3,
    name: 'GRIEVANCE_NOTICE_AND_UNRECTIFIED_LOSS',
    description: 'Formal notification of defect/deficiency to opposite party and failure to replace, refund, or rectify resulting in consumer loss or injury.',
    evaluator: (facts, docs) => {
      const hasNotice = docs.some(d => ['LEGAL_NOTICE', 'FORMAL_COMPLAINT_EMAIL', 'GRIEVANCE_CORRESPONDENCE'].includes(d.classification));
      if (hasNotice) {
        return { status: 'SATISFIED', substantiatingDoc: docs.find(d => ['LEGAL_NOTICE', 'FORMAL_COMPLAINT_EMAIL'].includes(d.classification))?.id };
      }
      return {
        status: 'PENDING_PROOF',
        gap: 'Missing formal complaint letter or legal notice calling upon provider to rectify deficiency or refund amount.'
      };
    }
  }
];

function evaluateConsumerDeficiencyIngredients(facts = [], documents = []) {
  const ingredients = [];
  const evidentiaryGaps = [];

  for (const item of CONSUMER_DEFICIENCY_INGREDIENTS) {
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
    statute: 'Consumer Protection Act, 2019',
    section: 'Section 35 read with Section 2(7) and 2(11)',
    ingredients,
    evidentiaryGaps,
    isComplete: ingredients.every(i => i.status === 'SATISFIED')
  };
}

module.exports = {
  CONSUMER_DEFICIENCY_INGREDIENTS,
  evaluateConsumerDeficiencyIngredients
};