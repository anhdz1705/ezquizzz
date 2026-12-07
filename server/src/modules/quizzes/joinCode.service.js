const crypto = require('crypto');
const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');

/**
 * Join-code service — sinh mã (phía teacher) + tra cứu/tham gia (phía student).
 * SQL và logic chuyển NGUYÊN VĂN từ teacherController + studentDashboardController
 * (ARCH-015). `canStartQuizByAccess` được modules/attempts dùng khi start quiz.
 */

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function buildJoinCode() {
    return Array.from({ length: 6 }, () => JOIN_CODE_ALPHABET[crypto.randomInt(0, JOIN_CODE_ALPHABET.length)]).join('');
}

async function generateUniqueJoinCode(connection = db) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
        const code = buildJoinCode();
        const [rows] = await connection.query('SELECT id FROM quizzes WHERE join_code = ? LIMIT 1', [code]);
        if (!rows.length) return code;
    }

    const error = new Error('Không thể tạo mã tham gia duy nhất. Vui lòng thử lại.');
    error.statusCode = 500;
    throw error;
}

function normalizeJoinCode(value = '') {
    return String(value || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 20);
}

function isExpired(value) {
    if (!value) return false;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? false : date.getTime() < Date.now();
}

function buildJoinLookupPayload(row, participant = null, isEnrolled = true, enrollmentMeta = {}) {
    const isBanned = Boolean(enrollmentMeta?.isBanned || enrollmentMeta?.enrollmentStatus === 'banned');
    const isWithdrawn = Boolean(enrollmentMeta?.isWithdrawn || enrollmentMeta?.enrollmentStatus === 'withdrawn');
    const banReason = enrollmentMeta?.banReason || null;
    const expired = isExpired(row.joinExpiresAt);
    const joinEnabled = !!row.joinEnabled;
    const published = row.status === 'published';
    const codeAccess = row.accessType === 'code';
    const maxUses = Number(row.joinMaxUses || 0);
    const useCount = Number(row.joinUseCount || 0);
    const capacityAvailable = maxUses === 0 || useCount < maxUses || !!participant;
    const isAfterClose = row.closeTime && Date.now() > new Date(row.closeTime).getTime();
    const rosterAllowed = !row.classId || !row.isStrictRoster || isEnrolled;

    // Sinh viên được phép tham gia (ghi danh vào phòng chờ) trước giờ mở ca thi;
    // việc bắt đầu làm bài trước giờ mở vẫn được chặn nghiêm ngặt tại startQuiz.
    const valid = Boolean(
        joinEnabled && published && codeAccess && !expired && capacityAvailable &&
        !isAfterClose && rosterAllowed && !isBanned && !isWithdrawn
    );

    const banReasonSuffix = banReason ? ` Lý do: ${banReason}` : '';
    const reason = !row
        ? 'Không tìm thấy mã tham gia.'
        : isBanned
            ? `Bạn đang bị cấm thi tại lớp học phần ${row.classCode || row.className || 'này'}.${banReasonSuffix}`
        : isWithdrawn
            ? `Bạn đã rút học phần tại lớp ${row.classCode || row.className || 'này'} nên không thể tham gia bài thi.`
        : !published
            ? 'Bài kiểm tra chưa được công khai.'
            : !joinEnabled || !codeAccess
                ? 'Mã tham gia hiện đã tắt.'
                : expired
                    ? 'Mã tham gia đã hết hạn.'
                    : !capacityAvailable
                        ? 'Mã tham gia đã đủ số lượt sử dụng.'
                    : isAfterClose
                        ? 'Ca thi đã kết thúc thời gian làm bài.'
                    : !rosterAllowed
                        ? (enrollmentMeta?.enrollmentStatus && enrollmentMeta.enrollmentStatus !== 'enrolled'
                            ? 'Trạng thái học vụ của bạn tại lớp học phần này hiện không đủ điều kiện dự thi.'
                            : 'Bạn không có tên trong danh sách sinh viên của lớp học phần này. Vui lòng liên hệ giảng viên phụ trách.')
                    : null;

    return {
        id: row.id,
        title: row.title,
        description: row.description || '',
        teacherName: row.teacherName || 'Giảng viên',
        category: row.categoryId,
        categoryName: row.categoryName || 'Chưa phân loại',
        difficulty: row.difficulty || 'medium',
        duration: Number(row.duration || 0),
        totalQuestions: Number(row.totalQuestions || 0),
        passingScore: Number(row.passingScore || 0),
        attemptLimit: Number(row.attemptLimit || 0),
        quizType: row.quizType || 'exam',
        accessType: row.accessType || 'private',
        joinCode: row.joinCode,
        joinEnabled,
        joinExpiresAt: row.joinExpiresAt || null,
        joinMaxUses: maxUses,
        joinUseCount: useCount,
        joinRemainingUses: maxUses > 0 ? Math.max(maxUses - useCount, 0) : null,
        classId: row.classId || null,
        classCode: row.classCode || null,
        className: row.className || null,
        assessmentComponentName: row.assessmentComponentName || null,
        examType: row.examType || 'quiz',
        openTime: row.openTime || null,
        closeTime: row.closeTime || null,
        isStrictRoster: row.isStrictRoster !== false,
        isBanned,
        isWithdrawn,
        enrollmentStatus: enrollmentMeta?.enrollmentStatus || (isEnrolled ? 'enrolled' : null),
        banReason,
        canJoin: valid,
        joinStatus: {
            valid,
            reason,
            code: isBanned
                ? 'EXAM_BANNED'
                : isWithdrawn
                    ? 'ENROLLMENT_WITHDRAWN'
                    : (!rosterAllowed ? 'ROSTER_NOT_ENROLLED' : null),
        },
        participant: participant ? {
            status: participant.status,
            joinedAt: participant.joined_at,
            updatedAt: participant.updated_at,
        } : null,
    };
}

