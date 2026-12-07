const bcrypt = require('bcryptjs');
const db = require('../../infrastructure/database/pool');
const authSessionService = require('../auth/session.service');

/**
 * Users/profile service — SQL chuyển NGUYÊN VĂN từ teacherController và
 * studentDashboardController (ARCH-018). Hai biến thể getBaseUrl/
 * getPublicAvatarUrl của teacher và student KHÁC NHAU (teacher chịu được
 * req = null) nên giữ riêng, bản student mang tiền tố Student.
 */

/* ── Teacher ── */

function getBaseUrl(req) {
    if (!req) return '';
    return `${req.protocol}://${req.get('host')}`;
}

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    const baseUrl = getBaseUrl(req);
    return baseUrl ? `${baseUrl}${avatarUrl}` : avatarUrl;
}

async function getTeacherProfileData(teacherId, fallback = {}, req = null) {
    const [
        [rows],
        [assignedCourses],
        [teachingStatsRows],
    ] = await Promise.all([
        db.query(
            `SELECT u.id, u.name, u.email, u.role, u.avatar, u.provider,
                    DATE_FORMAT(DATE(u.created_at), '%d/%m/%Y') AS "joinDate",
                    p.phone, p.bio, p.department
             FROM users u
             LEFT JOIN teacher_profiles p ON p.user_id = u.id
             WHERE u.id = ?
             LIMIT 1`,
            [teacherId]
        ),
        db.query(
            `SELECT c.id, c.code, c.name, c.credits,
                    COALESCE(
                        (SELECT cta.role
                         FROM course_teacher_assignments cta
                         WHERE cta.course_id = c.id AND cta.teacher_id = ?
                         ORDER BY CASE cta.role WHEN 'author' THEN 1 WHEN 'reviewer' THEN 2 ELSE 3 END
                         LIMIT 1),
                        'instructor'
                    ) AS role,
                    (SELECT STRING_AGG(DISTINCT cta.role, ',')
                     FROM course_teacher_assignments cta
                     WHERE cta.course_id = c.id AND cta.teacher_id = ?) AS "assignedRolesCsv",
                    COALESCE(
                        (SELECT s.code
                         FROM academic_semesters s
                         JOIN course_teacher_assignments cta ON cta.semester_id = s.id
                         WHERE cta.course_id = c.id AND cta.teacher_id = ?
                         ORDER BY s.is_active DESC, s.academic_year DESC
                         LIMIT 1),
                        (SELECT s.code
                         FROM academic_semesters s
                         WHERE s.is_active = TRUE
                         ORDER BY s.academic_year DESC
                         LIMIT 1)
                    ) AS "semesterCode",
                    (SELECT COUNT(*) FROM course_classes cc WHERE cc.course_id = c.id AND cc.teacher_id = ? AND cc.status = 'active') AS "classesCount"
             FROM courses c
             WHERE c.status = 'active'
               AND (
                   c.created_by = ?
                   OR EXISTS (
                       SELECT 1 FROM course_teacher_assignments cta
                       WHERE cta.course_id = c.id AND cta.teacher_id = ?
                   )
                   OR EXISTS (
                       SELECT 1 FROM course_classes cc
                       WHERE cc.course_id = c.id AND cc.teacher_id = ?
                   )
               )
             ORDER BY c.code ASC`,
            [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId]
        ),
        db.query(
            `SELECT
                (SELECT COUNT(*) FROM course_classes cc WHERE cc.teacher_id = ? AND cc.status = 'active') AS "classesCount",
                (SELECT COUNT(DISTINCT ce.student_code)
                 FROM class_enrollments ce
                 JOIN course_classes cc ON cc.id = ce.class_id
                 WHERE cc.teacher_id = ? AND ce.status = 'enrolled') AS "studentsCount",
                (SELECT COUNT(*) FROM questions q WHERE q.created_by = ? AND q.status = 'active') AS "questionsCount"`,
            [teacherId, teacherId, teacherId]
        ),
    ]);

    const row = rows[0] || {
        id: teacherId,
        name: fallback.name,
        email: fallback.email,
        avatar: fallback.avatar || null,
    };
    const stats = teachingStatsRows[0] || {};
    const normalizedCourses = (assignedCourses || []).map((course) => {
        const assignedRoles = course.assignedRolesCsv
            ? String(course.assignedRolesCsv).split(',').map((r) => r.trim()).filter(Boolean)
            : [course.role || 'instructor'];
        if (Number(course.classesCount || 0) > 0 && !assignedRoles.includes('instructor')) {
            assignedRoles.push('instructor');
        }
        return {
            id: Number(course.id),
            code: course.code,
            name: course.name,
            credits: Number(course.credits || 3),
            role: course.role || 'instructor',
            assignedRoles,
            semesterCode: course.semesterCode || null,
            classesCount: Number(course.classesCount || 0),
        };
    });

    return {
        ...row,
        avatarUrl: getPublicAvatarUrl(req, row.avatar),
        assignedCourses: normalizedCourses,
        teachingSummary: {
            coursesCount: normalizedCourses.length,
            classesCount: Number(stats.classesCount || 0),
            studentsCount: Number(stats.studentsCount || 0),
            questionsCount: Number(stats.questionsCount || 0),
        },
    };
}

