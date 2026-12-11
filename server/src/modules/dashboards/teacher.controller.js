const db = require('../../infrastructure/database/pool');

exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizScopeWhere = `(
            q.created_by = ?
            OR q.class_id IN (SELECT cc_own.id FROM course_classes cc_own WHERE cc_own.teacher_id = ?)
        )`;
        const quizScopeParams = [teacherId, teacherId];

        const questionScopeWhere = `(
            q.created_by = ?
            OR q.course_id IN (SELECT cta.course_id FROM course_teacher_assignments cta WHERE cta.teacher_id = ?)
            OR q.course_id IN (SELECT c_own.id FROM courses c_own WHERE c_own.created_by = ?)
        )`;
        const questionScopeParams = [teacherId, teacherId, teacherId];

        const [
            [quizStats],
            [questionStats],
            [attemptStats],
            [recentQuizzes],
            [difficultyDistribution],
            [categoryDifficultyDistribution],
            [courseDifficultyDistribution],
            [bloomDistributionRows],
            [coursesCountRows],
            [classesCountRows],
            [quizWeeklyRows],
            [questionWeeklyRows],
            [attemptWeeklyRows],
            [assignedCoursesRows],
            [workQueueRows],
        ] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS total,
                        SUM(CASE WHEN q.status = 'published' THEN 1 ELSE 0 END) AS published,
                        SUM(CASE WHEN q.status = 'draft' THEN 1 ELSE 0 END) AS draft
                 FROM quizzes q
                 WHERE ${quizScopeWhere}`,
                quizScopeParams
            ),
            db.query(
                `SELECT COUNT(*) AS total,
                        SUM(CASE WHEN COALESCE(q.review_status, 'approved') = 'approved' THEN 1 ELSE 0 END) AS approved,
                        SUM(CASE WHEN q.review_status = 'pending_review' THEN 1 ELSE 0 END) AS pending,
                        SUM(CASE WHEN q.review_status = 'needs_revision' THEN 1 ELSE 0 END) AS needs_revision,
                        SUM(CASE WHEN q.review_status = 'rejected' THEN 1 ELSE 0 END) AS rejected
                 FROM questions q
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'`,
                questionScopeParams
            ),
            db.query(
                `SELECT COUNT(*) AS total,
                        COALESCE(ROUND(AVG(a.score), 1), 0) AS "avgScore",
                        COUNT(DISTINCT a.user_id) AS "uniqueStudents"
                 FROM quiz_attempts a
                 JOIN quizzes q ON q.id = a.quiz_id
                 WHERE ${quizScopeWhere}
                   AND a.status = 'submitted'`,
                quizScopeParams
            ),
            db.query(
                `SELECT q.id, q.title, q.status, q.difficulty, q.question_count, q.duration,
                        q.access_type, q.join_code, q.join_enabled,
                        q.scope, q.course_id, q.class_id,
                        co.code AS "courseCode", co.name AS "courseName",
                        cc.class_code AS "classCode", cc.class_name AS "className",
                        q.created_at,
                        CASE
                            WHEN COALESCE(qs.show_explanation, TRUE) = TRUE
                             AND (
                                 COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                                 OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
                             )
                            THEN TRUE ELSE FALSE
                        END AS "resultsReleased",
                        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS attempts,
                        (SELECT COALESCE(ROUND(AVG(qa.score), 1), 0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS "avgScore",
                        (SELECT COUNT(*)
                         FROM exam_sessions es
                         JOIN quiz_attempts qa2 ON qa2.id = es.attempt_id
                         WHERE qa2.quiz_id = q.id AND qa2.status = 'submitted' AND es.violation_level = 'high') AS "highViolationCount"
                 FROM quizzes q
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 LEFT JOIN courses co ON co.id = q.course_id
                 LEFT JOIN course_classes cc ON cc.id = q.class_id
                 WHERE ${quizScopeWhere}
                 ORDER BY q.updated_at DESC
                 LIMIT 5`,
                quizScopeParams
            ),
            db.query(
                `SELECT COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS "questionCount"
                 FROM questions q
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'
                 GROUP BY COALESCE(q.difficulty, 'medium')`,
                questionScopeParams
            ),
            db.query(
                `SELECT c.id AS "categoryId",
                        c.name AS "categoryName",
                        COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS "questionCount"
                 FROM questions q
                 LEFT JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'
                 GROUP BY c.id, c.name, COALESCE(q.difficulty, 'medium')
                 ORDER BY c.name ASC`,
                questionScopeParams
            ),
            db.query(
                `SELECT cr.id AS "courseId",
                        cr.code AS "courseCode",
                        cr.name AS "courseName",
                        COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS "questionCount"
                 FROM questions q
                 LEFT JOIN courses cr ON cr.id = q.course_id
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'
                 GROUP BY cr.id, cr.code, cr.name, COALESCE(q.difficulty, 'medium')
                 ORDER BY cr.code ASC`,
                questionScopeParams
            ),
            db.query(
                `SELECT COALESCE(q.bloom_level, 'unassigned') AS "bloomLevel",
                        COUNT(q.id) AS "questionCount"
                 FROM questions q
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'
                 GROUP BY COALESCE(q.bloom_level, 'unassigned')`,
                questionScopeParams
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM courses c
                 WHERE c.status = 'active'
                   AND (
                       c.created_by = ?
                       OR EXISTS (
                           SELECT 1 FROM course_teacher_assignments cta
                           WHERE cta.course_id = c.id AND cta.teacher_id = ? AND cta.role IN ('author', 'reviewer')
                       )
                       OR EXISTS (
                           SELECT 1 FROM course_classes cc
                           WHERE cc.course_id = c.id AND cc.teacher_id = ? AND cc.status = 'active'
                       )
                   )`,
                [teacherId, teacherId, teacherId]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM course_classes cc
                 WHERE cc.teacher_id = ? AND cc.status = 'active'`,
                [teacherId]
            ),
            db.query(
                `SELECT
                    SUM(CASE WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS "currentValue",
                    SUM(CASE
                        WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND q.created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN 1 ELSE 0 END) AS "previousValue"
                 FROM quizzes q
                 WHERE ${quizScopeWhere}`,
                quizScopeParams
            ),
            db.query(
                `SELECT
                    SUM(CASE WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS "currentValue",
                    SUM(CASE
                        WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND q.created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN 1 ELSE 0 END) AS "previousValue"
                 FROM questions q
                 WHERE ${questionScopeWhere}
                   AND q.status = 'active'`,
                questionScopeParams
            ),
            db.query(
                `SELECT
                    COUNT(CASE WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN a.id END) AS "currentAttempts",
                    COUNT(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.id END) AS "previousAttempts",
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.user_id END) AS "currentStudents",
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.user_id END) AS "previousStudents",
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.score END), 1), 0) AS "currentAverageScore",
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                         AND a.submitted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)
                        THEN a.score END), 1), 0) AS "previousAverageScore"
                 FROM quizzes q
                 LEFT JOIN quiz_attempts a
                   ON a.quiz_id = q.id
                  AND a.status = 'submitted'
                 WHERE ${quizScopeWhere}`,
                quizScopeParams
            ),
            db.query(
                `SELECT
                    c.id AS "courseId",
                    c.code AS "courseCode",
                    c.name AS "courseName",
                    c.credits AS credits,
                    COALESCE(
                        (SELECT MAX(s.name)
                         FROM course_teacher_assignments cta_s
                         JOIN academic_semesters s ON s.id = cta_s.semester_id
                         WHERE cta_s.course_id = c.id),
                        'Học kỳ hiện tại'
                    ) AS "semesterName",
                    COALESCE(
                        (SELECT ARRAY_REMOVE(ARRAY_AGG(DISTINCT role_union.role), NULL)
                         FROM (
                             SELECT cta.role
                             FROM course_teacher_assignments cta
                             WHERE cta.course_id = c.id AND cta.teacher_id = ? AND cta.role IN ('author', 'reviewer')
                             UNION
                             SELECT 'instructor' AS role
                             FROM course_classes cc_r
                             WHERE cc_r.course_id = c.id AND cc_r.teacher_id = ? AND cc_r.status = 'active'
                         ) role_union),
                        ARRAY[]::text[]
                    ) AS roles,
                    COALESCE(
                        (SELECT ARRAY_REMOVE(ARRAY_AGG(DISTINCT cc.class_code), NULL)
                         FROM course_classes cc
                         WHERE cc.course_id = c.id AND cc.teacher_id = ? AND cc.status = 'active'),
                        ARRAY[]::text[]
                    ) AS "classCodes",
                    (SELECT COUNT(*) FROM course_clos clo WHERE clo.course_id = c.id AND clo.is_active = TRUE) AS "cloCount",
                    (SELECT COUNT(*) FROM questions qn WHERE qn.course_id = c.id AND qn.status = 'active') AS "questionCount",
                    (SELECT COUNT(*) FROM questions qn WHERE qn.course_id = c.id AND qn.status = 'active' AND COALESCE(qn.review_status, 'approved') = 'approved') AS "approvedCount",
                    (SELECT COUNT(*) FROM questions qn WHERE qn.course_id = c.id AND qn.status = 'active' AND qn.review_status = 'pending_review') AS "pendingReviewCount",
                    (SELECT COUNT(*) FROM questions qn WHERE qn.course_id = c.id AND qn.status = 'active' AND qn.review_status = 'needs_revision') AS "needsRevisionCount",
                    COALESCE((
                        SELECT SUM(COALESCE(clo.quota_easy, 0) + COALESCE(clo.quota_medium, 0) + COALESCE(clo.quota_hard, 0))
                        FROM course_clos clo
                        WHERE clo.course_id = c.id AND clo.is_active = TRUE
                    ), 0) AS "quotaTotal",
                    (SELECT COUNT(*) FROM quizzes qz WHERE qz.course_id = c.id) AS "quizCount"
                 FROM courses c
                 WHERE c.status = 'active'
                   AND (
                       c.created_by = ?
                       OR EXISTS (
                           SELECT 1 FROM course_teacher_assignments cta2
                           WHERE cta2.course_id = c.id AND cta2.teacher_id = ?
                       )
                       OR EXISTS (
                           SELECT 1 FROM course_classes cc2
                           WHERE cc2.course_id = c.id AND cc2.teacher_id = ? AND cc2.status = 'active'
                       )
                   )
                 ORDER BY c.code ASC
                 LIMIT 20`,
                [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId]
            ),
            db.query(
                `SELECT
                    (
                        SELECT COUNT(*)
                        FROM questions q
                        WHERE q.status = 'active'
                          AND q.review_status = 'needs_revision'
                          AND (
                              q.created_by = ?
                              OR q.course_id IN (
                                  SELECT cta.course_id FROM course_teacher_assignments cta
                                  WHERE cta.teacher_id = ? AND cta.role = 'author'
                              )
                          )
                    ) AS "needsRevisionQuestions",
                    (
                        SELECT COUNT(*)
                        FROM questions q
                        WHERE q.status = 'active'
                          AND q.review_status = 'pending_review'
                          AND q.course_id IN (
                              SELECT cta.course_id FROM course_teacher_assignments cta
                              WHERE cta.teacher_id = ? AND cta.role = 'reviewer'
                          )
                    ) AS "pendingReviewToApprove",
                    (
                        SELECT COUNT(*)
                        FROM (
                            SELECT q.id
                            FROM quizzes q
                            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                            JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
                            WHERE ${quizScopeWhere}
                              AND NOT (
                                  COALESCE(qs.show_explanation, TRUE) = TRUE
                                  AND (
                                      COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                                      OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
                                  )
                              )
                            GROUP BY q.id
                        ) unreleased_t
                    ) AS "unreleasedQuizzes",
                    (
                        SELECT COUNT(DISTINCT qa.quiz_id)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        JOIN quizzes q ON q.id = qa.quiz_id
                        WHERE ${quizScopeWhere}
                          AND qa.status = 'submitted'
                          AND es.violation_level = 'high'
                    ) AS "highViolationQuizzes",
                    (
                        SELECT COUNT(*)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        JOIN quizzes q ON q.id = qa.quiz_id
                        WHERE ${quizScopeWhere}
                          AND qa.status = 'submitted'
                          AND es.violation_level = 'high'
                    ) AS "highViolationAttempts"`,
                [teacherId, teacherId, teacherId, ...quizScopeParams, ...quizScopeParams, ...quizScopeParams]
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

        const courseMap = new Map();
        (courseDifficultyDistribution || []).forEach((row) => {
            const courseKey = row.courseId ? String(row.courseId) : 'unassigned';
            const count = Number(row.questionCount || 0);
            if (!courseMap.has(courseKey)) {
                courseMap.set(courseKey, {
                    courseId: row.courseId || null,
                    courseCode: row.courseCode || null,
                    label: row.courseCode
                        ? `${row.courseCode} — ${row.courseName}`
                        : (row.courseName || 'Chưa gán học phần'),
                    totalQuestions: 0,
                    difficultyDistribution: [],
                });
            }
            const course = courseMap.get(courseKey);
            course.totalQuestions += count;
            course.difficultyDistribution.push({
                difficulty: row.difficulty || 'medium',
                count,
            });
        });
        const courseBreakdown = Array.from(courseMap.values()).map((course) => ({
            ...course,
            difficultyDistribution: course.difficultyDistribution.map((item) => ({
                ...item,
                percentage: course.totalQuestions ? Math.round((item.count / course.totalQuestions) * 1000) / 10 : 0,
            })),
        }));

        const bloomDistribution = (bloomDistributionRows || []).map((row) => {
            const count = Number(row.questionCount || 0);
            return {
                bloomLevel: row.bloomLevel || 'unassigned',
                count,
                percentage: totalQuestions ? Math.round((count / totalQuestions) * 1000) / 10 : 0,
            };
        });

        const workQueueRaw = workQueueRows[0] || {};
        const mappedAssignedCourses = (assignedCoursesRows || []).map((row) => ({
            courseId: row.courseId,
            courseCode: row.courseCode,
            courseName: row.courseName,
            credits: Number(row.credits || 3),
            semesterName: row.semesterName || 'Học kỳ hiện tại',
            roles: Array.isArray(row.roles) && row.roles.length > 0 ? row.roles : ['instructor'],
            classCodes: Array.isArray(row.classCodes) ? row.classCodes : [],
            cloCount: Number(row.cloCount || 0),
            questionCount: Number(row.questionCount || 0),
            approvedCount: Number(row.approvedCount || 0),
            pendingReviewCount: Number(row.pendingReviewCount || 0),
            needsRevisionCount: Number(row.needsRevisionCount || 0),
            quotaTotal: Number(row.quotaTotal || 0),
            quizCount: Number(row.quizCount || 0),
        }));

        const isAdminUser = req.user?.role === 'admin';
        const canAuthor = isAdminUser || mappedAssignedCourses.some((c) => c.roles.includes('author'));
        const canReview = isAdminUser || mappedAssignedCourses.some((c) => c.roles.includes('reviewer'));
        const canTeach = Number(classesCountRows[0]?.total || 0) > 0
            || mappedAssignedCourses.some((c) => c.roles.includes('instructor'));

        const authorCoursesUnderQuota = mappedAssignedCourses.filter((c) => (
            (isAdminUser || c.roles.includes('author'))
            && c.quotaTotal > 0
            && c.approvedCount < c.quotaTotal
        ));
        const missingQuotaQuestions = authorCoursesUnderQuota.reduce(
            (sum, c) => sum + Math.max(0, c.quotaTotal - c.approvedCount),
            0
        );

        res.json({
            success: true,
            stats: {
                quizzes: Number(qs.total || 0),
                published: Number(qs.published || 0),
                drafts: Number(qs.draft || 0),
                questions: totalQuestions,
                approvedQuestions: Number(qn.approved || 0),
                pendingQuestions: Number(qn.pending || 0),
                needsRevisionQuestions: Number(qn.needs_revision || 0),
                rejectedQuestions: Number(qn.rejected || 0),
                attempts: Number(at.total || 0),
                avgScore: Number(at.avgScore || 0),
                students: Number(at.uniqueStudents || 0),
                coursesCount: Number(coursesCountRows[0]?.total || 0),
                classesCount: Number(classesCountRows[0]?.total || 0),
                roleFlags: {
                    canAuthor,
                    canReview,
                    canTeach,
                },
                workQueue: {
                    needsRevisionQuestions: Number(workQueueRaw.needsRevisionQuestions || 0),
                    pendingReviewToApprove: Number(workQueueRaw.pendingReviewToApprove || 0),
                    authorCoursesUnderQuota: authorCoursesUnderQuota.length,
                    authorUnderQuotaCodes: authorCoursesUnderQuota.slice(0, 3).map((c) => c.courseCode),
                    missingQuotaQuestions,
                    liveQuizzes: Number(qs.published || 0),
                    unreleasedQuizzes: Number(workQueueRaw.unreleasedQuizzes || 0),
                    highViolationQuizzes: Number(workQueueRaw.highViolationQuizzes || 0),
                    highViolationAttempts: Number(workQueueRaw.highViolationAttempts || 0),
                },
                assignedCourses: mappedAssignedCourses.slice(0, 8),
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
                    courses: courseBreakdown,
                    bloomDistribution,
                },
            },
            recentQuizzes,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
