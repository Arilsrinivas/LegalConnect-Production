/**
 * LegalConnect Consultation Appointments Engine
 */

const { getDatabase } = require('../db');

async function bookAppointment(req, res) {
  try {
    const { advocateId, scheduledTime, durationMinutes = 30, matterId } = req.body;
    if (!advocateId || !scheduledTime) {
      return res.status(400).json({ code: 'INVALID_APPOINTMENT_REQUEST', message: 'advocateId and scheduledTime are required' });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO appointments (litigant_user_id, advocate_user_id, scheduled_time, duration_minutes, matter_id, meeting_link)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *;`,
      [req.user.id, advocateId, scheduledTime, durationMinutes, matterId || null, `https://meet.legalconnect.in/room-${Date.now()}`]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'BOOK_APPOINTMENT_FAILED', message: err.message });
  }
}

async function listAppointments(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT a.*, u_lit.full_name as "litigantName", u_adv.full_name as "advocateName"
       FROM appointments a
       JOIN users u_lit ON a.litigant_user_id = u_lit.id
       JOIN users u_adv ON a.advocate_user_id = u_adv.id
       WHERE a.litigant_user_id = $1 OR a.advocate_user_id = $1
       ORDER BY a.scheduled_time ASC;`,
      [req.user.id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_APPOINTMENTS_FAILED', message: err.message });
  }
}

module.exports = {
  bookAppointment,
  listAppointments
};