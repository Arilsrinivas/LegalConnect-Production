/**
 * LegalConnect In-App Notification Engine
 */

const { getDatabase } = require('../db');

async function listNotifications(req, res) {
  try {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT id, matter_id as "matterId", title, message, notification_type as "notificationType", is_read as "isRead", created_at as "createdAt"
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50;`,
      [req.user.id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'NOTIFICATIONS_QUERY_FAILED', message: err.message });
  }
}

async function markAsRead(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();
    await db.query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2;', [id, req.user.id]);
    return res.status(200).json({ message: 'Notification marked as read' });
  } catch (err) {
    return res.status(500).json({ code: 'NOTIFICATION_UPDATE_FAILED', message: err.message });
  }
}

module.exports = {
  listNotifications,
  markAsRead
};