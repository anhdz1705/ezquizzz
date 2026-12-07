const db = require('../../infrastructure/database/pool');
const { getStudentProfile: getProfile } = require('../users/profile.service');
const { isQuizResultReleased } = require('../outcomes/gradingPolicy');
const {
    sortMap,
    formatDuration,
    formatStudyTime,
    calculateStudyStreak,
    buildFeedbackGate,
    mapQuiz,
    getQuizStatusSelect,
    getQuizStatusParams,
    getCategoriesWithAll,
} = require('./studentDashboards.service');

// Read-model handlers cho Cổng Sinh viên (đồng bộ chuẩn Đại học: Lớp học phần + Mã ca thi + Lịch sử).

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản sinh viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

exports.getMyQuizzes = async (req, res, next) => {
    try {
        const studentId = getStudentId(req);
        const userEmail = (req.user?.email || '').trim().toLowerCase();

        const [rows] = await db.query(
            `SELECT q.id,
                    qp.status AS participantStatus,
                    qp.joined_by AS joinedBy,
                    qp.joined_at AS joinedAt,
                    qp.updated_at AS participantUpdatedAt,
                    q.title, q.description, q.category_id AS category,
                    c.name AS categoryName, c.slug AS categorySlug,
                    q.question_count AS questions, q.duration, q.difficulty,
                    q.passing_score AS passRate, q.accent, q.status AS quizStatus,
                    q.access_type AS accessType, q.quiz_type AS quizType,
                    q.exam_type AS examType, q.open_time AS openTime, q.close_time AS closeTime,
                    q.class_id AS classId,
                    ac.name AS componentName,
                    cc.class_code AS classCode, cc.class_name AS className,
                    co.code AS courseCode, co.name AS courseName,
                    COALESCE(
                        u_cls.name,
                        CASE WHEN u_creator.role = 'teacher' THEN u_creator.name ELSE NULL END
                    ) AS teacherName,
                    qs.show_result_after, qs.show_explanation, qs.open_at,
                    COALESCE(q.close_time, qs.close_at) AS close_at,
                    qs.max_attempts AS maxAttempts,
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
                     LIMIT 1) AS inProgressAttemptId,
                    (SELECT COUNT(*)
                     FROM quiz_attempts qa
                     WHERE qa.quiz_id = q.id
                       AND qa.user_id = ?
                       AND qa.status IN ('submitted', 'expired', 'invalidated')) AS completedAttemptCount,
                    ce_cur.status AS enrollmentStatus,
                    ce_cur.ban_reason AS banReason
             FROM quizzes q
             LEFT JOIN quiz_participants qp ON qp.quiz_id = q.id AND qp.student_id = ?
             LEFT JOIN LATERAL (
                 SELECT ce_in.status, ce_in.ban_reason
                 FROM class_enrollments ce_in
                 WHERE ce_in.class_id = q.class_id
                   AND (ce_in.student_id = ? OR LOWER(ce_in.email) = LOWER(?))
                 LIMIT 1
             ) ce_cur ON q.class_id IS NOT NULL
             LEFT JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
             LEFT JOIN course_classes cc ON cc.id = q.class_id
             LEFT JOIN users u_cls ON u_cls.id = cc.teacher_id
             LEFT JOIN users u_creator ON u_creator.id = q.created_by
             LEFT JOIN courses co ON co.id = COALESCE(q.course_id, cc.course_id)
             WHERE q.status != 'archived'
               AND (
                   (q.status = 'published' AND q.class_id IS NOT NULL AND ce_cur.status IN ('enrolled', 'banned'))
                   OR (qp.student_id IS NOT NULL AND (q.class_id IS NULL OR ce_cur.status IS NULL OR ce_cur.status != 'withdrawn'))
                   OR EXISTS (
                       SELECT 1 FROM quiz_attempts qa
                       WHERE qa.quiz_id = q.id AND qa.user_id = ?
                         AND (qa.status = 'submitted' OR q.class_id IS NULL OR ce_cur.status IS NULL OR ce_cur.status != 'withdrawn')
                   )
               )
             ORDER BY
               CASE
                   WHEN EXISTS (SELECT 1 FROM quiz_attempts qa2 WHERE qa2.quiz_id = q.id AND qa2.user_id = ? AND qa2.status = 'in_progress') THEN 0
                   WHEN NOT EXISTS (SELECT 1 FROM quiz_attempts qa3 WHERE qa3.quiz_id = q.id AND qa3.user_id = ? AND qa3.status = 'submitted') THEN 1
                   ELSE 2
               END,
               COALESCE(q.open_time, qp.updated_at, qp.joined_at, q.created_at) DESC`,
            [
                studentId,
                studentId,
                studentId,
                studentId,
                studentId,
                studentId,
                studentId,
                studentId,
                userEmail,
                studentId,
                studentId,
                studentId,
            ]
        );

        const statusLabel = {
            joined: 'Chưa làm',
            in_progress: 'Đang làm',
            submitted: 'Đã nộp',
        };

        const data = rows.map((row) => {
            const hasSubmittedAttempt = row.submittedAt !== null && row.submittedAt !== undefined;
            const resolvedStatus = row.inProgressAttemptId
                ? 'in_progress'
                : (hasSubmittedAttempt || row.latestAttemptStatus === 'submitted')
                    ? 'submitted'
                    : (row.participantStatus || 'joined');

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
                examType: row.examType || (row.quizType === 'practice' ? 'practice' : 'quiz'),
                openTime: row.openTime || row.open_at || null,
                closeTime: row.closeTime || row.close_at || null,
                componentName: row.componentName || null,
                classId: row.classId || null,
                classCode: row.classCode || null,
                enrollmentStatus: row.enrollmentStatus || 'enrolled',
                isBanned: row.enrollmentStatus === 'banned',
                banReason: row.banReason || null,
                className: row.className || null,
                courseCode: row.courseCode || null,
                courseName: row.courseName || null,
                maxAttempts: Number(row.maxAttempts || 0),
                completedAttemptCount: Number(row.completedAttemptCount || 0),
                antiCheatEnabled: !!row.anti_cheat_enabled,
                fullscreenMode: !!row.fullscreen_mode,
                participantStatus: resolvedStatus,
                participantStatusLabel: statusLabel[resolvedStatus] || 'Chưa làm',
                joinedBy: row.joinedBy || (row.classId ? 'class_roster' : 'attempt'),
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
                officialCount: data.filter((item) => item.examType !== 'practice').length,
                practiceCount: data.filter((item) => item.examType === 'practice').length,
                bestScore: reviewableScores.length ? Math.max(...reviewableScores) : null,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getSummary = async (req, res, next) => {
    try {
        const studentId = getStudentId(req);
        const userEmail = (req.user?.email || '').trim().toLowerCase();

        const nonBlockedClassSql = `(
            q.class_id IS NULL OR NOT EXISTS (
                SELECT 1 FROM class_enrollments ce_blk
                WHERE ce_blk.class_id = q.class_id
                  AND (ce_blk.student_id = ? OR LOWER(ce_blk.email) = LOWER(?))
                  AND ce_blk.status IN ('banned', 'withdrawn')
            )
        )`;
        const accessibleQuizSql = `q.status = 'published' AND (
            (q.class_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM class_enrollments ce
                WHERE ce.class_id = q.class_id
                  AND (ce.student_id = ? OR LOWER(ce.email) = LOWER(?))
                  AND ce.status = 'enrolled'
            ))
            OR (${nonBlockedClassSql} AND EXISTS (
                SELECT 1 FROM quiz_participants qp
                WHERE qp.quiz_id = q.id AND qp.student_id = ?
            ))
            OR EXISTS (
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.quiz_id = q.id AND qa.user_id = ?
                  AND (qa.status = 'submitted' OR ${nonBlockedClassSql})
            )
        )`;
        const accessibleQuizParams = [
            studentId, userEmail,
            studentId, userEmail, studentId,
            studentId, studentId, userEmail,
        ];

        const releasedQuizSql = `(
            COALESCE(qs.show_explanation, TRUE) = TRUE
            AND (
                COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
            )
        )`;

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
            [enrolledClassesRows],
        ] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS totalQuizzes,
                        COALESCE(SUM(q.duration), 0) AS totalDuration
                 FROM quizzes q
                 WHERE ${accessibleQuizSql}`,
                accessibleQuizParams
            ),
            db.query(
                `SELECT COUNT(*) AS totalAttempts,
                        SUM(CASE WHEN ${releasedQuizSql} THEN 1 ELSE 0 END) AS releasedAttempts,
                        COALESCE(ROUND(AVG(CASE WHEN ${releasedQuizSql} THEN qa.score END)), 0) AS averageScore,
                        SUM(CASE WHEN ${releasedQuizSql} AND qa.result = 'passed' THEN 1 ELSE 0 END) AS passedAttempts
                 FROM quiz_attempts qa
                 JOIN quizzes q ON q.id = qa.quiz_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE qa.user_id = ? AND qa.status = 'submitted'`,
                [studentId]
            ),
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category,
                        c.name AS categoryName, c.slug AS categorySlug,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.passing_score AS passRate, q.accent,
                        qs.show_result_after, qs.show_explanation, COALESCE(q.close_time, qs.close_at) AS close_at,
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 LEFT JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE ${accessibleQuizSql}
                 ORDER BY participants DESC, q.created_at DESC
                 LIMIT 1`,
                accessibleQuizParams
            ),
            db.query(
                `SELECT CONCAT('T', MONTH(MIN(qa.submitted_at))) AS month,
                        ROUND(AVG(qa.score)) AS score,
                        LEAST(85, 56 + COUNT(*) * 4) AS target,
                        MIN(qa.submitted_at) AS firstDate
                 FROM quiz_attempts qa
                 JOIN quizzes q ON q.id = qa.quiz_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE qa.user_id = ? AND qa.status = 'submitted'
                   AND ${releasedQuizSql}
                 GROUP BY YEAR(qa.submitted_at), MONTH(qa.submitted_at)
                 ORDER BY firstDate ASC`,
                [studentId]
            ),
            db.query(
                `SELECT a.quiz_id AS id, q.title,
                        DATE_FORMAT(a.submitted_at, '%d/%m/%Y') AS date,
                        a.score,
                        CASE WHEN a.result = 'passed' THEN 'Đạt' ELSE 'Chưa đạt' END AS status,
                        qs.show_result_after, qs.show_explanation, COALESCE(q.close_time, qs.close_at) AS close_at
                 FROM quiz_attempts a
                 JOIN quizzes q ON q.id = a.quiz_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE a.user_id = ? AND a.status = 'submitted'
                 ORDER BY a.submitted_at DESC
                 LIMIT 4`,
                [studentId]
            ),
            getProfile(studentId, req),
            db.query(
                `SELECT COUNT(DISTINCT CASE WHEN qa.status = 'submitted' THEN qa.quiz_id END) AS completedQuizzes,
                        COUNT(DISTINCT CASE WHEN qa.status = 'in_progress' AND ${nonBlockedClassSql} THEN qa.quiz_id END) AS inProgressQuizzes,
                        COALESCE(SUM(CASE WHEN qa.status = 'submitted' THEN qa.time_taken_seconds ELSE 0 END), 0) AS totalStudySeconds
                 FROM quiz_attempts qa
                 JOIN quizzes q ON q.id = qa.quiz_id
                 WHERE qa.user_id = ?`,
                [studentId, userEmail, studentId]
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
                        qs.show_result_after, qs.show_explanation, COALESCE(q.close_time, qs.close_at) AS close_at,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 LEFT JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 WHERE ${accessibleQuizSql}
                 ORDER BY
                    CASE
                        WHEN EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'in_progress') THEN 0
                        WHEN NOT EXISTS (SELECT 1 FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted') THEN 1
                        ELSE 2
                    END,
                    q.created_at DESC
                 LIMIT 18`,
                [...getQuizStatusParams(studentId), ...accessibleQuizParams, studentId, studentId]
            ),
            db.query(
                `SELECT COUNT(DISTINCT ce.class_id) AS enrolledClassesCount
                 FROM class_enrollments ce
                 JOIN course_classes cc ON cc.id = ce.class_id
                 WHERE (ce.student_id = ? OR LOWER(ce.email) = LOWER(?))
                   AND ce.status = 'enrolled'`,
                [studentId, userEmail]
            ),
        ]);

        const quizStats = quizStatsRows[0] || {};
        const attemptStats = attemptStatsRows[0] || {};
        const progressStats = progressStatsRows[0] || {};
        const enrolledClassesCount = Number(enrolledClassesRows[0]?.enrolledClassesCount || 0);
        const dueSmartReviewCount = 0;
        const releasedAttempts = Number(attemptStats.releasedAttempts || 0);
        const averageScore = releasedAttempts > 0 ? Number(attemptStats.averageScore || 0) : 0;
        const averageScore10 = Number((averageScore / 10).toFixed(1));
        const passedAttempts = Number(attemptStats.passedAttempts || 0);
        const sanitizedActivities = activityRows.map((row) => {
            const released = isQuizResultReleased(row);
            return {
                id: row.id,
                title: row.title,
                date: row.date,
                score: released ? Number(row.score) : null,
                status: released ? row.status : 'Chờ công bố',
                canReviewAnswers: released,
            };
        });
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
        const passRate = releasedAttempts > 0 ? Math.round((passedAttempts / releasedAttempts) * 100) : 0;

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
                value: releasedAttempts > 0 ? `${averageScore10}/10` : '-',
                detail: releasedAttempts > 0 ? `${releasedAttempts} lượt đã công bố điểm` : 'Chưa có lượt công bố',
                tone: 'green',
            },
            {
                icon: 'time',
                label: 'Thời gian làm bài',
                value: formatStudyTime(totalStudySeconds),
                detail: passedAttempts > 0 ? `${passedAttempts}/${releasedAttempts} bài đạt yêu cầu` : `${Number(quizStats.totalDuration || 0)} phút nội dung`,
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
            enrolledClassesCount,
            dueSmartReviewCount,
            studyStreak,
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
                    value: releasedAttempts > 0 ? `${averageScore10}/10` : '-',
                    detail: releasedAttempts > 0 ? `${releasedAttempts} lượt đã công bố điểm` : 'Chưa có lượt công bố',
                    tone: 'green',
                },
                {
                    icon: 'streak',
                    label: 'Bài đã đạt',
                    value: passedAttempts,
                    detail: releasedAttempts > 0 ? `${passedAttempts}/${releasedAttempts} bài đạt yêu cầu` : 'Chưa có bài đạt',
                    tone: 'orange',
                },
                {
                    icon: 'rank',
                    label: 'Mức sẵn sàng',
                    value: `${passRate}%`,
                    detail: 'Tỷ lệ đạt trên tổng bài đã công bố',
                    tone: 'violet',
                },
            ],
            recommendedQuiz: recommendedRows[0] ? mapQuiz(recommendedRows[0]) : null,
            learningTrend: trendRows.map((row) => ({
                month: row.month,
                score: Number(row.score),
                target: Number(row.target),
            })),
            recentActivities: sanitizedActivities,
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
        const studentId = getStudentId(req);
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
        // quizzes they explicitly joined via code, or quizzes they previously attempted.
        const nonBlockedClassSql = `(
            q.class_id IS NULL OR NOT EXISTS (
                SELECT 1 FROM class_enrollments ce_blk
                WHERE ce_blk.class_id = q.class_id
                  AND (ce_blk.student_id = ? OR LOWER(ce_blk.email) = LOWER(?))
                  AND ce_blk.status IN ('banned', 'withdrawn')
            )
        )`;
        conditions.push(`(
            (q.class_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM class_enrollments ce
                WHERE ce.class_id = q.class_id
                  AND (ce.student_id = ? OR LOWER(ce.email) = LOWER(?))
                  AND ce.status = 'enrolled'
            ))
            OR (${nonBlockedClassSql} AND EXISTS (
                SELECT 1 FROM quiz_participants qp
                WHERE qp.quiz_id = q.id AND qp.student_id = ?
            ))
            OR EXISTS (
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.quiz_id = q.id AND qa.user_id = ?
                  AND (qa.status = 'submitted' OR ${nonBlockedClassSql})
            )
        )`);
        values.push(
            studentId, userEmail,
            studentId, userEmail, studentId,
            studentId, studentId, userEmail
        );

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
                        qs.show_result_after, qs.show_explanation, COALESCE(q.close_time, qs.close_at) AS close_at,
                        q.is_strict_roster,
                        cc.class_code AS classCode, cc.class_name AS className,
                        sem.code AS semesterCode, sem.name AS semesterName,
                        ${getQuizStatusSelect()},
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                        COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
                 FROM quizzes q
                 LEFT JOIN quiz_categories c ON c.id = q.category_id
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
                 LEFT JOIN quiz_categories c ON c.id = q.category_id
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
        const studentId = getStudentId(req);

        const [historyRows] = await db.query(
            `SELECT a.id AS attemptId, a.quiz_id AS id, q.title,
                    q.exam_type AS examType,
                    co.code AS courseCode, co.name AS courseName,
                    cc.class_code AS classCode, cc.class_name AS className,
                    ac.name AS componentName,
                    DATE_FORMAT(a.submitted_at, '%d/%m/%Y') AS date,
                    a.score,
                    a.correct_answers AS correct,
                    a.total_questions AS total,
                    a.time_taken_seconds AS durationSeconds,
                    CASE WHEN a.result = 'passed' THEN 'Đạt' ELSE 'Chưa đạt' END AS status,
                    qs.show_result_after, qs.show_explanation,
                    COALESCE(q.close_time, qs.close_at) AS close_at,
                    acs.exam_set_code AS examSetCode
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             LEFT JOIN course_classes cc ON cc.id = q.class_id
             LEFT JOIN courses co ON co.id = COALESCE(q.course_id, cc.course_id)
             LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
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
                examType: row.examType || 'quiz',
                courseCode: row.courseCode || null,
                courseName: row.courseName || null,
                classCode: row.classCode || null,
                className: row.className || null,
                componentName: row.componentName || null,
                examSetCode: row.examSetCode || null,
                date: row.date,
                score: canReviewAnswers ? Number(row.score) : null,
                correct: canReviewAnswers ? Number(row.correct) : null,
                total: Number(row.total || 0),
                durationSeconds: Number(row.durationSeconds || 0),
                duration: formatDuration(Number(row.durationSeconds)),
                status: canReviewAnswers ? row.status : 'Chờ công bố',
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
