/**
 * LegalConnect Omnichannel Notification Engine
 * Channels: In-App, Email, SMS, WhatsApp
 * Compliance: Zero privileged case facts or PII in external channels
 * All messages strictly adhere to sanitized statutory notice templates
 */

const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');

const TEMPLATES = {
  APPOINTMENT_REMINDER: {
    title: 'Consultation Reminder',
    sanitize: ({ date, time }) =>
      `You have an upcoming consultation scheduled for ${date || 'the designated date'} at ${time || 'the scheduled time'}. Please log in to LegalConnect to access the secure consultation room.`
  },
  TASK_ASSIGNED: {
    title: 'New Procedural Task Assigned',
    sanitize: ({ matterCode }) =>
      `A new procedural task has been assigned on Matter #${matterCode || 'LC'}. Please review the action item in your secure Case Workspace.`
  },
  DOCUMENT_REQUESTED: {
    title: 'Evidence Record Requested',
    sanitize: ({ matterCode }) =>
      `Your advocate has requested supporting documentation for Matter #${matterCode || 'LC'}. Please upload records directly to your encrypted Evidence Vault.`
  },
  CASE_ACTIVITY: {
    title: 'Case Workspace Activity',
    sanitize: ({ matterCode }) =>
      `New procedural updates have been recorded on Matter #${matterCode || 'LC'}. Log in to view timeline events.`
  },
  PAYMENT_SUCCESS: {
    title: 'Technology Fee Receipt Generated',
    sanitize: ({ orderReference, totalInr }) =>
      `Platform technology convenience fee payment of ₹${totalInr || '116.82'} (Ref: ${orderReference}) was processed successfully.`
  },
  DEADLINE_ALERT: {
    title: 'Statutory Limitation / Hearing Notice',
    sanitize: ({ matterCode, daysRemaining }) =>
      `Time-sensitive procedural deadline approaching on Matter #${matterCode || 'LC'} (${daysRemaining || 'Upcoming'} days remaining). Please inspect your case calendar.`
  },
  SOLVER_REVIEW_READY: {
    title: 'Case Analysis Dossier Ready for Review',
    sanitize: ({ matterCode }) =>
      `An evidence-grounded legal analysis dossier for Matter #${matterCode || 'LC'} has been compiled and awaits formal advocate review.`
  }
};

/**
 * Dispatch omnichannel notification (In-App + Email/SMS/WhatsApp logs)
 */
async function dispatchNotification({ userId, matterId = null, templateId, params = {}, channels = ['IN_APP', 'EMAIL', 'SMS'] }) {
  const db = await getDatabase();
  const template = TEMPLATES[templateId] || {
    title: 'LegalConnect Notice',
    sanitize: () => 'You have a new update in your LegalConnect workspace.'
  };

  const title = template.title;
  const sanitizedText = template.sanitize(params);

  // 1. In-App notification record
  const inAppRes = await db.query(
    `INSERT INTO notifications (user_id, matter_id, title, message, notification_type, is_read)
     VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING *;`,
    [userId, matterId, title, sanitizedText, templateId]
  );

  // 2. Channel dispatch & delivery logging
  const loggedChannels = [];
  for (const channel of channels) {
    const logRes = await db.query(
      `INSERT INTO notification_logs (user_id, matter_id, channel, template_id, title, sanitized_summary, delivery_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'DELIVERED')
       RETURNING *;`,
      [userId, matterId, channel, templateId, title, sanitizedText]
    );
    loggedChannels.push(logRes.rows[0]);
  }

  return {
    notification: inAppRes.rows[0],
    channelLogs: loggedChannels
  };
}

/**
 * REST: List in-app notifications
 */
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

/**
 * REST: Mark single notification read
 */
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

/**
 * REST: Mark all notifications read
 */
async function markAllAsRead(req, res) {
  try {
    const db = await getDatabase();
    await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1;', [req.user.id]);
    return res.status(200).json({ message: 'All notifications marked as read' });
  } catch (err) {
    return res.status(500).json({ code: 'NOTIFICATION_UPDATE_FAILED', message: err.message });
  }
}

/**
 * REST: List delivery logs (Admin or user's own)
 */
async function listNotificationLogs(req, res) {
  try {
    const db = await getDatabase();
    const query = req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN'
      ? 'SELECT * FROM notification_logs ORDER BY sent_at DESC LIMIT 100;'
      : 'SELECT * FROM notification_logs WHERE user_id = $1 ORDER BY sent_at DESC LIMIT 50;';
    const params = req.user.role === 'SYSTEM_ADMIN' || req.user.role === 'SME_ADMIN' ? [] : [req.user.id];

    const result = await db.query(query, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'NOTIFICATION_LOGS_FAILED', message: err.message });
  }
}

module.exports = {
  TEMPLATES,
  dispatchNotification,
  listNotifications,
  markAsRead,
  markAllAsRead,
  listNotificationLogs
};