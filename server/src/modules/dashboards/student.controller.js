const db = require('../../infrastructure/database/pool');
const communityReviewService = require('../community/reviews.service');
const { getStudentProfile: getProfile } = require('../users/profile.service');
const {
    sortMap,
    formatDuration,
    formatStudyTime,
    calculateStudyStreak,
    buildFeedbackGate,
    mapQuiz,
    toSafeNumber,
    normalizeText,
    normalizePracticeSort,
    buildPracticePayload,
    getQuizStatusSelect,
    getQuizStatusParams,
    getCategoriesWithAll,
} = require('./studentDashboards.service');

// 6 read-model handler move nguyên văn từ studentDashboardController (ARCH-019).
// getStudentId là bản copy riêng của module (tiền lệ join.controller, ARCH-015).

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản học viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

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
                    q.exam_type AS examType, q.open_time AS openTime, q.close_time AS closeTime,
                    ac.name AS componentName,
                    cc.class_code AS classCode, cc.class_name AS className,
                    u.name AS teacherName,
                    qs.show_result_after, qs.show_explanation, qs.close_at,
                    qs.anti_cheat_enabled, qs.fullscreen_mode,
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
             LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
             LEFT JOIN course_classes cc ON cc.id = q.class_id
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
                examType: row.examType || 'quiz',
                openTime: row.openTime || null,
                closeTime: row.closeTime || row.close_at || null,
                componentName: row.componentName || null,
                classCode: row.classCode || null,
                className: row.className || null,
                antiCheatEnabled: !!row.anti_cheat_enabled,
                fullscreenMode: !!row.fullscreen_mode,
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
                        q.content_version AS quizVersion,
                        q.status AS quizStatus, q.access_type AS accessType, q.quiz_type AS quizType,
                        u.name AS teacherName,
                        ${getQuizStatusSelect()},
                         (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS participants,
                         (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS attemptCount,
                         (SELECT ROUND(AVG(qa.score), 0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS averageScore,
                         0 AS rating,
                         0 AS reviewCount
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
                    q.content_version AS quizVersion,
                    q.status AS quizStatus, q.access_type AS accessType, q.quiz_type AS quizType,
                    u.name AS teacherName,
                    ${getQuizStatusSelect()},
                     (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS participants,
                     (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS attemptCount,
                     (SELECT ROUND(AVG(qa.score), 0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS averageScore,
                     0 AS rating,
                     0 AS reviewCount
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

        const communityFeedback = await communityReviewService.getReviewOverview(
            Number(quizId),
            Number(studentId),
            { limit: 3 }
        );

        res.json({
            success: true,
            data: {
                ...buildPracticePayload(rows[0]),
                communityFeedback,
            },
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
                `SELECT CONCAT('T', MONTH(MIN(submitted_at))) AS month,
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

        const userEmail = (req.user?.email || '').trim().toLowerCase();
        // Strict Class Targeting: Students only see quizzes for classes they are enrolled in,
        // or general quizzes without a class target, or quizzes they previously attempted.
        conditions.push(`(
            q.class_id IS NULL
            OR EXISTS (
                SELECT 1 FROM class_enrollments ce
                WHERE ce.class_id = q.class_id
                  AND (ce.student_id = ? OR LOWER(ce.email) = LOWER(?))
                  AND ce.status = 'enrolled'
            )
            OR EXISTS (
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.quiz_id = q.id AND qa.user_id = ?
            )
        )`);
        values.push(studentId, userEmail, studentId);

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
                        q.class_id, q.semester_id, q.exam_type,
                        COALESCE(q.open_time, qs.open_at) AS open_time,
                        COALESCE(q.close_time, qs.close_at) AS close_time,
                        q.is_strict_roster,
                        cc.class_code AS classCode, cc.class_name AS className,
                        sem.code AS semesterCode, sem.name AS semesterName,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN course_classes cc ON cc.id = q.class_id
                 LEFT JOIN academic_semesters sem ON sem.id = q.semester_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE ${whereSql}
                 ORDER BY ${orderSql}
                 LIMIT ? OFFSET ?`,
                [...getQuizStatusParams(studentId), ...values, ...orderValues, limit, offset]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN course_classes cc ON cc.id = q.class_id
                 LEFT JOIN academic_semesters sem ON sem.id = q.semester_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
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