async function getUserAuthInfo(userId) {
    const [rows] = await db.query('SELECT password, provider FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows[0] || null;
}

async function applyTeacherProfileUpdate(teacherId, { name, phone, bio, department, hashedPassword }, currentSessionId = null) {
    await db.query(`UPDATE users SET name = ? WHERE id = ?`, [name, teacherId]);

    await db.query(`
        INSERT INTO teacher_profiles (user_id, phone, bio, department) VALUES (?, ?, ?, ?)
        ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, bio = EXCLUDED.bio, department = COALESCE(EXCLUDED.department, teacher_profiles.department)
    `, [teacherId, phone || null, bio || null, department ? department.trim() : null]);

    if (hashedPassword) {
        await db.query(
            'UPDATE users SET password = ?, must_change_password = FALSE WHERE id = ?',
            [hashedPassword, teacherId]
        );
        if (currentSessionId) {
            await authSessionService.revokeOtherSessions(teacherId, currentSessionId);
        }
    }
}

async function saveTeacherAvatar(teacherId, publicPath) {
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [publicPath, teacherId]);
}

/* ── Student ── */

function getStudentBaseUrl(req) {
    return `${req.protocol}://${req.get('host')}`;
}

function getStudentPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    return `${getStudentBaseUrl(req)}${avatarUrl}`;
}

async function getStudentProfile(studentId, req) {
    const [rows] = await db.query(
        `SELECT u.id, u.name, u.email, u.role, u.avatar, u.provider,
                COALESCE(
                    u.student_code,
                    (SELECT ce.student_code
                     FROM class_enrollments ce
                     WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                       AND ce.status = 'enrolled'
                       AND ce.student_code IS NOT NULL
                     ORDER BY ce.created_at DESC, ce.id DESC
                     LIMIT 1)
                ) AS "studentCode",
                COALESCE(
                    u.cohort_class,
                    (SELECT ce.cohort_class
                     FROM class_enrollments ce
                     WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                       AND ce.status = 'enrolled'
                       AND ce.cohort_class IS NOT NULL
                     ORDER BY ce.created_at DESC, ce.id DESC
                     LIMIT 1)
                ) AS "cohortClass",
                p.phone,
                DATE_FORMAT(COALESCE(p.join_date, DATE(u.created_at)), '%d/%m/%Y') AS "joinDate",
                p.avatar_url AS "avatarUrl"
         FROM users u
         LEFT JOIN student_profiles p ON p.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
        [studentId]
    );

    if (!rows[0]) return null;
    const userData = rows[0];

    return {
        ...userData,
        studentCode: userData.studentCode || null,
        cohortClass: userData.cohortClass || null,
        avatarUrl: getStudentPublicAvatarUrl(req, userData.avatarUrl || userData.avatar),
    };
}

async function findStudentEmailConflict(studentId, email) {
    const [duplicated] = await db.query(
        'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
        [email, studentId]
    );
    return duplicated.length > 0;
}

async function applyStudentProfileUpdate(studentId, { phone }) {
    await db.query(
        `INSERT INTO student_profiles (user_id, phone, join_date)
         VALUES (?, ?, COALESCE((SELECT current_profile.join_date FROM (SELECT join_date FROM student_profiles WHERE user_id = ?) AS current_profile), CURRENT_DATE))
         ON CONFLICT (user_id) DO UPDATE SET
            phone = EXCLUDED.phone`,
        [
            studentId,
            phone?.trim() || null,
            studentId,
        ]
    );
}

async function saveStudentAvatar(studentId, publicPath) {
    await db.query(
        `INSERT INTO student_profiles (user_id, avatar_url, join_date)
         VALUES (?, ?, CURRENT_DATE)
         ON CONFLICT (user_id) DO UPDATE SET avatar_url = EXCLUDED.avatar_url`,
        [studentId, publicPath]
    );

    await db.query(
        'UPDATE users SET avatar = ? WHERE id = ?',
        [publicPath, studentId]
    );
}

function httpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

/**
 * Đổi mật khẩu student — TOÀN BỘ luồng (kể cả bcrypt compare) nằm trong
 * transaction FOR UPDATE để giữ nguyên semantics row-lock của bản gốc.
 * Message giữ nguyên văn (bản gốc dùng tiếng Việt không dấu).
 */
async function changeStudentPassword(studentId, { currentPassword, newPassword }, currentSessionId = null) {
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            'SELECT password, provider FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
            [studentId]
        );
        if (!rows.length) {
            await connection.rollback();
            throw httpError(404, 'Khong tim thay nguoi dung.');
        }

        const { password: userPassword } = rows[0];
        if (!userPassword) {
            await connection.rollback();
            throw httpError(403, 'Tài khoản chưa thiết lập mật khẩu. Vui lòng dùng chức năng Quên mật khẩu để nhận liên kết đặt lại mật khẩu.');
        }

        if (!currentPassword) {
            await connection.rollback();
            throw httpError(400, 'Vui lòng nhập mật khẩu hiện tại.');
        }

        const isMatch = await bcrypt.compare(currentPassword, userPassword);
        if (!isMatch) {
            await connection.rollback();
            throw httpError(400, 'Mật khẩu hiện tại không đúng.');
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await connection.query(
            'UPDATE users SET password = ?, must_change_password = FALSE WHERE id = ?',
            [hashedPassword, studentId]
        );
        await connection.query(
            'UPDATE class_enrollments SET initial_password = NULL WHERE student_id = ?',
            [studentId]
        );
        if (currentSessionId) {
            await authSessionService.revokeOtherSessions(studentId, currentSessionId, connection);
        }
        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

module.exports = {
    getPublicAvatarUrl,
    getTeacherProfileData,
    getUserAuthInfo,
    applyTeacherProfileUpdate,
    saveTeacherAvatar,
    getStudentPublicAvatarUrl,
    getStudentProfile,
    findStudentEmailConflict,
    applyStudentProfileUpdate,
    saveStudentAvatar,
    changeStudentPassword,
};
