/**
 * Statutory Ingredients Registry & Dispatcher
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
    case 'SUMMARY_CONTRACT_DEBT':
      return evaluateCommercialBreachIngredients(facts, documents);
    default:
      return {
        statute: 'General Civil / Specific Relief Act, 1963',
        section: 'Section 34 & 38 Specific Relief Act',
        ingredients: [],
        evidentiaryGaps: ['General civil disputes require customized cause of action framing by assigned advocate.'],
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