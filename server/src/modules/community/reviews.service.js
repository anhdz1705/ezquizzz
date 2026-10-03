const db = require('../../infrastructure/database/pool');

const configuredThreshold = Number(process.env.COMMUNITY_VERSION_REVIEW_THRESHOLD);
const VERSION_SNAPSHOT_THRESHOLD = Number.isInteger(configuredThreshold) && configuredThreshold > 0
    ? configuredThreshold
    : 10;

function cleanComment(value) {
    return String(value || '').trim().slice(0, 1000) || null;
}

function createError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function getQuizContext(connection, quizId, { requirePublic = true, lock = false } = {}) {
    const publicFilter = requirePublic
        ? "AND q.community_status = 'approved' AND q.quiz_type = 'practice' AND q.access_type = 'public' AND q.status = 'published'"
        : "AND q.community_status <> 'none'";
    const [rows] = await connection.query(
        `SELECT q.id, q.title, q.created_by, q.community_status,
                q.community_version, q.quiz_type, q.access_type, q.status
         FROM quizzes q
         WHERE q.id = ? ${publicFilter}
         LIMIT 1${lock ? ' FOR UPDATE' : ''}`,
        [quizId]
    );
    return rows[0] || null;
}

async function captureVersionSnapshot(connection, quiz, reviewCount, options = {}) {
    const versionNumber = Number(
        options.versionNumber
        || quiz.content_version
        || quiz.community_version
        || 1
    );
    const [existingRows] = await connection.query(
        `SELECT id FROM quiz_versions
         WHERE quiz_id = ? AND version_number = ?
         LIMIT 1`,
        [quiz.id, versionNumber]
    );
    if (existingRows.length) return false;

    const [[quizRows], [questionRows], [optionRows]] = await Promise.all([
        connection.query(
            `SELECT q.id, q.title, q.description, q.difficulty, q.question_count,
                    q.duration, q.passing_score, q.accent, q.community_version,
                    q.content_version,
                    q.created_by, c.id AS categoryId, c.name AS categoryName,
                    qs.shuffle_questions, qs.shuffle_options, qs.max_attempts,
                    qs.show_result_after, qs.show_explanation
             FROM quizzes q
             JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE q.id = ?
             LIMIT 1`,
            [quiz.id]
        ),
        connection.query(
            `SELECT q.id, q.content, q.topic, q.difficulty, q.question_type AS questionType, q.question_type, q.explanation,
                    qq.order_number AS orderNumber, qq.score
             FROM quiz_questions qq
             JOIN questions q ON q.id = qq.question_id
             WHERE qq.quiz_id = ?
               AND q.status = 'active'
             ORDER BY qq.order_number, qq.id`,
            [quiz.id]
        ),
        connection.query(
            `SELECT qo.question_id AS questionId, qo.id, qo.option_text AS optionText,
                    qo.is_correct AS isCorrect, qo.sort_order AS sortOrder
             FROM question_options qo
             JOIN quiz_questions qq ON qq.question_id = qo.question_id
             WHERE qq.quiz_id = ?
             ORDER BY qq.order_number, qo.sort_order, qo.id`,
            [quiz.id]
        ),
    ]);

    const optionsByQuestion = optionRows.reduce((result, option) => {
        if (!result[option.questionId]) result[option.questionId] = [];
        result[option.questionId].push({
            id: option.id,
            optionText: option.optionText,
            isCorrect: !!option.isCorrect,
            sortOrder: Number(option.sortOrder || 0),
        });
        return result;
    }, {});
    const snapshot = {
        capturedAt: new Date().toISOString(),
        quiz: quizRows[0] || {},
        questions: questionRows.map((question) => ({
            ...question,
            options: optionsByQuestion[question.id] || [],
        })),
    };

    const [result] = await connection.query(
        `INSERT INTO quiz_versions
            (quiz_id, version_number, snapshot, review_count_at_snapshot, created_by)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (quiz_id, version_number) DO NOTHING`,
        [
            quiz.id,
            versionNumber,
            JSON.stringify(snapshot),
            reviewCount,
            quiz.created_by || null,
        ]
    );
    return result.affectedRows > 0;
}

