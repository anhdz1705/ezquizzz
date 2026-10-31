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
    const [rows] = await db.query(`
        SELECT u.id, u.name, u.email, u.avatar, p.phone, p.bio
        FROM users u
        LEFT JOIN teacher_profiles p ON p.user_id = u.id
        WHERE u.id = ?
    `, [teacherId]);

    const row = rows[0] || {
        id: teacherId,
        name: fallback.name,
        email: fallback.email,
        avatar: fallback.avatar || null,
    };
    return {
        ...row,
        avatarUrl: getPublicAvatarUrl(req, row.avatar),
    };
}

async function getUserAuthInfo(userId) {
    const [rows] = await db.query('SELECT password, provider FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows[0] || null;
}

async function applyTeacherProfileUpdate(teacherId, { name, phone, bio, hashedPassword }) {
    await db.query(`UPDATE users SET name = ? WHERE id = ?`, [name, teacherId]);

    await db.query(`
        INSERT INTO teacher_profiles (user_id, phone, bio) VALUES (?, ?, ?)
        ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, bio = EXCLUDED.bio
    `, [teacherId, phone || null, bio || null]);

    if (hashedPassword) {
        await db.query(
            'UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?',
            [hashedPassword, teacherId]
        );
        await authSessionService.revokeUserSessions(teacherId);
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
                ) AS studentCode,
                COALESCE(
                    u.cohort_class,
                    (SELECT ce.cohort_class
                     FROM class_enrollments ce
                     WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                       AND ce.status = 'enrolled'
                       AND ce.cohort_class IS NOT NULL
                     ORDER BY ce.created_at DESC, ce.id DESC
                     LIMIT 1)
                ) AS cohortClass,
                p.phone,
                DATE_FORMAT(COALESCE(p.join_date, DATE(u.created_at)), '%d/%m/%Y') AS joinDate,
                p.avatar_url AS avatarUrl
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

const bcrypt = require('bcryptjs');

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
async function changeStudentPassword(studentId, { currentPassword, newPassword }) {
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
            throw httpError(400, 'Vui long nhap mat khau hien tai.');
        }

        const isMatch = await bcrypt.compare(currentPassword, userPassword);
        if (!isMatch) {
            await connection.rollback();
            throw httpError(400, 'Mat khau hien tai khong dung.');
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await connection.query(
            'UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?',
            [hashedPassword, studentId]
        );
        await authSessionService.revokeUserSessions(studentId, connection);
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
