const db = require('../../infrastructure/database/pool');

// getDashboardStats move nguyên văn từ controllers/teacherController.js (ARCH-019).

exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [
            [quizStats],
            [questionStats],
            [attemptStats],
            [recentQuizzes],
            [difficultyDistribution],
            [categoryDifficultyDistribution],
            [quizWeeklyRows],
            [questionWeeklyRows],
            [attemptWeeklyRows],
        ] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN status='published' THEN 1 ELSE 0 END) AS published, SUM(CASE WHEN status='draft' THEN 1 ELSE 0 END) AS draft FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total FROM questions WHERE created_by = ? AND status = 'active'`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(a.score),1),0) AS avgScore, COUNT(DISTINCT a.user_id) AS uniqueStudents FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.created_by = ? AND a.status = 'submitted'`, [teacherId]),
            db.query(`SELECT q.id, q.title, q.status, q.difficulty, q.question_count,
                             q.quiz_type, q.access_type, q.join_code, q.join_enabled,
                             q.created_at, c.name AS categoryName,
                             (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts,
                             (SELECT COALESCE(ROUND(AVG(qa.score),1),0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS avgScore
                      FROM quizzes q
                      JOIN quiz_categories c ON c.id = q.category_id
                      WHERE q.created_by = ?
                      ORDER BY q.updated_at DESC
                      LIMIT 5`, [teacherId]),
            db.query(
                `SELECT COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS questionCount
                 FROM questions q
                 WHERE q.created_by = ?
                   AND q.status = 'active'
                 GROUP BY COALESCE(q.difficulty, 'medium')`,
                [teacherId]
            ),
            db.query(
                `SELECT c.id AS categoryId,
                        c.name AS categoryName,
                        COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS questionCount
                 FROM questions q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE q.created_by = ?
                   AND q.status = 'active'
                 GROUP BY c.id, c.name, COALESCE(q.difficulty, 'medium')
                 ORDER BY c.name ASC`,
                [teacherId]
            ),
            db.query(
                `SELECT
                    SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS currentValue,
                    SUM(CASE
                        WHEN created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN 1 ELSE 0 END) AS previousValue
                 FROM quizzes
                 WHERE created_by = ?`,
                [teacherId]
            ),
            db.query(
                `SELECT
                    SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS currentValue,
                    SUM(CASE
                        WHEN created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN 1 ELSE 0 END) AS previousValue
                 FROM questions
                 WHERE created_by = ?
                   AND status = 'active'`,
                [teacherId]
            ),
            db.query(
                `SELECT
                    COUNT(CASE WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN a.id END) AS currentAttempts,
                    COUNT(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.id END) AS previousAttempts,
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.user_id END) AS currentStudents,
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.user_id END) AS previousStudents,
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.score END), 1), 0) AS currentAverageScore,
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.score END), 1), 0) AS previousAverageScore
                 FROM quizzes q
                 LEFT JOIN quiz_attempts a
                   ON a.quiz_id = q.id
                  AND a.status = 'submitted'
                 WHERE q.created_by = ?`,
                [teacherId]
            ),
        ]);
        const qs = quizStats[0] || {};
        const qn = questionStats[0] || {};
        const at = attemptStats[0] || {};
        const quizWeekly = quizWeeklyRows[0] || {};
        const questionWeekly = questionWeeklyRows[0] || {};
        const attemptWeekly = attemptWeeklyRows[0] || {};
        const totalQuestions = Number(qn.total || 0);
        const difficultyBreakdown = (difficultyDistribution || []).map((row) => {
            const count = Number(row.questionCount || 0);
            return {
                difficulty: row.difficulty || 'medium',
                count,
                percentage: totalQuestions ? Math.round((count / totalQuestions) * 1000) / 10 : 0,
            };
        });
        const categoryMap = new Map();
        (categoryDifficultyDistribution || []).forEach((row) => {
            const categoryId = String(row.categoryId);
            const count = Number(row.questionCount || 0);
            if (!categoryMap.has(categoryId)) {
                categoryMap.set(categoryId, {
                    categoryId: row.categoryId,
                    label: row.categoryName || 'Không phân loại',
                    totalQuestions: 0,
                    difficultyDistribution: [],
                });
            }

            const category = categoryMap.get(categoryId);
            category.totalQuestions += count;
            category.difficultyDistribution.push({
                difficulty: row.difficulty || 'medium',
                count,
            });
        });
        const categoryBreakdown = Array.from(categoryMap.values()).map((category) => ({
            ...category,
            difficultyDistribution: category.difficultyDistribution.map((item) => ({
                ...item,
                percentage: category.totalQuestions ? Math.round((item.count / category.totalQuestions) * 1000) / 10 : 0,
            })),
        }));
        res.json({
            success: true,
            stats: {
                quizzes: Number(qs.total||0),
                published: Number(qs.published||0),
                drafts: Number(qs.draft||0),
                questions: totalQuestions,
                attempts: Number(at.total||0),
                avgScore: Number(at.avgScore||0),
                students: Number(at.uniqueStudents||0),
                weeklyComparison: {
                    quizzes: {
                        current: Number(quizWeekly.currentValue || 0),
                        previous: Number(quizWeekly.previousValue || 0),
                    },
                    questions: {
                        current: Number(questionWeekly.currentValue || 0),
                        previous: Number(questionWeekly.previousValue || 0),
                    },
                    students: {
                        current: Number(attemptWeekly.currentStudents || 0),
                        previous: Number(attemptWeekly.previousStudents || 0),
                    },
                    attempts: {
                        current: Number(attemptWeekly.currentAttempts || 0),
                        previous: Number(attemptWeekly.previousAttempts || 0),
                    },
                    avgScore: {
                        current: Number(attemptWeekly.currentAverageScore || 0),
                        previous: Number(attemptWeekly.previousAverageScore || 0),
                    },
                },
                questionAnalysis: {
                    totalQuestions,
                    difficultyDistribution: difficultyBreakdown,
                    categories: categoryBreakdown,
                },
            },
            recentQuizzes: recentQuizzes,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
