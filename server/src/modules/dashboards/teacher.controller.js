const db = require('../../infrastructure/database/pool');

// getDashboardStats move nguyên văn từ controllers/teacherController.js (ARCH-019).

exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [[quizStats], [questionStats], [attemptStats], [recentQuizzes], [difficultyDistribution], [categoryDifficultyDistribution]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total, SUM(status='published') AS published, SUM(status='draft') AS draft FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total FROM questions WHERE created_by = ? AND status = 'active'`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(a.score),1),0) AS avgScore, COUNT(DISTINCT a.user_id) AS uniqueStudents FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.created_by = ? AND a.status = 'submitted'`, [teacherId]),
            db.query(`SELECT q.id, q.title, q.status, q.difficulty, q.question_count, q.created_at, c.name AS categoryName, (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts, (SELECT COALESCE(ROUND(AVG(qa.score),1),0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS avgScore FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.created_by = ? ORDER BY q.updated_at DESC LIMIT 5`, [teacherId]),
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
        ]);
        const qs = quizStats[0] || {};
        const qn = questionStats[0] || {};
        const at = attemptStats[0] || {};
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
