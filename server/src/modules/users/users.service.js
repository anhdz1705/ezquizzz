const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');
const authSessionService = require('../auth/session.service');

/**
 * Users admin service — SQL chuyển NGUYÊN VĂN từ adminController (ARCH-018).
 */

const USER_STATUSES = ['active', 'locked', 'inactive'];
const USER_ROLES = ['admin', 'teacher', 'student'];

async function listUsers({ search, role, status, cohort_class, limit, offset }) {
    const conditions = [];
    const values = [];

    if (search && search.trim()) {
        const keyword = `%${search.trim()}%`;
        conditions.push('(u.name LIKE ? OR u.email LIKE ? OR sp.school LIKE ? OR u.student_code LIKE ? OR u.cohort_class LIKE ?)');
        values.push(keyword, keyword, keyword, keyword, keyword);
    }

    if (role && role !== 'all' && USER_ROLES.includes(role)) {
        conditions.push('u.role = ?');
        values.push(role);
    }

    if (status && status !== 'all' && USER_STATUSES.includes(status)) {
        conditions.push('u.status = ?');
        values.push(status);
    }

    if (cohort_class && cohort_class !== 'all') {
        conditions.push('u.cohort_class = ?');
        values.push(cohort_class.trim().toUpperCase());
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows, userRows, summaryRows] = await Promise.all([
        db.query(`
            SELECT COUNT(*) AS total
            FROM users u
            LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            ${whereSql}
        `, values),
        db.query(`
            SELECT u.id, u.name, u.email, u.role, u.status, u.avatar, u.provider,
                   u.student_code, u.cohort_class, u.must_change_password,
                   u.created_at, u.last_login_at,
                   COALESCE(tp.phone, sp.phone) AS phone,
                   tp.department,
                   sp.school, sp.major,
                   (SELECT COUNT(*) FROM quizzes q WHERE q.created_by = u.id) AS quiz_count,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS attempt_count
            FROM users u
            LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            ${whereSql}
            ORDER BY u.created_at DESC
            LIMIT ? OFFSET ?
        `, [...values, limit, offset]),
        db.query(`
            SELECT role, status, COUNT(*) AS total
            FROM users
            GROUP BY role, status
        `),
    ]);

    return {
        total: Number(countRows[0][0]?.total || 0),
        users: userRows[0],
        summaryRows: summaryRows[0],
    };
}

async function getUserBasic(userId) {
    const [rows] = await db.query('SELECT id, name, email, role, status FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows[0] || null;
}

async function setUserStatus(userId, status) {
    return withTransaction(async connection => {
        if (status === 'locked' || status === 'inactive') {
            await connection.query(
                'UPDATE users SET status = ?, token_version = token_version + 1 WHERE id = ?',
                [status, userId]
            );
            await authSessionService.revokeUserSessions(userId, connection);
            return;
        }

        await connection.query('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
    });
}

module.exports = {
    USER_STATUSES,
    USER_ROLES,
    listUsers,
    getUserBasic,
    setUserStatus,
};
