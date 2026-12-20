const app = require('../backend/src/server');
const { getDatabase } = require('../backend/src/db');

let initPromise = null;

module.exports = async (req, res) => {
  if (!initPromise) {
    initPromise = getDatabase().catch(err => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return app(req, res);
};