async function getReviewOverview(quizId, studentId, options = {}) {
    const connection = options.connection || db;
    const page = Math.max(Number(options.page) || 1, 1);
    const limit = Math.min(Math.max(Number(options.limit) || 5, 1), 20);
    const offset = (page - 1) * limit;
    const quiz = await getQuizContext(connection, quizId, {
        requirePublic: options.requirePublic !== false,
    });
    if (!quiz) throw createError(404, 'Không tìm thấy quiz cộng đồng đang công khai.');

    const version = Number(quiz.community_version || 1);
    const [[summaryRows], [reviewRows], [myReviewRows], [attemptRows], [snapshotRows]] = await Promise.all([
        connection.query(
            `SELECT COUNT(*) AS reviewCount,
                    ROUND(AVG(rating), 1) AS averageRating,
                    SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS fiveStarCount,
                    SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS fourStarCount,
                    SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS threeStarCount,
                    SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS twoStarCount,
                    SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS oneStarCount
             FROM community_quiz_reviews
             WHERE quiz_id = ? AND quiz_version = ? AND status = 'visible'`,
            [quiz.id, version]
        ),
        connection.query(
            `SELECT r.id, r.rating, r.comment, r.quiz_version AS quizVersion,
                    r.created_at AS createdAt, r.updated_at AS updatedAt,
                    u.id AS studentId, u.name AS studentName, u.avatar
             FROM community_quiz_reviews r
             JOIN users u ON u.id = r.student_id
             WHERE r.quiz_id = ? AND r.quiz_version = ? AND r.status = 'visible'
             ORDER BY r.updated_at DESC, r.id DESC
             LIMIT ? OFFSET ?`,
            [quiz.id, version, limit, offset]
        ),
        connection.query(
            `SELECT id, rating, comment, quiz_version AS quizVersion,
                    verified_attempt_id AS verifiedAttemptId,
                    created_at AS createdAt, updated_at AS updatedAt
             FROM community_quiz_reviews
             WHERE quiz_id = ? AND student_id = ? AND quiz_version = ?
             LIMIT 1`,
            [quiz.id, studentId, version]
        ),
        connection.query(
            `SELECT id
             FROM quiz_attempts
             WHERE quiz_id = ? AND user_id = ? AND quiz_version = ? AND status = 'submitted'
             ORDER BY submitted_at DESC, id DESC
             LIMIT 1`,
            [quiz.id, studentId, version]
        ),
        connection.query(
            `SELECT id FROM quiz_versions
             WHERE quiz_id = ? AND version_number = ?
             LIMIT 1`,
            [quiz.id, version]
        ),
    ]);

    const summary = summaryRows[0] || {};
    const reviewCount = Number(summary.reviewCount || 0);
    return {
        available: true,
        quizId: quiz.id,
        quizVersion: version,
        versionLabel: `v${version}`,
        canReview: attemptRows.length > 0,
        verification: {
            required: true,
            verifiedAttemptId: attemptRows[0]?.id || null,
        },
        summary: {
            averageRating: Number(summary.averageRating || 0),
            reviewCount,
            distribution: {
                5: Number(summary.fiveStarCount || 0),
                4: Number(summary.fourStarCount || 0),
                3: Number(summary.threeStarCount || 0),
                2: Number(summary.twoStarCount || 0),
                1: Number(summary.oneStarCount || 0),
            },
        },
        reviews: reviewRows,
        myReview: myReviewRows[0] || null,
        versioning: {
            snapshotActive: snapshotRows.length > 0,
            reviewThreshold: VERSION_SNAPSHOT_THRESHOLD,
        },
        pagination: {
            page,
            limit,
            total: reviewCount,
            totalPages: Math.max(Math.ceil(reviewCount / limit), 1),
        },
    };
}

async function saveReview(quizId, studentId, payload = {}) {
    const rating = Number(payload.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw createError(400, 'Đánh giá phải từ 1 đến 5 sao.');
    }
    const comment = cleanComment(payload.comment);
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();
        const quiz = await getQuizContext(connection, quizId, { lock: true });
        if (!quiz) throw createError(404, 'Không tìm thấy quiz cộng đồng đang công khai.');
        const version = Number(quiz.community_version || 1);
        const [attemptRows] = await connection.query(
            `SELECT id
             FROM quiz_attempts
             WHERE quiz_id = ? AND user_id = ? AND quiz_version = ? AND status = 'submitted'
             ORDER BY submitted_at DESC, id DESC
             LIMIT 1`,
            [quiz.id, studentId, version]
        );
        if (!attemptRows.length) {
            throw createError(403, 'Bạn cần hoàn thành phiên bản hiện tại của quiz trước khi đánh giá.');
        }

        const [saveResult] = await connection.query(
            `INSERT INTO community_quiz_reviews
                (quiz_id, student_id, quiz_version, verified_attempt_id, rating, comment, status)
             VALUES (?, ?, ?, ?, ?, ?, 'visible')
             ON CONFLICT (quiz_id, student_id, quiz_version) DO UPDATE SET
                verified_attempt_id = EXCLUDED.verified_attempt_id,
                rating = EXCLUDED.rating,
                comment = EXCLUDED.comment,
                status = 'visible',
                updated_at = CURRENT_TIMESTAMP`,
            [quiz.id, studentId, version, attemptRows[0].id, rating, comment]
        );

        const [countRows] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM community_quiz_reviews
             WHERE quiz_id = ? AND quiz_version = ? AND status = 'visible'`,
            [quiz.id, version]
        );
        const reviewCount = Number(countRows[0]?.total || 0);
        let snapshotCreated = false;
        if (reviewCount >= VERSION_SNAPSHOT_THRESHOLD) {
            snapshotCreated = await captureVersionSnapshot(connection, quiz, reviewCount);
        }

        await connection.commit();
        const overview = await getReviewOverview(quiz.id, studentId);
        return {
            overview,
            snapshotCreated,
            created: saveResult.affectedRows === 1,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function deleteReview(quizId, studentId) {
    const [quizRows] = await db.query(
        `SELECT id, community_version
         FROM quizzes
         WHERE id = ? AND community_status <> 'none'
         LIMIT 1`,
        [quizId]
    );
    if (!quizRows.length) throw createError(404, 'Không tìm thấy quiz cộng đồng.');

    const [result] = await db.query(
        `DELETE FROM community_quiz_reviews
         WHERE quiz_id = ? AND student_id = ? AND quiz_version = ?`,
        [quizId, studentId, Number(quizRows[0].community_version || 1)]
    );
    if (!result.affectedRows) throw createError(404, 'Bạn chưa có đánh giá cho phiên bản quiz này.');
    return true;
}

module.exports = {
    captureVersionSnapshot,
    VERSION_SNAPSHOT_THRESHOLD,
    getReviewOverview,
    saveReview,
    deleteReview,
};
