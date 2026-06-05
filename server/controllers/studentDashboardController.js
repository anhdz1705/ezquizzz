const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const db = require('../db');
const bcrypt = require('bcryptjs');
const { safeCreateNotification } = require('../utils/notifications');
const {
    SECURITY_EVENT_TYPES,
    EVENT_COUNT_FIELD,
    buildSecuritySummary,
    calculateViolationLevel,
    parseSecurityLog,
    sanitizeSecurityMetadata,
} = require('../utils/antiCheatUtils');

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const AVATAR_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const allowedAvatarTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

const sortMap = {
    recommended: 'participants DESC, q.created_at DESC',
    duration: 'q.duration ASC, q.created_at DESC',
    rating: 'participants DESC, q.created_at DESC',
};

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản học viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

function formatDuration(seconds = 0) {
    const minutes = Math.floor(seconds / 60);
    const remainSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`;
}

function formatStudyTime(seconds = 0) {
    const totalMinutes = Math.max(Math.round(Number(seconds || 0) / 60), 0);
    if (totalMinutes < 60) return `${totalMinutes} phút`;

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours} giờ`;
}

function toDateKey(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function calculateStudyStreak(rows = []) {
    const studiedDates = new Set(rows.map((row) => toDateKey(row.studyDate)).filter(Boolean));
    if (studiedDates.size === 0) return 0;

    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    if (!studiedDates.has(toDateKey(cursor))) {
        cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    while (studiedDates.has(toDateKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }

    return streak;
}

function formatReadableDuration(seconds = 0) {
    const safeSeconds = Math.max(Number(seconds || 0), 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainSeconds = safeSeconds % 60;
    return `${minutes}p ${String(remainSeconds).padStart(2, '0')}s`;
}

async function safeEnsureExamSession(attemptId) {
    try {
        await db.query(
            `INSERT INTO exam_sessions (attempt_id, quiz_id, student_id, log_data)
             SELECT id, quiz_id, user_id, ?
             FROM quiz_attempts
             WHERE id = ?
             ON DUPLICATE KEY UPDATE
                quiz_id = COALESCE(exam_sessions.quiz_id, VALUES(quiz_id)),
                student_id = COALESCE(exam_sessions.student_id, VALUES(student_id)),
                updated_at = updated_at`,
            [JSON.stringify([]), attemptId]
        );
        return true;
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
            try {
                await db.query(
                    `INSERT INTO exam_sessions (attempt_id, log_data)
                     VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE updated_at = updated_at`,
                    [attemptId, JSON.stringify([])]
                );
                return true;
            } catch (fallbackError) {
                if (fallbackError.code === 'ER_NO_SUCH_TABLE' || fallbackError.code === 'ER_BAD_FIELD_ERROR') {
                    return false;
                }
                throw fallbackError;
            }
        }
        throw error;
    }
}

function getBaseUrl(req) {
    return `${req.protocol}://${req.get('host')}`;
}

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    return `${getBaseUrl(req)}${avatarUrl}`;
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
    const valid = Boolean(joinEnabled && published && codeAccess && !expired);
    const reason = !row
        ? 'Không tìm thấy mã tham gia.'
        : !published
            ? 'Bài kiểm tra chưa được công khai.'
            : !joinEnabled || !codeAccess
                ? 'Mã tham gia hiện đã tắt.'
                : expired
                    ? 'Mã tham gia đã hết hạn.'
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

async function getQuizByJoinCode(code) {
    const [rows] = await db.query(
        `SELECT q.id, q.title, q.description, q.category_id AS categoryId,
                c.name AS categoryName, q.difficulty, q.duration,
                q.question_count AS totalQuestions, q.passing_score AS passingScore,
                q.status, q.join_code AS joinCode, q.join_enabled AS joinEnabled,
                q.join_expires_at AS joinExpiresAt, q.access_type AS accessType,
                q.quiz_type AS quizType, qs.max_attempts AS attemptLimit,
                u.name AS teacherName
         FROM quizzes q
         JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN users u ON u.id = q.created_by
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         WHERE UPPER(q.join_code) = ?
         LIMIT 1`,
        [code]
    );

    return rows[0] || null;
}

async function getParticipant(quizId, studentId) {
    const [rows] = await db.query(
        `SELECT status, joined_at, updated_at
         FROM quiz_participants
         WHERE quiz_id = ? AND student_id = ?
         LIMIT 1`,
        [quizId, studentId]
    );
    return rows[0] || null;
}

function canStartQuizByAccess(quiz, participant) {
    const isPublicPractice = quiz.quiz_type === 'practice' && quiz.access_type === 'public';
    const hasParticipant = !!participant;
    const isLegacyExam = !quiz.quiz_type || quiz.quiz_type === 'exam';
    const legacyPublishedQuiz = isLegacyExam
        && (!quiz.access_type || quiz.access_type === 'private')
        && !quiz.join_enabled
        && !quiz.join_code;

    return isPublicPractice || hasParticipant || legacyPublishedQuiz;
}

function canShowAttemptFeedback(settings = {}) {
    const showExplanation = settings.show_explanation === undefined || settings.show_explanation === null
        ? true
        : !!settings.show_explanation;
    if (!showExplanation) return false;

    const showResultAfter = settings.show_result_after || 'immediately';
    if (showResultAfter === 'never') return false;
    if (showResultAfter === 'after_close') {
        if (!settings.close_at) return false;
        const closeAt = new Date(settings.close_at).getTime();
        return Number.isFinite(closeAt) && closeAt <= Date.now();
    }

    return true;
}

function buildFeedbackGate(settings = {}) {
    const canReviewAnswers = canShowAttemptFeedback(settings);
    return {
        canReviewAnswers,
        feedbackStatus: canReviewAnswers ? 'released' : 'pending_teacher_review',
        feedbackMessage: canReviewAnswers
            ? 'Kết quả và đáp án đã được công bố.'
            : 'Bài làm đã được ghi nhận. Giảng viên đang giữ phần điểm và đáp án để rà soát, vui lòng quay lại sau.',
    };
}

function buildStudentAttemptPayload(attempt, gate, includeScore = false) {
    const canReviewAnswers = !!gate.canReviewAnswers;
    return {
        id: attempt.id,
        quizTitle: attempt.quizTitle,
        score: canReviewAnswers || includeScore ? Number(attempt.score) : null,
        correctAnswers: canReviewAnswers || includeScore ? Number(attempt.correct_answers) : null,
        totalQuestions: Number(attempt.total_questions),
        timeTakenSeconds: Number(attempt.time_taken_seconds),
        result: canReviewAnswers || includeScore ? attempt.result : null,
        passingScore: canReviewAnswers || includeScore ? Number(attempt.passing_score) : null,
        submittedAt: attempt.submitted_at,
        canReviewAnswers,
        feedbackStatus: gate.feedbackStatus,
        feedbackMessage: gate.feedbackMessage,
    };
}

async function getProfile(studentId, req) {
    const [rows] = await db.query(
        `SELECT u.id, u.name, u.email, u.role, u.avatar, u.password,
                p.phone, p.school, p.major, p.bio,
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

    // Kiểm tra xem mật khẩu có phải mật khẩu mặc định 12345678 không
    const isDefaultPassword = userData.password ? await bcrypt.compare('12345678', userData.password) : false;

    // Loại bỏ password trước khi trả về
    delete userData.password;

    return {
        ...userData,
        avatarUrl: getPublicAvatarUrl(req, userData.avatarUrl || userData.avatar),
        isDefaultPassword
    };
}

async function readRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('File ảnh vượt quá dung lượng 2MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartBody(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
    const fields = {};
    let file = null;

    parts.forEach((part) => {
        if (!part || part === '--\r\n' || part === '--') return;
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        const rawHeaders = part.slice(0, headerEnd);
        let content = part.slice(headerEnd + 4);
        if (content.endsWith('\r\n')) content = content.slice(0, -2);
        if (content.endsWith('--')) content = content.slice(0, -2);

        const nameMatch = rawHeaders.match(/name="([^"]+)"/);
        if (!nameMatch) return;

        const fieldName = nameMatch[1];
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName,
                originalName: fileNameMatch[1],
                mimeType: typeMatch?.[1]?.trim() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

function mapQuiz(row) {
    const questions = Number(row.questions || 0);
    const savedAnswerCount = Number(row.savedAnswerCount || 0);
    const submittedAttempts = Number(row.submittedAttempts || 0);
    const inProgressAttemptId = row.inProgressAttemptId ? Number(row.inProgressAttemptId) : null;
    const bestScore = row.bestScore !== undefined && row.bestScore !== null ? Math.round(Number(row.bestScore)) : null;
    const latestScore = row.latestScore !== undefined && row.latestScore !== null ? Math.round(Number(row.latestScore)) : null;
    const isNew = Number(row.isNew || 0) === 1;

    let learningStatus = 'todo';
    if (inProgressAttemptId) learningStatus = 'in_progress';
    else if (submittedAttempts > 0) learningStatus = 'completed';
    else if (isNew) learningStatus = 'new';

    const progress = learningStatus === 'completed'
        ? 100
        : learningStatus === 'in_progress' && questions > 0
            ? Math.min(Math.round((savedAnswerCount / questions) * 100), 95)
            : 0;

    const statusLabelMap = {
        todo: 'Cần làm',
        in_progress: 'Đang làm dở',
        completed: 'Đã hoàn thành',
        new: 'Mới',
    };

    const actionLabelMap = {
        todo: 'Làm bài',
        in_progress: 'Tiếp tục',
        completed: 'Làm lại',
        new: 'Bắt đầu',
    };

    const statusDescriptionMap = {
        todo: 'Sẵn sàng bắt đầu',
        in_progress: `${savedAnswerCount}/${questions} câu đã lưu`,
        completed: `Điểm tốt nhất ${bestScore ?? latestScore ?? 0}%`,
        new: 'Vừa được mở',
    };

    return {
        id: row.id,
        title: row.title,
        description: row.description,
        category: row.category,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug || null,
        questions,
        duration: Number(row.duration || 0),
        difficulty: row.difficulty,
        rating: Number(row.rating || 4.0),
        passRate: Number(row.passRate || 0),
        participants: Number(row.participants || 0),
        accent: row.accent || '#2563eb',
        progress,
        savedAnswerCount,
        learningStatus,
        statusLabel: statusLabelMap[learningStatus],
        actionLabel: actionLabelMap[learningStatus],
        statusDescription: statusDescriptionMap[learningStatus],
        inProgressAttemptId,
        submittedAttempts,
        bestScore,
        latestScore,
        completedAt: row.completedAt || null,
        startedAt: row.startedAt || null,
        isNew,
    };
}

function toSafeNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeText(value, fallback = '') {
    if (value === undefined || value === null) return fallback;
    return String(value).trim();
}

function normalizePracticeSort(value) {
    const sort = normalizeText(value, 'newest');
    const orderMap = {
        newest: 'q.created_at DESC',
        recent: 'q.created_at DESC',
        popular: 'attemptCount DESC, q.created_at DESC',
        title: 'q.title ASC, q.created_at DESC',
        duration: 'q.duration ASC, q.created_at DESC',
    };
    return orderMap[sort] || orderMap.newest;
}

function buildPracticePayload(row) {
    const questions = toSafeNumber(row.totalQuestions ?? row.questions);
    const duration = toSafeNumber(row.durationMinutes ?? row.duration);
    const participants = toSafeNumber(row.attemptCount ?? row.participants);
    const averageScore = row.averageScore === null || row.averageScore === undefined
        ? null
        : Math.round(toSafeNumber(row.averageScore));
    const rating = toSafeNumber(row.rating, 0);
    const base = mapQuiz({
        ...row,
        category: row.category ?? row.categoryId,
        questions,
        duration,
        participants,
        rating,
        passRate: row.passRate ?? row.passingScore,
    });

    return {
        ...base,
        category: row.category ?? row.categoryId ?? null,
        categoryId: row.categoryId ?? row.category ?? null,
        categoryName: row.categoryName || 'Ôn tập',
        description: row.description || '',
        teacherName: row.teacherName || 'Cộng đồng',
        questions,
        totalQuestions: questions,
        duration,
        durationMinutes: duration,
        difficulty: row.difficulty || 'medium',
        passRate: toSafeNumber(row.passRate ?? row.passingScore),
        participants,
        attemptCount: participants,
        averageScore,
        rating,
        quizType: 'practice',
        accessType: 'public',
        canStart: true,
        createdAt: row.createdAt || row.created_at || null,
    };
}

function getQuizStatusSelect() {
    return `
        (SELECT qa.id FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress' ORDER BY qa.started_at DESC LIMIT 1) AS inProgressAttemptId,
        (SELECT qa.started_at FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress' ORDER BY qa.started_at DESC LIMIT 1) AS startedAt,
        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted') AS submittedAttempts,
        (SELECT MAX(qa.score) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted') AS bestScore,
        (SELECT qa.score FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted' ORDER BY qa.submitted_at DESC LIMIT 1) AS latestScore,
        (SELECT qa.submitted_at FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted' ORDER BY qa.submitted_at DESC LIMIT 1) AS completedAt,
        (SELECT COUNT(DISTINCT aa.question_id)
           FROM attempt_answers aa
           JOIN quiz_attempts qa ON qa.id = aa.attempt_id
          WHERE qa.quiz_id = q.id
            AND qa.user_id = ?
            AND qa.status = 'in_progress'
            AND aa.selected_option_id IS NOT NULL) AS savedAnswerCount,
        CASE WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END AS isNew
    `;
}

function getQuizStatusParams(studentId) {
    return Array.from({ length: 7 }, () => studentId);
}

async function getCategoriesWithAll() {
    const [rows] = await db.query(
        `SELECT id, slug, name AS label, color
         FROM quiz_categories
         WHERE is_active = TRUE
         ORDER BY sort_order ASC, name ASC`
    );

    return [
        { id: 'all', slug: 'all', label: 'Tất cả', color: '#2563eb' },
        ...rows,
    ];
}

exports.publicJoinLookup = async (req, res, next) => {
    try {
        const code = normalizeJoinCode(req.params.code);
        if (!code) {
            return res.status(400).json({ message: 'Mã tham gia không hợp lệ.' });
        }

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        res.json({
            success: true,
            data: buildJoinLookupPayload(quiz),
        });
    } catch (error) {
        next(error);
    }
};

exports.lookupJoinCode = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const code = normalizeJoinCode(req.body?.code);
        if (!code) {
            return res.status(400).json({ message: 'Vui lòng nhập mã bài kiểm tra.' });
        }

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        const participant = await getParticipant(quiz.id, studentId);
        res.json({
            success: true,
            data: buildJoinLookupPayload(quiz, participant),
        });
    } catch (error) {
        next(error);
    }
};

exports.joinByCode = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const code = normalizeJoinCode(req.body?.code);
        if (!code) {
            return res.status(400).json({ message: 'Vui lòng nhập mã bài kiểm tra.' });
        }

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        const lookup = buildJoinLookupPayload(quiz);
        if (!lookup.canJoin) {
            return res.status(403).json({ message: lookup.joinStatus.reason || 'Mã tham gia không khả dụng.' });
        }

        const joinedBy = req.body?.joinedBy === 'link' ? 'link' : 'code';
        await db.query(
            `INSERT INTO quiz_participants (quiz_id, student_id, joined_by, status)
             VALUES (?, ?, ?, 'joined')
             ON DUPLICATE KEY UPDATE
                joined_by = CASE WHEN status = 'joined' THEN VALUES(joined_by) ELSE joined_by END,
                updated_at = CURRENT_TIMESTAMP`,
            [quiz.id, studentId, joinedBy]
        );

        const participant = await getParticipant(quiz.id, studentId);
        res.status(201).json({
            success: true,
            message: 'Đã tham gia bài kiểm tra.',
            data: {
                quizId: quiz.id,
                participantStatus: participant?.status || 'joined',
                nextPath: `/quiz/${quiz.id}`,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getMyQuizzes = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const [rows] = await db.query(
            `SELECT qp.quiz_id AS id, qp.status AS participantStatus, qp.joined_by AS joinedBy,
                    qp.joined_at AS joinedAt, qp.updated_at AS participantUpdatedAt,
                    q.title, q.description, q.category_id AS category,
                    c.name AS categoryName, c.slug AS categorySlug,
                    q.question_count AS questions, q.duration, q.difficulty,
                    q.passing_score AS passRate, q.accent, q.status AS quizStatus,
                    q.access_type AS accessType, q.quiz_type AS quizType,
                    u.name AS teacherName,
                    qs.show_result_after, qs.show_explanation, qs.close_at,
                    (SELECT qa.id
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id AND qa.user_id = ?
                     ORDER BY CASE
                              WHEN qa.status = 'submitted' THEN 0
                              WHEN qa.status = 'in_progress' THEN 1
                              ELSE 2
                              END,
                              COALESCE(qa.submitted_at, qa.started_at) DESC
                     LIMIT 1) AS latestAttemptId,
                    (SELECT qa.status
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id AND qa.user_id = ?
                     ORDER BY CASE
                              WHEN qa.status = 'submitted' THEN 0
                              WHEN qa.status = 'in_progress' THEN 1
                              ELSE 2
                              END,
                              COALESCE(qa.submitted_at, qa.started_at) DESC
                     LIMIT 1) AS latestAttemptStatus,
                    (SELECT qa.score
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted'
                     ORDER BY qa.submitted_at DESC
                     LIMIT 1) AS latestScore,
                    (SELECT qa.submitted_at
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted'
                     ORDER BY qa.submitted_at DESC
                     LIMIT 1) AS submittedAt,
                    (SELECT qa.id
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress'
                     ORDER BY qa.started_at DESC
                     LIMIT 1) AS inProgressAttemptId
             FROM quiz_participants qp
             JOIN quizzes q ON q.id = qp.quiz_id
             JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN users u ON u.id = q.created_by
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE qp.student_id = ?
             ORDER BY qp.updated_at DESC, qp.joined_at DESC`,
            [studentId, studentId, studentId, studentId, studentId, studentId]
        );

        const statusLabel = {
            joined: 'Chưa làm',
            in_progress: 'Đang làm',
            submitted: 'Đã nộp',
        };

        const data = rows.map((row) => {
            const hasSubmittedAttempt = row.submittedAt !== null && row.submittedAt !== undefined;
            const resolvedStatus = hasSubmittedAttempt || row.latestAttemptStatus === 'submitted'
                ? 'submitted'
                : row.latestAttemptStatus === 'in_progress'
                    ? 'in_progress'
                    : row.participantStatus || 'joined';

            const feedbackGate = buildFeedbackGate(row);

            return {
                id: row.id,
                title: row.title,
                description: row.description || '',
                teacherName: row.teacherName || 'Giảng viên',
                category: row.category,
                categoryName: row.categoryName,
                categorySlug: row.categorySlug,
                questions: Number(row.questions || 0),
                duration: Number(row.duration || 0),
                difficulty: row.difficulty,
                passRate: Number(row.passRate || 0),
                accent: row.accent || '#2563eb',
                quizStatus: row.quizStatus,
                accessType: row.accessType,
                quizType: row.quizType,
                participantStatus: resolvedStatus,
                participantStatusLabel: statusLabel[resolvedStatus] || 'Chưa làm',
                joinedBy: row.joinedBy,
                joinedAt: row.joinedAt,
                submittedAt: row.submittedAt,
                inProgressAttemptId: row.inProgressAttemptId || null,
                latestAttempt: row.latestAttemptId ? {
                    id: row.latestAttemptId,
                    status: row.latestAttemptStatus,
                    score: feedbackGate.canReviewAnswers && row.latestScore !== null && row.latestScore !== undefined ? Number(row.latestScore) : null,
                    submittedAt: row.submittedAt,
                    canReviewAnswers: feedbackGate.canReviewAnswers,
                    feedbackStatus: feedbackGate.feedbackStatus,
                } : null,
            };
        });
        const reviewableScores = data
            .map((item) => item.latestAttempt?.score)
            .filter((score) => Number.isFinite(Number(score)))
            .map(Number);

        res.json({
            success: true,
            data,
            stats: {
                total: data.length,
                joined: data.filter((item) => item.participantStatus === 'joined').length,
                inProgress: data.filter((item) => item.participantStatus === 'in_progress').length,
                submitted: data.filter((item) => item.participantStatus === 'submitted').length,
                bestScore: reviewableScores.length ? Math.max(...reviewableScores) : null,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getPracticeQuizzes = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const {
            keyword = '',
            categoryId = '',
            difficulty = '',
            sort = 'newest',
        } = req.query;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
        const offset = (page - 1) * limit;
        const where = [
            "q.quiz_type = 'practice'",
            "q.access_type = 'public'",
            "q.status = 'published'",
        ];
        const values = [];
        const normalizedKeyword = normalizeText(keyword);
        const normalizedDifficulty = normalizeText(difficulty);

        if (normalizedKeyword) {
            where.push('(q.title LIKE ? OR q.description LIKE ?)');
            values.push(`%${normalizedKeyword}%`, `%${normalizedKeyword}%`);
        }
        if (categoryId && categoryId !== 'all') {
            where.push('q.category_id = ?');
            values.push(categoryId);
        }
        if (normalizedDifficulty && normalizedDifficulty !== 'all') {
            where.push('q.difficulty = ?');
            values.push(normalizedDifficulty);
        }

        const whereSql = where.join(' AND ');
        const orderSql = normalizePracticeSort(sort);

        const [rows, countRows, categories] = await Promise.all([
            db.query(
                `SELECT q.id, q.title, q.description,
                        q.category_id AS category, q.category_id AS categoryId,
                        c.name AS categoryName, c.slug AS categorySlug,
                        q.question_count AS questions, q.question_count AS totalQuestions,
                        q.duration, q.duration AS durationMinutes, q.difficulty,
                        q.passing_score AS passRate, q.passing_score AS passingScore,
                        q.accent, q.created_at AS createdAt,
                        q.status AS quizStatus, q.access_type AS accessType, q.quiz_type AS quizType,
                        u.name AS teacherName,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS attemptCount,
                        (SELECT ROUND(AVG(qa.score), 0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS averageScore,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 0) AS rating
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN users u ON u.id = q.created_by
                 WHERE ${whereSql}
                 ORDER BY ${orderSql}
                 LIMIT ? OFFSET ?`,
                [...getQuizStatusParams(studentId), ...values, limit, offset]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${whereSql}`,
                values
            ),
            getCategoriesWithAll(),
        ]);

        const data = rows[0].map(buildPracticePayload);
        const total = toSafeNumber(countRows[0][0]?.total);

        res.json({
            success: true,
            categories,
            data,
            quizzes: data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getPracticeQuizDetail = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const quizId = req.params.id;
        const [rows] = await db.query(
            `SELECT q.id, q.title, q.description,
                    q.category_id AS category, q.category_id AS categoryId,
                    c.name AS categoryName, c.slug AS categorySlug,
                    q.question_count AS questions, q.question_count AS totalQuestions,
                    q.duration, q.duration AS durationMinutes, q.difficulty,
                    q.passing_score AS passRate, q.passing_score AS passingScore,
                    q.accent, q.created_at AS createdAt,
                    q.status AS quizStatus, q.access_type AS accessType, q.quiz_type AS quizType,
                    u.name AS teacherName,
                    ${getQuizStatusSelect()},
                    (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                    (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS attemptCount,
                    (SELECT ROUND(AVG(qa.score), 0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS averageScore,
                    COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 0) AS rating
             FROM quizzes q
             JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN users u ON u.id = q.created_by
             WHERE q.id = ?
               AND q.quiz_type = 'practice'
               AND q.access_type = 'public'
               AND q.status = 'published'
             LIMIT 1`,
            [...getQuizStatusParams(studentId), quizId]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy quiz ôn tập công khai.' });
        }

        res.json({
            success: true,
            data: buildPracticePayload(rows[0]),
        });
    } catch (error) {
        next(error);
    }
};

exports.getSummary = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);

        const [
            [quizStatsRows],
            [attemptStatsRows],
            [recommendedRows],
            [trendRows],
            [activityRows],
            profileRows,
            [progressStatsRows],
            [streakRows],
            [quickQuizRows],
        ] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS totalQuizzes,
                        COALESCE(SUM(duration), 0) AS totalDuration
                 FROM quizzes
                 WHERE status = 'published'`
            ),
            db.query(
                `SELECT COUNT(*) AS totalAttempts,
                        COALESCE(ROUND(AVG(score)), 0) AS averageScore,
                        SUM(CASE WHEN result = 'passed' THEN 1 ELSE 0 END) AS passedAttempts
                 FROM quiz_attempts
                 WHERE user_id = ? AND status = 'submitted'`,
                [studentId]
            ),
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category,
                        c.name AS categoryName, c.slug AS categorySlug,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.passing_score AS passRate, q.accent,
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE q.status = 'published'
                 ORDER BY participants DESC, q.created_at DESC
                 LIMIT 1`
            ),
            db.query(
                `SELECT CONCAT('T', MONTH(submitted_at)) AS month,
                        ROUND(AVG(score)) AS score,
                        LEAST(85, 56 + COUNT(*) * 4) AS target,
                        MIN(submitted_at) AS firstDate
                 FROM quiz_attempts
                 WHERE user_id = ? AND status = 'submitted'
                 GROUP BY YEAR(submitted_at), MONTH(submitted_at)
                 ORDER BY firstDate ASC`,
                [studentId]
            ),
            db.query(
                `SELECT a.quiz_id AS id, q.title,
                        DATE_FORMAT(a.submitted_at, '%d/%m/%Y') AS date,
                        a.score,
                        CASE WHEN a.result = 'passed' THEN 'Đạt' ELSE 'Chưa đạt' END AS status
                 FROM quiz_attempts a
                 JOIN quizzes q ON q.id = a.quiz_id
                 WHERE a.user_id = ? AND a.status = 'submitted'
                 ORDER BY a.submitted_at DESC
                 LIMIT 4`,
                [studentId]
            ),
            getProfile(studentId, req),
            db.query(
                `SELECT COUNT(DISTINCT CASE WHEN status = 'submitted' THEN quiz_id END) AS completedQuizzes,
                        COUNT(DISTINCT CASE WHEN status = 'in_progress' THEN quiz_id END) AS inProgressQuizzes,
                        COALESCE(SUM(CASE WHEN status = 'submitted' THEN time_taken_seconds ELSE 0 END), 0) AS totalStudySeconds
                 FROM quiz_attempts
                 WHERE user_id = ?`,
                [studentId]
            ),
            db.query(
                `SELECT DISTINCT DATE(submitted_at) AS studyDate
                 FROM quiz_attempts
                 WHERE user_id = ? AND status = 'submitted' AND submitted_at IS NOT NULL
                 ORDER BY studyDate DESC
                 LIMIT 180`,
                [studentId]
            ),
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category,
                        c.name AS categoryName, c.slug AS categorySlug,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.passing_score AS passRate, q.accent,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE q.status = 'published'
                 ORDER BY
                    CASE
                        WHEN EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress') THEN 0
                        WHEN NOT EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted') THEN 1
                        ELSE 2
                    END,
                    q.created_at DESC
                 LIMIT 18`,
                [...getQuizStatusParams(studentId), studentId, studentId]
            ),
        ]);

        const quizStats = quizStatsRows[0] || {};
        const attemptStats = attemptStatsRows[0] || {};
        const progressStats = progressStatsRows[0] || {};
        const averageScore = Number(attemptStats.averageScore || 0);
        const totalAttempts = Number(attemptStats.totalAttempts || 0);
        const passedAttempts = Number(attemptStats.passedAttempts || 0);
        const totalQuizzes = Number(quizStats.totalQuizzes || 0);
        const completedQuizzes = Number(progressStats.completedQuizzes || 0);
        const inProgressQuizzes = Number(progressStats.inProgressQuizzes || 0);
        const totalStudySeconds = Number(progressStats.totalStudySeconds || 0);
        const todoQuizzes = Math.max(totalQuizzes - completedQuizzes, 0);
        const completionRate = totalQuizzes > 0 ? Math.round((completedQuizzes / totalQuizzes) * 100) : 0;
        const studyStreak = calculateStudyStreak(streakRows);
        const quickQuizzes = quickQuizRows.map(mapQuiz);
        const quickLanes = {
            todo: quickQuizzes.filter((quiz) => quiz.learningStatus === 'todo' || quiz.learningStatus === 'new').slice(0, 4),
            inProgress: quickQuizzes.filter((quiz) => quiz.learningStatus === 'in_progress').slice(0, 3),
            completed: quickQuizzes.filter((quiz) => quiz.learningStatus === 'completed').slice(0, 3),
        };
        const recommendedQuiz = quickLanes.inProgress[0]
            || quickLanes.todo[0]
            || quickLanes.completed[0]
            || (recommendedRows[0] ? mapQuiz(recommendedRows[0]) : null);
        const passRate = totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0;
        const dashboardStats = [
            {
                icon: 'list',
                label: 'Bài cần làm',
                value: todoQuizzes,
                detail: `${inProgressQuizzes} bài đang làm dở`,
                tone: 'blue',
            },
            {
                icon: 'score',
                label: 'Điểm trung bình',
                value: `${averageScore}%`,
                detail: totalAttempts > 0 ? `${totalAttempts} lượt làm đã ghi nhận` : 'Chưa có lượt làm',
                tone: 'green',
            },
            {
                icon: 'streak',
                label: 'Streak',
                value: `${studyStreak} ngày`,
                detail: studyStreak > 0 ? 'Giữ nhịp học liên tục' : 'Làm một bài để bắt đầu streak',
                tone: 'orange',
            },
            {
                icon: 'time',
                label: 'Thời gian học',
                value: formatStudyTime(totalStudySeconds),
                detail: passedAttempts > 0 ? `${passedAttempts}/${totalAttempts} bài đạt yêu cầu` : `${Number(quizStats.totalDuration || 0)} phút nội dung`,
                tone: 'violet',
            },
            {
                icon: 'rank',
                label: 'Hoàn thành',
                value: `${completionRate}%`,
                detail: `${completedQuizzes}/${totalQuizzes} bài đã hoàn thành`,
                tone: 'cyan',
            },
        ];

        res.json({
            success: true,
            stats: dashboardStats,
            legacyStats: [
                {
                    icon: 'list',
                    label: 'Bài thi khả dụng',
                    value: Number(quizStats.totalQuizzes || 0),
                    detail: `${Number(quizStats.totalDuration || 0)} phút nội dung`,
                    tone: 'blue',
                },
                {
                    icon: 'score',
                    label: 'Điểm trung bình',
                    value: `${averageScore}%`,
                    detail: totalAttempts > 0 ? `${totalAttempts} lượt làm đã ghi nhận` : 'Chưa có lượt làm',
                    tone: 'green',
                },
                {
                    icon: 'streak',
                    label: 'Bài đã đạt',
                    value: passedAttempts,
                    detail: totalAttempts > 0 ? `${passedAttempts}/${totalAttempts} bài đạt yêu cầu` : 'Bắt đầu luyện tập',
                    tone: 'orange',
                },
                {
                    icon: 'rank',
                    label: 'Mức sẵn sàng',
                    value: `${passRate}%`,
                    detail: 'Tỷ lệ đạt trên tổng bài đã làm',
                    tone: 'violet',
                },
            ],
            recommendedQuiz: recommendedRows[0] ? mapQuiz(recommendedRows[0]) : null,
            learningTrend: trendRows.map((row) => ({
                month: row.month,
                score: Number(row.score),
                target: Number(row.target),
            })),
            recentActivities: activityRows,
            profile: profileRows || null,
            studentStats: dashboardStats,
            smartRecommendedQuiz: recommendedQuiz,
            quickLanes,
        });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { name, email, phone, school, major, bio } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Họ tên không được để trống.' });
        }

        if (!email?.trim()) {
            return res.status(400).json({ message: 'Email không được để trống.' });
        }

        const [duplicated] = await db.query(
            'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
            [email.trim(), studentId]
        );

        if (duplicated.length > 0) {
            return res.status(409).json({ message: 'Email này đã được sử dụng bởi tài khoản khác.' });
        }

        await db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [name.trim(), email.trim(), studentId]
        );

        await db.query(
            `INSERT INTO student_profiles (user_id, phone, school, major, bio, join_date)
             VALUES (?, ?, ?, ?, ?, COALESCE((SELECT current_profile.join_date FROM (SELECT join_date FROM student_profiles WHERE user_id = ?) AS current_profile), CURRENT_DATE))
             ON DUPLICATE KEY UPDATE
                phone = VALUES(phone),
                school = VALUES(school),
                major = VALUES(major),
                bio = VALUES(bio)`,
            [
                studentId,
                phone?.trim() || null,
                school?.trim() || null,
                major?.trim() || null,
                bio?.trim() || null,
                studentId,
            ]
        );

        res.json({
            success: true,
            message: 'Cập nhật hồ sơ thành công.',
            profile: await getProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.uploadAvatar = async (req, res, next) => {
    try {
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1] || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readRequestBody(req, MAX_AVATAR_SIZE + 1024 * 128);
        const { file } = parseMultipartBody(body, boundary);
        const studentId = await getStudentId(req);

        if (!file || file.fieldName !== 'avatar') {
            return res.status(400).json({ message: 'Vui lòng chọn ảnh đại diện.' });
        }

        if (!allowedAvatarTypes[file.mimeType]) {
            return res.status(400).json({ message: 'Chỉ hỗ trợ JPG, PNG hoặc WebP.' });
        }

        if (file.buffer.length > MAX_AVATAR_SIZE) {
            return res.status(413).json({ message: 'Dung lượng ảnh tối đa là 2MB.' });
        }

        await fs.mkdir(AVATAR_DIR, { recursive: true });

        const filename = `${studentId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${allowedAvatarTypes[file.mimeType]}`;
        const filePath = path.join(AVATAR_DIR, filename);
        const publicPath = `/uploads/avatars/${filename}`;

        await fs.writeFile(filePath, file.buffer);

        await db.query(
            `INSERT INTO student_profiles (user_id, avatar_url, join_date)
             VALUES (?, ?, CURRENT_DATE)
             ON DUPLICATE KEY UPDATE avatar_url = VALUES(avatar_url)`,
            [studentId, publicPath]
        );

        await db.query(
            'UPDATE users SET avatar = ? WHERE id = ?',
            [publicPath, studentId]
        );

        res.json({
            success: true,
            message: 'Cập nhật ảnh đại diện thành công.',
            avatarUrl: getPublicAvatarUrl(req, publicPath),
            profile: await getProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuizzes = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const {
            tuKhoa = '',
            danhMuc = 'all',
            doKho = 'all',
            sapXep = 'recommended',
            trangThai = 'all',
        } = req.query;

        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 24);
        const offset = (page - 1) * limit;
        const conditions = ["q.status = 'published'"];
        const values = [];

        if (tuKhoa.trim()) {
            const keyword = `%${tuKhoa.trim()}%`;
            conditions.push('(q.title LIKE ? OR q.description LIKE ? OR c.name LIKE ?)');
            values.push(keyword, keyword, keyword);
        }

        if (danhMuc && danhMuc !== 'all') {
            conditions.push('q.category_id = ?');
            values.push(danhMuc);
        }

        if (doKho && doKho !== 'all') {
            conditions.push('q.difficulty = ?');
            values.push(doKho);
        }

        if (trangThai && trangThai !== 'all') {
            if (trangThai === 'in_progress') {
                conditions.push(`EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress')`);
                values.push(studentId);
            } else if (trangThai === 'completed') {
                conditions.push(`EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted')`);
                values.push(studentId);
            } else if (trangThai === 'new') {
                conditions.push('q.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
            } else if (trangThai === 'todo') {
                conditions.push(`NOT EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status IN ('in_progress', 'submitted'))`);
                values.push(studentId);
            }
        }

        const whereSql = conditions.join(' AND ');
        let orderSql = sortMap[sapXep] || sortMap.recommended;
        let orderValues = [];
        if (sapXep === 'recommended') {
            orderSql = `
                CASE
                    WHEN EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress') THEN 0
                    WHEN NOT EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted') THEN 1
                    ELSE 2
                END,
                participants DESC,
                q.created_at DESC`;
            orderValues = [studentId, studentId];
        }

        const [quizRows, countRows, categories] = await Promise.all([
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category,
                        c.name AS categoryName, c.slug AS categorySlug,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.passing_score AS passRate, q.accent,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${whereSql}
                 ORDER BY ${orderSql}
                 LIMIT ? OFFSET ?`,
                [...getQuizStatusParams(studentId), ...values, ...orderValues, limit, offset]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${whereSql}`,
                values
            ),
            getCategoriesWithAll(),
        ]);

        const totalItems = Number(countRows[0][0]?.total || 0);
        const totalPages = Math.max(Math.ceil(totalItems / limit), 1);

        res.json({
            success: true,
            categories,
            data: quizRows[0].map(mapQuiz),
            pagination: {
                currentPage: page,
                pageSize: limit,
                totalPages,
                totalItems,
                hasPrev: page > 1,
                hasNext: page < totalPages,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getHistory = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);

        const [historyRows] = await db.query(
            `SELECT a.id AS attemptId, a.quiz_id AS id, q.title,
                    DATE_FORMAT(a.submitted_at, '%d/%m/%Y') AS date,
                    a.score,
                    a.correct_answers AS correct,
                    a.total_questions AS total,
                    a.time_taken_seconds AS durationSeconds,
                    CASE WHEN a.result = 'passed' THEN 'Đạt' ELSE 'Chưa đạt' END AS status,
                    qs.show_result_after, qs.show_explanation, qs.close_at
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE a.user_id = ? AND a.status = 'submitted'
             ORDER BY a.submitted_at DESC`,
            [studentId]
        );

        const attempts = historyRows.map((row) => {
            const feedbackGate = buildFeedbackGate(row);
            const canReviewAnswers = feedbackGate.canReviewAnswers;

            return {
                attemptId: row.attemptId,
                id: row.id,
                title: row.title,
                date: row.date,
                score: canReviewAnswers ? Number(row.score) : null,
                correct: canReviewAnswers ? Number(row.correct) : null,
                total: Number(row.total || 0),
                durationSeconds: Number(row.durationSeconds || 0),
                duration: formatDuration(Number(row.durationSeconds)),
                status: canReviewAnswers ? row.status : 'Chờ phản hồi',
                canReviewAnswers,
                feedbackStatus: feedbackGate.feedbackStatus,
            };
        });
        const releasedAttempts = attempts.filter((attempt) => attempt.canReviewAnswers);
        const averageScore = releasedAttempts.length
            ? Math.round(releasedAttempts.reduce((sum, attempt) => sum + Number(attempt.score || 0), 0) / releasedAttempts.length)
            : 0;
        const bestScore = releasedAttempts.length
            ? Math.max(...releasedAttempts.map((attempt) => Number(attempt.score || 0)))
            : 0;

        res.json({
            success: true,
            data: attempts,
            stats: {
                totalAttempts: attempts.length,
                passedAttempts: releasedAttempts.filter((attempt) => attempt.status === 'Đạt').length,
                averageScore,
                bestScore,
                pendingFeedbackAttempts: attempts.filter((attempt) => !attempt.canReviewAnswers).length,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.updatePassword = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { currentPassword, newPassword } = req.body;

        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 8 ký tự.' });
        }

        const [rows] = await db.query('SELECT password FROM users WHERE id = ? LIMIT 1', [studentId]);
        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
        }

        const userPassword = rows[0].password;

        if (userPassword && userPassword !== '') {
            if (!currentPassword) {
                return res.status(400).json({ message: 'Vui lòng nhập mật khẩu hiện tại.' });
            }
            const isMatch = await bcrypt.compare(currentPassword, userPassword);
            if (!isMatch) {
                return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
            }
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, studentId]);

        res.json({
            success: true,
            message: 'Đổi mật khẩu thành công.',
            profile: await getProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

// ─── Quiz Info (for QuizInfoPage) ───────────────────
exports.getQuizInfo = async (req, res, next) => {
    try {
        const quizId = req.params.id;
        const studentId = await getStudentId(req);

        const [quizRows] = await db.query(
            `SELECT q.id, q.title, q.description, q.category_id, c.name AS categoryName,
                    c.slug AS categorySlug, c.icon AS categoryIcon,
                    q.question_count, q.duration, q.difficulty, q.passing_score, q.accent, q.created_at,
                    (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                    COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
             FROM quizzes q
             JOIN quiz_categories c ON c.id = q.category_id
             WHERE q.id = ? AND q.status = 'published'
             LIMIT 1`,
            [quizId]
        );

        if (!quizRows.length) {
            return res.status(404).json({ message: 'Không tìm thấy bài thi hoặc bài thi chưa được công khai.' });
        }

        const quiz = quizRows[0];

        // Get quiz settings
        const [settingsRows] = await db.query('SELECT * FROM quiz_settings WHERE quiz_id = ?', [quizId]);
        const settings = settingsRows[0] || {};

        const [[attemptCountRows], [inProgressRows], [attemptHistoryRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS count FROM quiz_attempts WHERE user_id = ? AND quiz_id = ? AND status = 'submitted'`,
                [studentId, quizId]
            ),
            db.query(
                `SELECT a.id, a.started_at,
                        TIMESTAMPDIFF(SECOND, a.started_at, NOW()) AS elapsedSeconds,
                        (SELECT COUNT(DISTINCT aa.question_id)
                         FROM attempt_answers aa
                         WHERE aa.attempt_id = a.id AND aa.selected_option_id IS NOT NULL) AS savedAnswerCount
                 FROM quiz_attempts a
                 WHERE a.user_id = ? AND a.quiz_id = ? AND a.status = 'in_progress'
                 ORDER BY a.started_at DESC
                 LIMIT 1`,
                [studentId, quizId]
            ),
            db.query(
                `SELECT a.id AS attemptId,
                        DATE_FORMAT(a.submitted_at, '%d/%m/%Y %H:%i') AS submittedAt,
                        a.submitted_at AS submittedAtRaw,
                        a.score,
                        a.correct_answers AS correctAnswers,
                        a.total_questions AS totalQuestions,
                        a.time_taken_seconds AS timeTakenSeconds,
                        a.result
                 FROM quiz_attempts a
                 WHERE a.user_id = ? AND a.quiz_id = ? AND a.status = 'submitted'
                 ORDER BY a.submitted_at DESC`,
                [studentId, quizId]
            ),
        ]);

        const attemptCount = Number(attemptCountRows[0]?.count || 0);
        const maxAttempts = Number(settings.max_attempts || 0); // 0 = unlimited
        const remainingAttempts = maxAttempts === 0 ? null : Math.max(maxAttempts - attemptCount, 0);
        const inProgressAttempt = inProgressRows[0] || null;
        const savedAnswerCount = Number(inProgressAttempt?.savedAnswerCount || 0);
        const progress = inProgressAttempt
            ? Math.min(Math.round((savedAnswerCount / Math.max(Number(quiz.question_count || 1), 1)) * 100), 95)
            : attemptCount > 0 ? 100 : 0;
        const isNew = new Date(quiz.created_at).getTime() >= Date.now() - 7 * 24 * 60 * 60 * 1000;

        let personalStatus = 'todo';
        if (inProgressAttempt) personalStatus = 'in_progress';
        else if (attemptCount > 0) personalStatus = 'completed';
        else if (isNew) personalStatus = 'new';

        const personalStatusLabel = {
            todo: 'Chưa làm',
            new: 'Mới',
            in_progress: 'Đang làm dở',
            completed: 'Đã hoàn thành',
        }[personalStatus];

        const attemptHistory = attemptHistoryRows.map((attempt) => ({
            ...attempt,
            score: Number(attempt.score || 0),
            correctAnswers: Number(attempt.correctAnswers || 0),
            totalQuestions: Number(attempt.totalQuestions || 0),
            timeTakenSeconds: Number(attempt.timeTakenSeconds || 0),
            duration: formatReadableDuration(Number(attempt.timeTakenSeconds || 0)),
            statusLabel: attempt.result === 'passed' ? 'Đạt' : 'Chưa đạt',
        }));
        const latestSubmittedAttempt = attemptHistory[0] || null;

        res.json({
            success: true,
            data: {
                ...quiz,
                participants: Number(quiz.participants),
                rating: Number(quiz.rating),
                isNew,
                progress,
                personalStatus,
                personalStatusLabel,
                remainingAttempts,
                latestSubmittedAttemptId: latestSubmittedAttempt?.attemptId || null,
                latestScore: latestSubmittedAttempt?.score ?? null,
                bestScore: attemptHistory.reduce((best, attempt) => Math.max(best, attempt.score), 0),
                attemptHistory,
                settings: {
                    maxAttempts: maxAttempts,
                    shuffleQuestions: !!settings.shuffle_questions,
                    shuffleOptions: !!settings.shuffle_options,
                    showExplanation: settings.show_explanation !== undefined ? !!settings.show_explanation : true,
                },
                studentAttempts: attemptCount,
                canAttempt: maxAttempts === 0 || attemptCount < maxAttempts,
                inProgressAttemptId: inProgressAttempt?.id || null,
                inProgressAttempt: inProgressAttempt ? {
                    id: inProgressAttempt.id,
                    startedAt: inProgressAttempt.started_at,
                    elapsedSeconds: Number(inProgressAttempt.elapsedSeconds || 0),
                    savedAnswerCount,
                } : null,
            },
        });
    } catch (error) {
        next(error);
    }
};

// ─── Start Quiz (create attempt + return questions) ──
exports.startQuiz = async (req, res, next) => {
    try {
        const quizId = req.params.id;
        const studentId = await getStudentId(req);

        // Validate quiz exists and is published
        const [quizRows] = await db.query(
            `SELECT q.id, q.duration, q.question_count, q.join_code,
                    q.join_enabled, q.access_type, q.quiz_type
             FROM quizzes q
             WHERE q.id = ? AND q.status = 'published'
             LIMIT 1`,
            [quizId]
        );
        if (!quizRows.length) {
            return res.status(404).json({ message: 'Bài thi không tồn tại hoặc chưa được công khai.' });
        }
        const quiz = quizRows[0];

        const participant = await getParticipant(quizId, studentId);
        if (!canStartQuizByAccess(quiz, participant)) {
            return res.status(403).json({ message: 'Bạn cần tham gia bài kiểm tra bằng mã/link trước khi bắt đầu.' });
        }

        // Check max attempts
        const [settingsRows] = await db.query(
            `SELECT max_attempts, shuffle_questions, shuffle_options,
                    anti_cheat_enabled, max_tab_switches, fullscreen_mode
             FROM quiz_settings WHERE quiz_id = ?`,
            [quizId]
        );
        const settings = settingsRows[0] || {};
        const maxAttempts = Number(settings.max_attempts || 0);

        if (maxAttempts > 0) {
            const [countRows] = await db.query(
                `SELECT COUNT(*) AS count FROM quiz_attempts WHERE user_id = ? AND quiz_id = ? AND status = 'submitted'`,
                [studentId, quizId]
            );
            if (Number(countRows[0].count) >= maxAttempts) {
                return res.status(403).json({ message: `Bạn đã dùng hết ${maxAttempts} lượt thi cho bài này.` });
            }
        }

        // Check for existing in-progress attempt — resume it
        const [existingAttempt] = await db.query(
            `SELECT id, TIMESTAMPDIFF(SECOND, started_at, NOW()) AS elapsedSeconds
             FROM quiz_attempts
             WHERE user_id = ? AND quiz_id = ? AND status = 'in_progress'
             LIMIT 1`,
            [studentId, quizId]
        );

        let attemptId;
        let elapsedSeconds = 0;
        if (existingAttempt.length > 0) {
            attemptId = existingAttempt[0].id;
            elapsedSeconds = Number(existingAttempt[0].elapsedSeconds || 0);
        } else {
            const [result] = await db.query(
                `INSERT INTO quiz_attempts (user_id, quiz_id, total_questions, status) VALUES (?, ?, ?, 'in_progress')`,
                [studentId, quizId, quiz.question_count]
            );
            attemptId = result.insertId;
        }

        if (participant) {
            await db.query(
                `UPDATE quiz_participants
                 SET status = CASE WHEN status = 'submitted' THEN status ELSE 'in_progress' END,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE quiz_id = ? AND student_id = ?`,
                [quizId, studentId]
            );
        }

        await safeEnsureExamSession(attemptId);

        // Fetch questions for this quiz (without is_correct)
        let orderBy = 'qq.order_number ASC';
        if (settings.shuffle_questions) orderBy = 'RAND()';

        const [questions] = await db.query(
            `SELECT q.id, q.content, q.difficulty
             FROM quiz_questions qq
             JOIN questions q ON q.id = qq.question_id
             WHERE qq.quiz_id = ?
             ORDER BY ${orderBy}`,
            [quizId]
        );

        // Fetch options for each question (without is_correct)
        for (const question of questions) {
            let optOrderBy = 'sort_order ASC';
            if (settings.shuffle_options) optOrderBy = 'RAND()';

            const [options] = await db.query(
                `SELECT id, option_text FROM question_options WHERE question_id = ? ORDER BY ${optOrderBy}`,
                [question.id]
            );
            question.options = options;
        }

        // Load any previously saved answers for this attempt (resume support)
        const [savedAnswers] = await db.query(
            `SELECT question_id, selected_option_id, is_flagged FROM attempt_answers WHERE attempt_id = ?`,
            [attemptId]
        );

        res.json({
            success: true,
            attemptId,
            duration: quiz.duration,
            remainingSeconds: Math.max((Number(quiz.duration || 0) * 60) - elapsedSeconds, 0),
            security: {
                antiCheatEnabled: !!settings.anti_cheat_enabled,
                maxTabSwitches: Number(settings.max_tab_switches || 5),
                fullscreenMode: !!settings.fullscreen_mode,
            },
            questions,
            savedAnswers: savedAnswers.map(a => ({
                questionId: a.question_id,
                selectedOptionId: a.selected_option_id,
                isFlagged: !!a.is_flagged,
            })),
        });
    } catch (error) {
        next(error);
    }
};

// ─── Submit Quiz (grade + save) ─────────────────────
exports.submitQuiz = async (req, res, next) => {
    try {
        const quizId = req.params.id;
        const studentId = await getStudentId(req);
        const { attemptId, answers } = req.body;
        // answers = [{ questionId, selectedOptionId }]

        if (!attemptId) return res.status(400).json({ message: 'Thiếu mã lượt thi.' });

        // Verify attempt belongs to this student and is in_progress
        const [attemptRows] = await db.query(
            `SELECT id, started_at FROM quiz_attempts WHERE id = ? AND user_id = ? AND quiz_id = ? AND status = 'in_progress' LIMIT 1`,
            [attemptId, studentId, quizId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Lượt thi không hợp lệ hoặc đã nộp.' });
        }

        const attempt = attemptRows[0];
        const startedAt = new Date(attempt.started_at);
        const now = new Date();
        let timeTakenSeconds = Math.round((now - startedAt) / 1000);

        // Get quiz info for passing score and duration
        const [quizRows] = await db.query('SELECT title, duration, passing_score, question_count, created_by FROM quizzes WHERE id = ?', [quizId]);
        const passingScore = Number(quizRows[0]?.passing_score || 60);
        const totalQuestions = Number(quizRows[0]?.question_count || 0);
        const durationSeconds = Number(quizRows[0]?.duration || 0) * 60;
        const [settingsRows] = await db.query(
            `SELECT show_result_after, show_explanation, close_at
             FROM quiz_settings
             WHERE quiz_id = ?
             LIMIT 1`,
            [quizId]
        );
        const feedbackGate = buildFeedbackGate(settingsRows[0] || {});

        // Enforce time limit (with 30s grace period for network delays)
        if (durationSeconds > 0 && timeTakenSeconds > durationSeconds + 30) {
            // Cap the recorded time to the max duration so it doesn't look anomalous in reports
            timeTakenSeconds = durationSeconds;
        }

        // Clear any previously saved answers for this attempt (in case of re-submit)
        await db.query('DELETE FROM attempt_answers WHERE attempt_id = ?', [attemptId]);

        // Grade each answer
        let correctCount = 0;
        const validAnswers = Array.isArray(answers) ? answers : [];

        for (const ans of validAnswers) {
            if (!ans.questionId) continue;

            let isCorrect = null;
            if (ans.selectedOptionId) {
                const [optRows] = await db.query(
                    'SELECT is_correct FROM question_options WHERE id = ? AND question_id = ?',
                    [ans.selectedOptionId, ans.questionId]
                );
                isCorrect = optRows.length > 0 ? !!optRows[0].is_correct : false;
                if (isCorrect) correctCount++;
            }

            await db.query(
                `INSERT INTO attempt_answers (attempt_id, question_id, selected_option_id, is_correct, answered_at)
                 VALUES (?, ?, ?, ?, NOW())`,
                [attemptId, ans.questionId, ans.selectedOptionId || null, isCorrect]
            );
        }

        // Calculate score percentage
        const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
        const result = scorePercent >= passingScore ? 'passed' : 'failed';

        // Update attempt
        await db.query(
            `UPDATE quiz_attempts SET
                submitted_at = NOW(), score = ?, total_questions = ?, correct_answers = ?,
                time_taken_seconds = ?, status = 'submitted', result = ?
             WHERE id = ?`,
            [scorePercent, totalQuestions, correctCount, timeTakenSeconds, result, attemptId]
        );

        await db.query(
            `UPDATE quiz_participants
             SET status = 'submitted', updated_at = CURRENT_TIMESTAMP
             WHERE quiz_id = ? AND student_id = ?`,
            [quizId, studentId]
        );

        if (quizRows[0]?.created_by) {
            await safeCreateNotification(quizRows[0].created_by, {
                title: 'Học viên vừa nộp bài',
                message: `${req.user?.email || 'Một học viên'} đã nộp bài "${quizRows[0].title}" với điểm ${scorePercent}%.`,
                type: 'quiz',
                link: `/teacher/dashboard?tab=results`,
            });
        }

        res.json({
            success: true,
            attemptId,
            score: feedbackGate.canReviewAnswers ? scorePercent : null,
            correctAnswers: feedbackGate.canReviewAnswers ? correctCount : null,
            totalQuestions,
            timeTakenSeconds,
            result: feedbackGate.canReviewAnswers ? result : null,
            passingScore: feedbackGate.canReviewAnswers ? passingScore : null,
            canReviewAnswers: feedbackGate.canReviewAnswers,
            feedbackStatus: feedbackGate.feedbackStatus,
            feedbackMessage: feedbackGate.feedbackMessage,
        });
    } catch (error) {
        next(error);
    }
};

// ─── Auto-save single answer during quiz ────────────
exports.saveAnswer = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { attemptId, questionId, selectedOptionId, isFlagged } = req.body;

        // Verify attempt and check time limit
        const [attemptRows] = await db.query(
            `SELECT a.id, a.started_at, q.duration 
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             WHERE a.id = ? AND a.user_id = ? AND a.status = 'in_progress' LIMIT 1`,
            [attemptId, studentId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Lượt thi không hợp lệ hoặc đã nộp.' });
        }

        const attempt = attemptRows[0];
        const startedAt = new Date(attempt.started_at);
        const now = new Date();
        const timeTakenSeconds = Math.round((now - startedAt) / 1000);
        const durationSeconds = Number(attempt.duration || 0) * 60;

        // Enforce time limit on auto-save (with 10s grace period)
        if (durationSeconds > 0 && timeTakenSeconds > durationSeconds + 10) {
            return res.status(403).json({ message: 'Đã hết thời gian làm bài, không thể lưu thêm đáp án.' });
        }

        await db.query(
            `INSERT INTO attempt_answers (attempt_id, question_id, selected_option_id, is_flagged, answered_at)
             VALUES (?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE selected_option_id = VALUES(selected_option_id), is_flagged = VALUES(is_flagged), answered_at = NOW()`,
            [attemptId, questionId, selectedOptionId || null, isFlagged ? 1 : 0]
        );

        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};

// ─── Log anti-cheat event during quiz ───────────────────
exports.logQuizSecurityEvent = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { attemptId, quizId, eventType, metadata = {} } = req.body;

        if (!attemptId) return res.status(400).json({ message: 'Thiếu mã lượt thi.' });
        if (!SECURITY_EVENT_TYPES.has(eventType)) return res.status(400).json({ message: 'Sự kiện bảo mật không hợp lệ.' });

        const [attemptRows] = await db.query(
            `SELECT a.id, a.quiz_id, a.user_id, COALESCE(qs.max_tab_switches, 5) AS max_tab_switches
             FROM quiz_attempts a
             LEFT JOIN quiz_settings qs ON qs.quiz_id = a.quiz_id
             WHERE a.id = ? AND a.user_id = ? AND a.status = 'in_progress'
             LIMIT 1`,
            [attemptId, studentId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Lượt thi không hợp lệ hoặc đã nộp.' });
        }
        const attempt = attemptRows[0];
        if (quizId && Number(quizId) !== Number(attempt.quiz_id)) {
            return res.status(403).json({ message: 'Lượt thi không thuộc bài thi này.' });
        }

        const sessionAvailable = await safeEnsureExamSession(attemptId);
        if (!sessionAvailable) {
            return res.json({ success: true, skipped: true });
        }

        const [sessionRows] = await db.query(
            `SELECT tab_switch_count, copy_count, right_click_count, fullscreen_exits, violation_level, log_data
             FROM exam_sessions
             WHERE attempt_id = ?
             LIMIT 1`,
            [attemptId]
        );
        const current = sessionRows[0] || {};
        const counts = {
            tab_switch_count: Number(current.tab_switch_count || 0),
            copy_count: Number(current.copy_count || 0),
            right_click_count: Number(current.right_click_count || 0),
            fullscreen_exits: Number(current.fullscreen_exits || 0),
        };

        const logData = parseSecurityLog(current.log_data);
        const now = new Date();
        const lastSameEvent = [...logData].reverse().find((item) => item?.eventType === eventType);
        const lastSameTime = lastSameEvent ? new Date(lastSameEvent.eventTime || lastSameEvent.createdAt).getTime() : 0;
        const duplicateTooSoon = lastSameTime && now.getTime() - lastSameTime < 1500;

        if (!duplicateTooSoon) {
            const countField = EVENT_COUNT_FIELD[eventType];
            if (countField) counts[countField] += 1;
        }

        logData.push({
            eventType,
            eventTime: now.toISOString(),
            metadata: sanitizeSecurityMetadata(metadata),
            createdAt: now.toISOString(),
        });

        const violationLevel = calculateViolationLevel(counts);
        const securitySummary = buildSecuritySummary(counts, violationLevel);

        await db.query(
            `UPDATE exam_sessions
             SET quiz_id = COALESCE(quiz_id, ?),
                 student_id = COALESCE(student_id, ?),
                 tab_switch_count = ?,
                 copy_count = ?,
                 right_click_count = ?,
                 fullscreen_exits = ?,
                 violation_level = ?,
                 log_data = ?
             WHERE attempt_id = ?`,
            [
                attempt.quiz_id,
                attempt.user_id,
                counts.tab_switch_count,
                counts.copy_count,
                counts.right_click_count,
                counts.fullscreen_exits,
                violationLevel,
                JSON.stringify(logData.slice(-80)),
                attemptId,
            ]
        );

        res.json({
            success: true,
            message: 'Security event recorded',
            duplicateSkipped: !!duplicateTooSoon,
            violationLevel,
            counts: {
                tabSwitches: counts.tab_switch_count,
                copyCount: counts.copy_count,
                rightClicks: counts.right_click_count,
                fullscreenExits: counts.fullscreen_exits,
            },
            securitySummary,
        });
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
            return res.json({ success: true, skipped: true });
        }
        next(error);
    }
};

// ─── Review Attempt (respect feedback visibility) ─
exports.reviewAttempt = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const attemptId = req.params.attemptId;

        // Verify attempt belongs to student and is submitted
        const [attemptRows] = await db.query(
            `SELECT a.*, q.title AS quizTitle, q.passing_score
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             WHERE a.id = ? AND a.user_id = ? AND a.status = 'submitted'
             LIMIT 1`,
            [attemptId, studentId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Không tìm thấy kết quả bài thi.' });
        }

        const attempt = attemptRows[0];

        const [settingsRows] = await db.query(
            `SELECT show_result_after, show_explanation, close_at
             FROM quiz_settings
             WHERE quiz_id = ?
             LIMIT 1`,
            [attempt.quiz_id]
        );
        const feedbackGate = buildFeedbackGate(settingsRows[0] || {});

        if (!feedbackGate.canReviewAnswers) {
            return res.json({
                success: true,
                canReviewAnswers: false,
                feedbackStatus: feedbackGate.feedbackStatus,
                message: feedbackGate.feedbackMessage,
                attempt: buildStudentAttemptPayload(attempt, feedbackGate),
                questions: [],
                leaderboard: [],
            });
        }

        // Get questions with student answers and correct answers
        const [questions] = await db.query(
            `SELECT q.id, q.content, q.explanation, q.difficulty,
                    aa.selected_option_id, aa.is_correct AS studentIsCorrect
             FROM quiz_questions qq
             JOIN questions q ON q.id = qq.question_id
             LEFT JOIN attempt_answers aa ON aa.question_id = q.id AND aa.attempt_id = ?
             WHERE qq.quiz_id = ?
             ORDER BY qq.order_number ASC`,
            [attemptId, attempt.quiz_id]
        );

        // Get all options for each question (including is_correct)
        for (const question of questions) {
            const [options] = await db.query(
                `SELECT id, option_text, is_correct FROM question_options WHERE question_id = ? ORDER BY sort_order ASC`,
                [question.id]
            );
            question.options = options;
        }

        // Get leaderboard for this quiz (top 10)
        const [leaderboard] = await db.query(
            `SELECT a.id AS attemptId, u.name, a.score, a.correct_answers, a.total_questions,
                    a.time_taken_seconds, a.user_id
             FROM quiz_attempts a
             JOIN users u ON u.id = a.user_id
             WHERE a.quiz_id = ? AND a.status = 'submitted'
             ORDER BY a.score DESC, a.time_taken_seconds ASC
             LIMIT 10`,
            [attempt.quiz_id]
        );

        res.json({
            success: true,
            canReviewAnswers: true,
            feedbackStatus: feedbackGate.feedbackStatus,
            message: feedbackGate.feedbackMessage,
            attempt: buildStudentAttemptPayload(attempt, feedbackGate, true),
            questions,
            leaderboard: leaderboard.map(l => ({
                ...l,
                isMe: l.user_id === studentId,
                time: formatDuration(Number(l.time_taken_seconds || 0)),
            })),
        });
    } catch (error) {
        next(error);
    }
};
