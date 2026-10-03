const db = require('../../infrastructure/database/pool');

// getDashboard move nguyên văn từ controllers/adminController.js (ARCH-019 —
// file cũ đã xóa sau khi users tách ở ARCH-018).

function toNumber(value) {
    return Number(value || 0);
}

exports.getDashboard = async (req, res, next) => {
    try {
        const [
            [userRows],
            [contentRows],
            [roleRows],
            [statusRows],
            [categoryRows],
            [trendRows],
            [activityRows],
            [revenueTrendRows],
        ] = await Promise.all([
            db.query(`
                SELECT
                    COUNT(*) AS totalUsers,
                    SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS totalStudents,
                    SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) AS totalTeachers,
                    SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS totalAdmins,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeUsers,
                    SUM(CASE WHEN status = 'locked' THEN 1 ELSE 0 END) AS lockedUsers,
                    SUM(CASE WHEN created_at >= CURDATE() THEN 1 ELSE 0 END) AS newUsersToday
                FROM users
            `),
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM quizzes) AS totalQuizzes,
                    (SELECT COUNT(*) FROM quizzes WHERE status = 'published') AS publishedQuizzes,
                    (SELECT COUNT(*) FROM questions WHERE status = 'active') AS activeQuestions,
                    (SELECT COUNT(*) FROM quiz_categories WHERE is_active = TRUE) AS activeCategories,
                    (SELECT COUNT(*) FROM quizzes WHERE community_status = 'pending') AS pendingCommunityContributions,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted') AS submittedAttempts,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = CURDATE()) AS attemptsToday,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)) AS attemptsYesterday,
                    (SELECT COALESCE(ROUND(AVG(score), 1), 0) FROM quiz_attempts WHERE status = 'submitted') AS avgScore
            `),
            db.query(`
                SELECT role, COUNT(*) AS total,
                       SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
                       SUM(CASE WHEN status = 'locked' THEN 1 ELSE 0 END) AS locked
                FROM users
                GROUP BY role
                ORDER BY FIELD(role, 'admin', 'teacher', 'student')
            `),
            db.query(`
                SELECT status, COUNT(*) AS total
                FROM users
                GROUP BY status
            `),
            db.query(`
                SELECT c.id, c.slug, c.name, c.color, c.icon, c.scope, c.is_active,
                       COUNT(DISTINCT q.id) AS quizCount,
                       COUNT(DISTINCT ques.id) AS questionCount,
                       COUNT(DISTINCT qa.id) AS attemptCount
                FROM quiz_categories c
                LEFT JOIN quizzes q ON q.category_id = c.id
                LEFT JOIN questions ques ON ques.category_id = c.id
                LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
                GROUP BY c.id
                ORDER BY c.sort_order ASC, c.name ASC
                LIMIT 8
            `),
            db.query(`
                SELECT DATE_FORMAT(started_at, '%Y-%m-%d') AS date, COUNT(*) AS total
                FROM quiz_attempts
                WHERE started_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                GROUP BY DATE_FORMAT(started_at, '%Y-%m-%d')
                ORDER BY DATE_FORMAT(started_at, '%Y-%m-%d') ASC
            `),
            db.query(`
                SELECT action, targetType, targetId, title, subtitle, createdAt
                FROM (
                    SELECT al.action AS action,
                           al.target_type AS targetType,
                           al.target_id AS targetId,
                           COALESCE(actor.name, 'Hệ thống') AS title,
                           al.action AS subtitle,
                           al.created_at AS createdAt
                    FROM activity_logs al
                    LEFT JOIN users actor ON actor.id = al.user_id

                    UNION ALL

                    SELECT 'user_created' AS action,
                           'user' AS targetType,
                           u.id AS targetId,
                           u.name AS title,
                           u.email AS subtitle,
                           u.created_at AS createdAt
                    FROM users u

                    UNION ALL

                    SELECT 'quiz_created' AS action,
                           'quiz' AS targetType,
                           q.id AS targetId,
                           q.title AS title,
                           COALESCE(c.name, 'Chưa phân loại') AS subtitle,
                           q.created_at AS createdAt
                    FROM quizzes q
                    LEFT JOIN quiz_categories c ON c.id = q.category_id

                    UNION ALL

                    SELECT 'attempt_submitted' AS action,
                           'attempt' AS targetType,
                           qa.id AS targetId,
                           q.title AS title,
                           CONCAT(u.name, ' - ', COALESCE(qa.score, 0), '%') AS subtitle,
                           COALESCE(qa.submitted_at, qa.started_at) AS createdAt
                    FROM quiz_attempts qa
                    JOIN quizzes q ON q.id = qa.quiz_id
                    JOIN users u ON u.id = qa.user_id
                    WHERE qa.status = 'submitted'
                ) recent
                ORDER BY createdAt DESC
                LIMIT 10
            `),
            db.query(`
                WITH RECURSIVE dates AS (
                    SELECT (CURRENT_DATE - INTERVAL '29 day')::date AS date
                    UNION ALL
                    SELECT (date + INTERVAL '1 day')::date
                    FROM dates
                    WHERE date < CURRENT_DATE
                )
                SELECT DATE_FORMAT(d.date, '%Y-%m-%d') AS date,
                       COALESCE(SUM(pt.amount), 0) AS totalRevenue
                FROM dates d
                LEFT JOIN payment_transactions pt
                    ON DATE(COALESCE(pt.paid_at, pt.created_at)) = d.date
                    AND pt.status = 'success'
                GROUP BY d.date
                ORDER BY d.date ASC
            `),
        ]);

        const userStats = userRows[0] || {};
        const contentStats = contentRows[0] || {};
        const attemptsToday = toNumber(contentStats.attemptsToday);
        const attemptsYesterday = toNumber(contentStats.attemptsYesterday);

        res.json({
            success: true,
            generatedAt: new Date().toISOString(),
            stats: {
                totalUsers: toNumber(userStats.totalUsers),
                totalStudents: toNumber(userStats.totalStudents),
                totalTeachers: toNumber(userStats.totalTeachers),
                totalAdmins: toNumber(userStats.totalAdmins),
                activeUsers: toNumber(userStats.activeUsers),
                lockedUsers: toNumber(userStats.lockedUsers),
                newUsersToday: toNumber(userStats.newUsersToday),
                totalQuizzes: toNumber(contentStats.totalQuizzes),
                publishedQuizzes: toNumber(contentStats.publishedQuizzes),
                activeQuestions: toNumber(contentStats.activeQuestions),
                activeCategories: toNumber(contentStats.activeCategories),
                pendingCommunityContributions: toNumber(contentStats.pendingCommunityContributions),
                submittedAttempts: toNumber(contentStats.submittedAttempts),
                attemptsToday,
                attemptsYesterday,
                attemptsTodayDelta: attemptsToday - attemptsYesterday,
                avgScore: toNumber(contentStats.avgScore),
            },
            roleDistribution: roleRows.map((row) => ({
                role: row.role,
                total: toNumber(row.total),
                active: toNumber(row.active),
                locked: toNumber(row.locked),
            })),
            statusDistribution: statusRows.map((row) => ({
                status: row.status,
                total: toNumber(row.total),
            })),
            categoryStats: categoryRows.map((row) => ({
                ...row,
                is_active: !!row.is_active,
                quizCount: toNumber(row.quizCount),
                questionCount: toNumber(row.questionCount),
                attemptCount: toNumber(row.attemptCount),
            })),
            attemptTrend: trendRows.map((row) => ({
                date: row.date,
                total: toNumber(row.total),
            })),
            revenueTrend: revenueTrendRows.map((row) => ({
                date: row.date,
                total: toNumber(row.totalRevenue),
            })),
            recentActivities: activityRows,
        });
    } catch (error) {
        next(error);
    }
};
