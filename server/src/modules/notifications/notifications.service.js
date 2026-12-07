const db = require('../../infrastructure/database/pool');
const { publish } = require('../../shared/sse');

/**
 * Notifications module service.
 *
 * Phần "dispatch" (create/notify*) chuyển NGUYÊN VĂN từ utils/notifications.js —
 * đây là API chéo-module chính thức: mọi module khác chỉ được import service này
 * (không đụng controller/SQL nội bộ). Mọi hàm nhận `connection = db` làm tham số
 * cuối để tham gia transaction của caller (quy ước ADR-0001).
 *
 * Phần "đọc/đánh dấu" (listForUser/countUnread/markRead/markAllRead) tách từ
 * controllers/notificationController.js — SQL giữ nguyên văn.
 */

const VALID_TYPES = new Set(['info', 'success', 'warning', 'error', 'quiz', 'system']);

function cleanString(value, maxLength) {
    const text = String(value || '').trim();
    return maxLength ? text.slice(0, maxLength) : text;
}

function normalizePayload(payload = {}) {
    const title = cleanString(payload.title, 255);
    const message = cleanString(payload.message);

    if (!title || !message) {
        throw new Error('Notification title and message are required.');
    }

    return {
        title,
        message,
        type: VALID_TYPES.has(payload.type) ? payload.type : 'info',
        link: payload.link ? cleanString(payload.link, 500) : null,
    };
}

async function createNotification(userId, payload, connection = db) {
    const targetUserId = Number(userId);
    if (!targetUserId) return null;

    const data = normalizePayload(payload);
    const [result] = await connection.query(
        `INSERT INTO notifications (user_id, title, message, type, link)
         VALUES (?, ?, ?, ?, ?)`,
        [targetUserId, data.title, data.message, data.type, data.link]
    );

    publish(`notifications:${targetUserId}`, 'notification', {
        id: result.insertId,
        ...data,
        isRead: false,
        createdAt: new Date().toISOString(),
    });
    return result.insertId;
}

async function createNotifications(userIds = [], payload, connection = db) {
    const ids = [...new Set(userIds.map(Number).filter(Boolean))];
    if (!ids.length) return [];

    const data = normalizePayload(payload);
    const values = ids.map((userId) => [userId, data.title, data.message, data.type, data.link]);

    await connection.query(
        `INSERT INTO notifications (user_id, title, message, type, link)
         VALUES ?`,
        [values]
    );

    ids.forEach((userId) => publish(`notifications:${userId}`, 'notification', {
        ...data,
        isRead: false,
        createdAt: new Date().toISOString(),
    }));
    return ids;
}

async function getUserIdsByRole(role, connection = db) {
    const [rows] = await connection.query(
        `SELECT id FROM users WHERE role = ? AND status = 'active'`,
        [role]
    );

    return rows.map((row) => row.id);
}

async function notifyAdmins(payload, connection = db) {
    const adminIds = await getUserIdsByRole('admin', connection);
    return createNotifications(adminIds, payload, connection);
}

async function notifyStudents(payload, connection = db) {
    const studentIds = await getUserIdsByRole('student', connection);
    return createNotifications(studentIds, payload, connection);
}

async function notifyClassStudents(classId, payload, connection = db) {
    if (!classId) return [];
    const [rows] = await connection.query(
        `SELECT DISTINCT u.id
         FROM users u
         JOIN class_enrollments ce
           ON (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
         WHERE ce.class_id = ?
           AND ce.status = 'enrolled'
           AND u.status = 'active'`,
        [classId]
    );

    const studentIds = rows.map((row) => row.id);
    return createNotifications(studentIds, payload, connection);
}

async function safeRun(label, task) {
    try {
        return await task();
    } catch (error) {
        console.error(`${label} notification error:`, error.message);
        return null;
    }
}

const safeCreateNotification = (userId, payload, connection = db) =>
    safeRun('Create', () => createNotification(userId, payload, connection));

const safeCreateNotifications = (userIds, payload, connection = db) =>
    safeRun('Bulk create', () => createNotifications(userIds, payload, connection));

const safeNotifyAdmins = (payload, connection = db) =>
    safeRun('Admin', () => notifyAdmins(payload, connection));

const safeNotifyStudents = (payload, connection = db) =>
    safeRun('Student', () => notifyStudents(payload, connection));

const safeNotifyClassStudents = (classId, payload, connection = db) =>
    safeRun('Class Student', () => notifyClassStudents(classId, payload, connection));

/* ── Đọc / đánh dấu (tách từ notificationController — SQL nguyên văn) ── */

async function listForUser(userId, limit, connection = db) {
    const [rows] = await connection.query(
        `SELECT id, title, message, type, link, is_read, created_at
         FROM notifications
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT ?`,
        [userId, limit]
    );
    return rows;
}

async function countUnread(userId, connection = db) {
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM notifications
         WHERE user_id = ? AND is_read = FALSE`,
        [userId]
    );
    return Number(rows[0]?.total || 0);
}

async function markRead(userId, notificationId, connection = db) {
    const [result] = await connection.query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE id = ? AND user_id = ?`,
        [notificationId, userId]
    );
    return result.affectedRows;
}

async function markAllRead(userId, connection = db) {
    await connection.query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE user_id = ? AND is_read = FALSE`,
        [userId]
    );
}

module.exports = {
    createNotification,
    createNotifications,
    getUserIdsByRole,
    notifyAdmins,
    notifyStudents,
    notifyClassStudents,
    safeCreateNotification,
    safeCreateNotifications,
    safeNotifyAdmins,
    safeNotifyStudents,
    safeNotifyClassStudents,
    listForUser,
    countUnread,
    markRead,
    markAllRead,
};