async function getQuizByJoinCode(code, connection = db, { forUpdate = false } = {}) {
    const [rows] = await connection.query(
        `SELECT q.id, q.title, q.description, q.category_id AS categoryId,
                c.name AS categoryName, q.difficulty, q.duration,
                q.question_count AS totalQuestions, q.passing_score AS passingScore,
                q.status, q.join_code AS joinCode, q.join_enabled AS joinEnabled,
                q.join_expires_at AS joinExpiresAt, q.access_type AS accessType,
                q.join_max_uses AS joinMaxUses,
                q.quiz_type AS quizType, qs.max_attempts AS attemptLimit,
                q.class_id AS classId, q.semester_id AS semesterId, q.exam_type AS examType,
                COALESCE(q.open_time, qs.open_at) AS openTime,
                COALESCE(q.close_time, qs.close_at) AS closeTime,
                q.is_strict_roster AS isStrictRoster,
                cc.class_code AS classCode, cc.class_name AS className,
                ac.name AS assessmentComponentName,
                COALESCE(
                    u_cls.name,
                    CASE WHEN u_creator.role = 'teacher' THEN u_creator.name ELSE NULL END
                ) AS teacherName,
                (SELECT COUNT(*) FROM quiz_participants usage_rows
                 WHERE usage_rows.quiz_id = q.id
                   AND usage_rows.joined_by IN ('code', 'link')) AS joinUseCount
         FROM quizzes q
         LEFT JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         LEFT JOIN users u_cls ON u_cls.id = cc.teacher_id
         LEFT JOIN users u_creator ON u_creator.id = q.created_by
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.join_code = ?
         LIMIT 1
         ${forUpdate ? 'FOR UPDATE OF q' : ''}`,
        [code]
    );

    return rows[0] || null;
}

async function getParticipant(quizId, studentId, connection = db) {
    const [rows] = await connection.query(
        `SELECT status, joined_at, updated_at
         FROM quiz_participants
         WHERE quiz_id = ? AND student_id = ?
         LIMIT 1`,
        [quizId, studentId]
    );
    return rows[0] || null;
}

