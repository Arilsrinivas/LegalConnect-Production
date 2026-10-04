/**
 * LegalConnect Verified Advocate Directory
 * Strictly Compliant with Bar Council of India Rule 36:
 * Zero Star Ratings • Zero Reviews • Zero Sponsored Rankings • Pure Factual Search
 */

const { getDatabase } = require('../db');

async function listAdvocates(req, res) {
  try {
    const { court, practiceArea, language, barState = 'Karnataka' } = req.query;
    const db = await getDatabase();

    let query = `
      SELECT 
        a.id,
        u.full_name as "fullName",
        a.bar_enrolment_no as "barEnrolmentNo",
        a.bar_state as "barState",
        EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
        a.primary_court as "primaryCourt",
        a.admitted_courts as "admittedCourts",
        a.academic_degrees as "academicDegrees",
        a.practice_areas as "practiceAreas",
        a.languages_spoken as "languagesSpoken",
        a.verification_status as "verificationStatus",
        a.is_accepting_matters as "isAcceptingMatters"
      FROM advocates a
      JOIN users u ON a.id = u.id
      WHERE u.is_active = TRUE
    `;
    const params = [];

    if (court) {
      params.push(`%${court}%`);
      query += ` AND (a.primary_court ILIKE $${params.length} OR $${params.length} = ANY(a.admitted_courts))`;
    }

    if (practiceArea) {
      params.push(practiceArea);
      query += ` AND $${params.length} = ANY(a.practice_areas)`;
    }

    if (language) {
      params.push(language);
      query += ` AND $${params.length} = ANY(a.languages_spoken)`;
    }

    if (barState) {
      params.push(barState);
      query += ` AND a.bar_state = $${params.length}`;
    }

    // BCI Rule 36 Strict Ordering: Natural chronological enrolment order (Zero sponsored/paid prominence)
    query += ' ORDER BY a.enrolment_date ASC;';

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'ADVOCATES_QUERY_FAILED', message: err.message });
  }
}

async function getAdvocateProfile(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const query = `
      SELECT 
        a.id,
        u.full_name as "fullName",
        a.bar_enrolment_no as "barEnrolmentNo",
        a.bar_state as "barState",
        EXTRACT(YEAR FROM a.enrolment_date)::int as "enrolmentYear",
        a.primary_court as "primaryCourt",
        a.admitted_courts as "admittedCourts",
        a.academic_degrees as "academicDegrees",
        a.practice_areas as "practiceAreas",
        a.languages_spoken as "languagesSpoken",
        a.verification_status as "verificationStatus",
        a.is_accepting_matters as "isAcceptingMatters"
      FROM advocates a
      JOIN users u ON a.id = u.id
      WHERE a.id = $1 AND u.is_active = TRUE;
    `;

    const result = await db.query(query, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'ADVOCATE_NOT_FOUND', message: 'Verified advocate profile not found' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'ADVOCATE_GET_FAILED', message: err.message });
  }
}

async function submitVerification(req, res) {
  try {
    const barEnrolmentNo = req.body.barEnrolmentNo || req.body.barCouncilNumber || 'KAR/0000/2020';
    const barState = req.body.barState || req.body.barStateCode || 'Karnataka';
    const enrolmentYear = req.body.enrolmentYear || 2020;
    const enrolmentDate = req.body.enrolmentDate || `${enrolmentYear}-01-01`;
    const primaryCourt = req.body.primaryCourt || (req.body.courtComplexes && req.body.courtComplexes[0]) || 'District Court';
    const admittedCourts = req.body.admittedCourts || req.body.courtComplexes || [];
    const academicDegrees = req.body.academicDegrees || ['LL.B'];
    const practiceAreas = req.body.practiceAreas || [];
    const languagesSpoken = req.body.languagesSpoken || ['en'];

    const db = await getDatabase();

    // Upsert into advocates table
    const result = await db.query(
      `INSERT INTO advocates 
       (id, bar_enrolment_no, bar_state, enrolment_date, primary_court, admitted_courts, academic_degrees, practice_areas, languages_spoken, verification_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING')
       ON CONFLICT (id) DO UPDATE SET
         bar_enrolment_no = EXCLUDED.bar_enrolment_no,
         bar_state = EXCLUDED.bar_state,
         enrolment_date = EXCLUDED.enrolment_date,
         primary_court = EXCLUDED.primary_court,
         admitted_courts = EXCLUDED.admitted_courts,
         academic_degrees = EXCLUDED.academic_degrees,
         practice_areas = EXCLUDED.practice_areas,
         languages_spoken = EXCLUDED.languages_spoken,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *;`,
      [req.user.id, barEnrolmentNo, barState, enrolmentDate, primaryCourt, admittedCourts, academicDegrees, practiceAreas, languagesSpoken]
    );

    return res.status(200).json({ message: 'Verification details submitted for Bar Council appraisal', advocate: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'VERIFICATION_SUBMIT_FAILED', message: err.message });
  }
}

module.exports = {
  listAdvocates,
  getAdvocateProfile,
  submitVerification
};