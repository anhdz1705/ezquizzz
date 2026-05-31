const db = require('../db');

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

module.exports = {
    createNotification,
    createNotifications,
    getUserIdsByRole,
    notifyAdmins,
    notifyStudents,
    safeCreateNotification,
    safeCreateNotifications,
    safeNotifyAdmins,
    safeNotifyStudents,
};
