/**
 * LegalConnect Authoritative Legal Source Registry
 * Statutory Provenance • Currency Engine • Zero-Hallucination Gatekeeper
 */

const { getDatabase } = require('../db');

async function listStatutes(req, res) {
  try {
    const { actName, section } = req.query;
    const db = await getDatabase();

    let query = 'SELECT * FROM statutory_provisions WHERE is_active = TRUE';
    const params = [];

    if (actName) {
      params.push(`%${actName}%`);
      query += ` AND act_name ILIKE $${params.length}`;
    }
    if (section) {
      params.push(section);
      query += ` AND section_number = $${params.length}`;
    }

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'STATUTES_QUERY_FAILED', message: err.message });
  }
}

async function verifyCitation(req, res) {
  try {
    const { neutralCitation } = req.body;
    const db = await getDatabase();

    const result = await db.query(
      `SELECT neutral_citation, case_title, court_name, judgment_date, is_overruled, ratio_summary
       FROM citations WHERE neutral_citation = $1;`,
      [neutralCitation]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        code: 'UNVERIFIED_CITATION',
        isAuthoritative: false,
        message: 'Citation not found in Authoritative Precedent Registry (Zero-Hallucination Guard)'
      });
    }

    const citation = result.rows[0];
    return res.status(200).json({
      isAuthoritative: true,
      citation
    });
  } catch (err) {
    return res.status(500).json({ code: 'CITATION_VERIFICATION_FAILED', message: err.message });
  }
}

module.exports = {
  listStatutes,
  verifyCitation
};