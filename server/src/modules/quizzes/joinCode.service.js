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

function buildJoinLookupPayload(row, participant = null) {
    const expired = isExpired(row.joinExpiresAt);
    const joinEnabled = !!row.joinEnabled;
    const published = row.status === 'published';
    const codeAccess = row.accessType === 'code';
    const maxUses = Number(row.joinMaxUses || 0);
    const useCount = Number(row.joinUseCount || 0);
    const capacityAvailable = maxUses === 0 || useCount < maxUses || !!participant;
    const valid = Boolean(joinEnabled && published && codeAccess && !expired && capacityAvailable);
    const reason = !row
        ? 'Không tìm thấy mã tham gia.'
        : !published
            ? 'Bài kiểm tra chưa được công khai.'
            : !joinEnabled || !codeAccess
                ? 'Mã tham gia hiện đã tắt.'
                : expired
                    ? 'Mã tham gia đã hết hạn.'
                    : !capacityAvailable
                        ? 'Mã tham gia đã đủ số lượt sử dụng.'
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
        canJoin: valid,
        joinStatus: {
            valid,
            reason,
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
                u.name AS teacherName,
                (SELECT COUNT(*) FROM quiz_participants usage_rows
                 WHERE usage_rows.quiz_id = q.id
                   AND usage_rows.joined_by IN ('code', 'link')) AS joinUseCount
         FROM quizzes q
         JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN users u ON u.id = q.created_by
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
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

async function joinQuizByCode(code, studentId, joinedBy) {
    return withTransaction(async (connection) => {
        const quiz = await getQuizByJoinCode(code, connection, { forUpdate: true });
        if (!quiz) {
            const error = new Error('Không tìm thấy mã tham gia.');
            error.statusCode = 404;
            throw error;
        }

        const participant = await getParticipant(quiz.id, studentId, connection);
        const lookup = buildJoinLookupPayload(quiz, participant);
        if (!lookup.canJoin) {
            const error = new Error(lookup.joinStatus.reason || 'Mã tham gia không khả dụng.');
            error.statusCode = 403;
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
        && quiz.access_type === 'public'
        && quiz.community_status === 'approved';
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
