const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');
const authSessionService = require('../auth/session.service');

/**
 * Users admin service — SQL chuyển NGUYÊN VĂN từ adminController (ARCH-018).
 */

const USER_STATUSES = ['active', 'locked', 'inactive'];
const USER_ROLES = ['admin', 'teacher', 'student'];

async function listUsers({
    search,
    role,
    status,
    cohort_class,
    activation_status = 'all',
    assignment_status = 'all',
    limit,
    offset,
}) {
    const conditions = [];
    const values = [];

    if (search && search.trim()) {
        const keyword = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(COALESCE(u.name, '')) LIKE ?
            OR LOWER(COALESCE(u.email, '')) LIKE ?
            OR LOWER(COALESCE(tp.department, '')) LIKE ?
            OR LOWER(COALESCE(u.student_code, '')) LIKE ?
            OR LOWER(COALESCE(u.cohort_class, '')) LIKE ?
        )`);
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

    if (activation_status === 'pending') {
        conditions.push('u.must_change_password = TRUE');
    } else if (activation_status === 'activated') {
        conditions.push('(u.must_change_password IS NULL OR u.must_change_password = FALSE)');
    }

    if (assignment_status === 'assigned') {
        conditions.push('EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.teacher_id = u.id)');
    } else if (assignment_status === 'unassigned') {
        conditions.push('NOT EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.teacher_id = u.id)');
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows, userRows, summaryRows, roleDetailRows, cohortRows] = await Promise.all([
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
                   (SELECT COUNT(*) FROM quizzes q WHERE q.created_by = u.id) AS quiz_count,
                   (SELECT COUNT(*) FROM questions qn WHERE qn.created_by = u.id AND qn.status = 'active') AS question_count,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS attempt_count,
                   (SELECT COUNT(DISTINCT cta.course_id) FROM course_teacher_assignments cta WHERE cta.teacher_id = u.id) AS assigned_courses_count,
                   (SELECT COALESCE(STRING_AGG(DISTINCT cta.role, ','), '') FROM course_teacher_assignments cta WHERE cta.teacher_id = u.id) AS assigned_roles,
                   (SELECT COUNT(*) FROM course_classes cc WHERE cc.teacher_id = u.id) AS classes_count,
                   (SELECT COUNT(*)
                    FROM class_enrollments ce
                    WHERE ce.status = 'enrolled'
                      AND (
                          ce.student_id = u.id
                          OR LOWER(ce.email) = LOWER(u.email)
                          OR (u.student_code IS NOT NULL AND TRIM(u.student_code) <> '' AND LOWER(ce.student_code) = LOWER(u.student_code))
                      )) AS enrollment_count,
                   COALESCE(
                       (SELECT json_agg(ca_item ORDER BY ca_item.course_code ASC)
                        FROM (
                            SELECT
                                c.id AS course_id,
                                c.code AS course_code,
                                c.name AS course_name,
                                c.credits AS credits,
                                MAX(s.name) AS semester_name,
                                ARRAY_REMOVE(ARRAY_AGG(DISTINCT cta.role), NULL) AS roles
                            FROM course_teacher_assignments cta
                            JOIN courses c ON c.id = cta.course_id
                            LEFT JOIN academic_semesters s ON s.id = cta.semester_id
                            WHERE cta.teacher_id = u.id
                            GROUP BY c.id, c.code, c.name, c.credits
                        ) ca_item),
                       '[]'::json
                   ) AS course_assignments_detail,
                   COALESCE(
                       (SELECT json_agg(cc_item ORDER BY cc_item.class_code ASC)
                        FROM (
                            SELECT
                                cc.id AS class_id,
                                cc.class_code,
                                cc.class_name,
                                c.code AS course_code,
                                c.name AS course_name,
                                s.name AS semester_name,
                                (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.status = 'enrolled') AS student_count
                            FROM course_classes cc
                            JOIN courses c ON c.id = cc.course_id
                            LEFT JOIN academic_semesters s ON s.id = cc.semester_id
                            WHERE cc.teacher_id = u.id
                        ) cc_item),
                       '[]'::json
                   ) AS teaching_classes_detail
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
        db.query(`
            SELECT
                COUNT(*) FILTER (WHERE u.role = 'teacher') AS teacher_total,
                COUNT(*) FILTER (WHERE u.role = 'teacher' AND u.status = 'active') AS teacher_active,
                COUNT(*) FILTER (WHERE u.role = 'teacher' AND u.status = 'locked') AS teacher_locked,
                COUNT(*) FILTER (WHERE u.role = 'teacher' AND EXISTS (
                    SELECT 1 FROM course_teacher_assignments cta WHERE cta.teacher_id = u.id
                )) AS teacher_assigned,
                COUNT(*) FILTER (WHERE u.role = 'student') AS student_total,
                COUNT(*) FILTER (WHERE u.role = 'student' AND u.status = 'active') AS student_active,
                COUNT(*) FILTER (WHERE u.role = 'student' AND u.status = 'locked') AS student_locked,
                COUNT(*) FILTER (WHERE u.role = 'student' AND u.must_change_password = TRUE) AS student_pending_activation,
                COUNT(*) FILTER (WHERE u.role = 'student' AND (u.must_change_password IS NULL OR u.must_change_password = FALSE)) AS student_activated
            FROM users u
        `),
        db.query(`
            SELECT UPPER(TRIM(cohort_class)) AS cohort_class, COUNT(*) AS total
            FROM users
            WHERE role = 'student' AND cohort_class IS NOT NULL AND TRIM(cohort_class) <> ''
            GROUP BY UPPER(TRIM(cohort_class))
            ORDER BY total DESC, cohort_class ASC
            LIMIT 12
        `),
    ]);

    const detail = roleDetailRows[0]?.[0] || {};
    return {
        total: Number(countRows[0][0]?.total || 0),
        users: userRows[0],
        summaryRows: summaryRows[0],
        roleSummary: {
            teacherTotal: Number(detail.teacher_total || 0),
            teacherActive: Number(detail.teacher_active || 0),
            teacherLocked: Number(detail.teacher_locked || 0),
            teacherAssigned: Number(detail.teacher_assigned || 0),
            studentTotal: Number(detail.student_total || 0),
            studentActive: Number(detail.student_active || 0),
            studentLocked: Number(detail.student_locked || 0),
            studentPendingActivation: Number(detail.student_pending_activation || 0),
            studentActivated: Number(detail.student_activated || 0),
        },
        cohorts: (cohortRows[0] || []).map((row) => ({
            code: row.cohort_class,
            count: Number(row.total || 0),
        })),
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