async function upsertParticipant(quizId, studentId, joinedBy, connection = db) {
    await connection.query(
        `INSERT INTO quiz_participants (quiz_id, student_id, joined_by, status)
         VALUES (?, ?, ?, 'joined')
         ON CONFLICT (quiz_id, student_id) DO UPDATE SET
            joined_by = CASE WHEN quiz_participants.status = 'joined' THEN EXCLUDED.joined_by ELSE quiz_participants.joined_by END,
            updated_at = CURRENT_TIMESTAMP`,
        [quizId, studentId, joinedBy]
    );
}

async function joinQuizByCode(code, studentId, joinedBy, userEmail = '') {
    return withTransaction(async (connection) => {
        const quiz = await getQuizByJoinCode(code, connection, { forUpdate: true });
        if (!quiz) {
            const error = new Error('Không tìm thấy mã tham gia.');
            error.statusCode = 404;
            throw error;
        }

        let isEnrolled = true;
        let enrollmentMeta = {};
        if (quiz.classId) {
            const normalizedEmail = (userEmail || '').trim().toLowerCase();
            const [enrollmentRows] = await connection.query(
                `SELECT status, ban_reason FROM class_enrollments
                 WHERE class_id = ?
                   AND (student_id = ? OR LOWER(email) = LOWER(?))
                 LIMIT 1`,
                [quiz.classId, studentId, normalizedEmail]
            );
            const enrollment = enrollmentRows[0] || null;
            if (enrollment?.status === 'banned') {
                isEnrolled = false;
                enrollmentMeta = {
                    isBanned: true,
                    enrollmentStatus: 'banned',
                    banReason: enrollment.ban_reason || null,
                };
            } else if (enrollment?.status === 'withdrawn') {
                isEnrolled = false;
                enrollmentMeta = {
                    isWithdrawn: true,
                    enrollmentStatus: 'withdrawn',
                };
            } else if (quiz.isStrictRoster !== false) {
                if (!enrollment || enrollment.status !== 'enrolled') {
                    isEnrolled = false;
                    enrollmentMeta = { enrollmentStatus: enrollment?.status || null };
                }
            }
        }

        const participant = await getParticipant(quiz.id, studentId, connection);
        const lookup = buildJoinLookupPayload(quiz, participant, isEnrolled, enrollmentMeta);
        if (!lookup.canJoin) {
            const error = new Error(lookup.joinStatus.reason || 'Mã tham gia không khả dụng.');
            error.statusCode = 403;
            if (enrollmentMeta.isBanned) error.code = 'EXAM_BANNED';
            else if (enrollmentMeta.isWithdrawn) error.code = 'ENROLLMENT_WITHDRAWN';
            else if (!isEnrolled) error.code = 'ROSTER_NOT_ENROLLED';
            throw error;
        }

        await upsertParticipant(quiz.id, studentId, joinedBy, connection);
        return {
            quiz,
            participant: await getParticipant(quiz.id, studentId, connection),
        };
    }, db);
}

function canStartQuizByAccess(quiz, participant) {
    const isPublicPractice = quiz.quiz_type === 'practice'
        && quiz.access_type === 'public';
    const hasParticipant = !!participant;
    const isLegacyExam = !quiz.quiz_type || quiz.quiz_type === 'exam';
    const legacyPublishedQuiz = isLegacyExam
        && (!quiz.access_type || quiz.access_type === 'private')
        && !quiz.join_enabled
        && !quiz.join_code;

    return isPublicPractice || hasParticipant || legacyPublishedQuiz;
}

module.exports = {
    JOIN_CODE_ALPHABET,
    buildJoinCode,
    generateUniqueJoinCode,
    normalizeJoinCode,
    isExpired,
    buildJoinLookupPayload,
    getQuizByJoinCode,
    getParticipant,
    upsertParticipant,
    joinQuizByCode,
    canStartQuizByAccess,
};
