const db = require('../../infrastructure/database/pool');

// getDashboard move nguyên văn từ controllers/adminController.js (ARCH-019 —
// file cũ đã xóa sau khi users tách ở ARCH-018).

function toNumber(value) {
    return Number(value || 0);
}

const BLOOM_LEVELS_META = [
    { level: 'remember', code: 'C1', name: 'Nhớ', fullName: 'Nhớ (Remember)', color: '#64748b' },
    { level: 'understand', code: 'C2', name: 'Hiểu', fullName: 'Hiểu (Understand)', color: '#0284c7' },
    { level: 'apply', code: 'C3', name: 'Vận dụng', fullName: 'Vận dụng (Apply)', color: '#059669' },
    { level: 'analyze', code: 'C4', name: 'Phân tích', fullName: 'Phân tích (Analyze)', color: '#d97706' },
    { level: 'evaluate', code: 'C5', name: 'Đánh giá', fullName: 'Đánh giá (Evaluate)', color: '#7c3aed' },
    { level: 'create', code: 'C6', name: 'Sáng tạo', fullName: 'Sáng tạo (Create)', color: '#db2777' },
];

const SCORE_BANDS_META = [
    { band: 'F', label: 'F (< 4.0)', gradeName: 'Chưa đạt (F)', rangeText: '0.0 – 3.9 đ', color: '#ef4444' },
    { band: 'D', label: 'D / D+', gradeName: 'Trung bình yếu (D, D+)', rangeText: '4.0 – 5.4 đ', color: '#f59e0b' },
    { band: 'C', label: 'C / C+', gradeName: 'Trung bình (C, C+)', rangeText: '5.5 – 6.9 đ', color: '#8b5cf6' },
    { band: 'B', label: 'B / B+', gradeName: 'Khá (B, B+)', rangeText: '7.0 – 8.4 đ', color: '#3b82f6' },
    { band: 'A', label: 'A / A+', gradeName: 'Giỏi & Xuất sắc (A, A+)', rangeText: '8.5 – 10 đ', color: '#10b981' },
];

exports.getDashboard = async (req, res, next) => {
    try {
        const [
            [userRows],
            [academicRows],
            [assessmentRows],
            [semesterRows],
            [bloomRows],
            [classRows],
            [roleRows],
            [statusRows],
            [trendRows],
            [activityRows],
            [courseBankRows],
            [scoreBandRows],
            [opsQueueRows],
        ] = await Promise.all([
            // 1. User metrics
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
            // 2. Academic Curriculum & Classes metrics
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM courses) AS totalCourses,
                    (SELECT COUNT(*) FROM courses WHERE status = 'active') AS activeCourses,
                    (SELECT COUNT(DISTINCT course_id) FROM course_clos WHERE is_active = TRUE) AS coursesWithClos,
                    (SELECT COUNT(*) FROM course_classes) AS totalClasses,
                    (SELECT COUNT(*) FROM course_classes WHERE status = 'active') AS activeClasses,
                    (SELECT COUNT(*) FROM course_classes WHERE teacher_id IS NOT NULL) AS classesWithTeacher,
                    (SELECT COUNT(*) FROM class_enrollments WHERE status = 'enrolled') AS totalEnrollments
            `),
            // 3. Assessment & Exam metrics
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM quizzes) AS totalQuizzes,
                    (SELECT COUNT(*) FROM quizzes WHERE status = 'published') AS publishedQuizzes,
                    (SELECT COUNT(*) FROM quizzes WHERE course_id IS NOT NULL) AS courseLinkedQuizzes,
                    (SELECT COUNT(*) FROM questions WHERE status = 'active') AS activeQuestions,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted') AS submittedAttempts,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = CURDATE()) AS attemptsToday,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)) AS attemptsYesterday,
                    (SELECT COALESCE(ROUND(AVG(CASE WHEN score > 10 THEN score / 10.0 ELSE score END), 1), 0) FROM quiz_attempts WHERE status = 'submitted' AND score IS NOT NULL) AS avgScore
            `),
            // 4. Current active semester (resolved by real-time start_date & end_date)
            (async () => {
                const { getCurrentActiveSemester } = require('../academic/semesters.service');
                const currentSem = await getCurrentActiveSemester(db);
                return [currentSem ? [currentSem] : []];
            })(),
            // 5. Bloom taxonomy breakdown
            db.query(`
                SELECT LOWER(bloom_level) AS bloom_level, COUNT(*) AS count
                FROM course_clos
                WHERE is_active = TRUE AND bloom_level IS NOT NULL
                GROUP BY LOWER(bloom_level)
            `),
            // 6. Top active classes
            db.query(`
                SELECT cc.id, cc.class_code, cc.class_name,
                       c.code AS course_code, c.name AS course_name,
                       u.name AS teacher_name,
                       (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.status = 'enrolled') AS student_count
                FROM course_classes cc
                JOIN courses c ON c.id = cc.course_id
                LEFT JOIN users u ON u.id = cc.teacher_id
                WHERE cc.status = 'active'
                ORDER BY cc.id DESC
                LIMIT 6
            `),
            // 7. Role distribution
            db.query(`
                SELECT role, COUNT(*) AS total,
                       SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
                       SUM(CASE WHEN status = 'locked' THEN 1 ELSE 0 END) AS locked
                FROM users
                GROUP BY role
                ORDER BY FIELD(role, 'admin', 'teacher', 'student')
            `),
            // 8. Status distribution
            db.query(`
                SELECT status, COUNT(*) AS total
                FROM users
                GROUP BY status
            `),
            // 9. Exam attempts 7-day trend
            db.query(`
                SELECT DATE_FORMAT(started_at, '%Y-%m-%d') AS date, COUNT(*) AS total
                FROM quiz_attempts
                WHERE started_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                GROUP BY DATE_FORMAT(started_at, '%Y-%m-%d')
                ORDER BY DATE_FORMAT(started_at, '%Y-%m-%d') ASC
            `),
            // 10. Educational Activity Feed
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

                    SELECT 'course_created' AS action,
                           'course' AS targetType,
                           c.id AS targetId,
                           c.name AS title,
                           CONCAT('Mã HP: ', c.code) AS subtitle,
                           c.created_at AS createdAt
                    FROM courses c

                    UNION ALL

                    SELECT 'quiz_created' AS action,
                           'quiz' AS targetType,
                           q.id AS targetId,
                           q.title AS title,
                           COALESCE(c.name, 'Bài thi đánh giá') AS subtitle,
                           q.created_at AS createdAt
                    FROM quizzes q
                    LEFT JOIN courses c ON c.id = q.course_id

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
            // 11. Course Question Bank & Published Exam Scale by Course (all active courses)
            db.query(`
                SELECT
                    c.id,
                    c.code,
                    c.name,
                    COUNT(DISTINCT CASE WHEN q.status = 'active' AND COALESCE(q.review_status, 'approved') = 'approved' THEN q.id END) AS approved_questions,
                    COUNT(DISTINCT CASE WHEN q.status = 'active' AND q.review_status = 'pending_review' THEN q.id END) AS pending_questions,
                    COUNT(DISTINCT CASE WHEN q.status = 'active' AND q.review_status IN ('needs_revision', 'rejected') THEN q.id END) AS revision_questions,
                    COUNT(DISTINCT CASE WHEN q.status = 'active' THEN q.id END) AS total_questions,
                    COUNT(DISTINCT qz.id) AS total_quizzes,
                    COUNT(DISTINCT CASE WHEN qz.status = 'published' THEN qz.id END) AS published_quizzes,
                    COALESCE((
                        SELECT SUM(COALESCE(cc.quota_easy, 0) + COALESCE(cc.quota_medium, 0) + COALESCE(cc.quota_hard, 0))
                        FROM course_clos cc
                        WHERE cc.course_id = c.id AND cc.is_active = TRUE
                    ), 0) AS quota_total,
                    COALESCE((
                        SELECT COUNT(*)
                        FROM course_clos cc
                        WHERE cc.course_id = c.id AND cc.is_active = TRUE
                    ), 0) AS clo_count
                FROM courses c
                LEFT JOIN questions q ON q.course_id = c.id
                LEFT JOIN quizzes qz ON qz.course_id = c.id
                WHERE c.status = 'active'
                GROUP BY c.id, c.code, c.name
                ORDER BY COUNT(DISTINCT q.id) DESC, COUNT(DISTINCT qz.id) DESC, c.code ASC
            `),
            // 12. Credit Score Distribution (Thang điểm tín chỉ đại học 10 -> 5 nhóm chữ F, D/D+, C/C+, B/B+, A/A+)
            db.query(`
                SELECT
                    CASE
                        WHEN s10 < 4.0 THEN 'F'
                        WHEN s10 < 5.5 THEN 'D'
                        WHEN s10 < 7.0 THEN 'C'
                        WHEN s10 < 8.5 THEN 'B'
                        ELSE 'A'
                    END AS band,
                    COUNT(*) AS count
                FROM (
                    SELECT CASE WHEN score > 10 THEN ROUND(score / 10.0, 1) ELSE ROUND(score, 1) END AS s10
                    FROM quiz_attempts
                    WHERE status = 'submitted' AND score IS NOT NULL
                ) scored
                GROUP BY
                    CASE
                        WHEN s10 < 4.0 THEN 'F'
                        WHEN s10 < 5.5 THEN 'D'
                        WHEN s10 < 7.0 THEN 'C'
                        WHEN s10 < 8.5 THEN 'B'
                        ELSE 'A'
                    END
            `),
            // 13. Actionable Operational Alerts Queue
            db.query(`
                SELECT
                    (
                        SELECT COUNT(*)
                        FROM (
                            SELECT q.id
                            FROM quizzes q
                            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                            JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
                            WHERE NOT (
                                COALESCE(qs.show_explanation, TRUE) = TRUE
                                AND (
                                    COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                                    OR (qs.show_result_after = 'after_close' AND qs.close_at IS NOT NULL AND qs.close_at <= NOW())
                                )
                            )
                            GROUP BY q.id
                        ) unreleased_q
                    ) AS unreleased_quizzes,
                    (
                        SELECT COUNT(DISTINCT qa.quiz_id)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        WHERE es.violation_level = 'high' AND qa.status = 'submitted'
                    ) AS high_violation_quizzes,
                    (
                        SELECT COUNT(*)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        WHERE es.violation_level = 'high' AND qa.status = 'submitted'
                    ) AS high_violation_attempts,
                    (
                        SELECT COUNT(*)
                        FROM course_classes cc
                        WHERE cc.status = 'active' AND cc.teacher_id IS NULL
                    ) AS classes_without_teacher
            `),
        ]);

        const userStats = userRows[0] || {};
        const academicStats = academicRows[0] || {};
        const assessmentStats = assessmentRows[0] || {};

        const totalCourses = toNumber(academicStats.totalCourses);
        const activeCourses = toNumber(academicStats.activeCourses);
        const coursesWithClos = toNumber(academicStats.coursesWithClos);
        const totalClasses = toNumber(academicStats.totalClasses);
        const activeClasses = toNumber(academicStats.activeClasses);
        const classesWithTeacher = toNumber(academicStats.classesWithTeacher);
        const totalEnrollments = toNumber(academicStats.totalEnrollments);

        const obeAlignmentRate = totalCourses > 0
            ? Math.min(100, Math.round((coursesWithClos / totalCourses) * 100))
            : 0;

        const classesWithTeacherRate = totalClasses > 0
            ? Math.min(100, Math.round((classesWithTeacher / totalClasses) * 100))
            : 0;

        const attemptsToday = toNumber(assessmentStats.attemptsToday);
        const attemptsYesterday = toNumber(assessmentStats.attemptsYesterday);

        // Normalize bloom map
        const bloomCountsMap = new Map();
        (bloomRows || []).forEach((row) => {
            const key = String(row.bloom_level || '').trim().toLowerCase();
            if (key) {
                bloomCountsMap.set(key, toNumber(row.count));
            }
        });

        const bloomDistribution = BLOOM_LEVELS_META.map((meta) => ({
            ...meta,
            count: bloomCountsMap.get(meta.level) || 0,
        }));

        const currentSemester = semesterRows[0]
            ? {
                id: semesterRows[0].id,
                code: semesterRows[0].code,
                name: semesterRows[0].name,
                academicYear: semesterRows[0].academic_year,
                start_date: semesterRows[0].start_date || null,
                end_date: semesterRows[0].end_date || null,
                isActive: Boolean(semesterRows[0].is_active),
            }
            : null;

        const topClasses = (classRows || []).map((c) => ({
            id: c.id,
            classCode: c.class_code,
            className: c.class_name,
            courseCode: c.course_code,
            courseName: c.course_name,
            teacherName: c.teacher_name || 'Chưa phân công',
            studentCount: toNumber(c.student_count),
        }));

        const allCourseBanks = (courseBankRows || []).map((row) => {
            const approvedQuestions = toNumber(row.approved_questions);
            const pendingQuestions = toNumber(row.pending_questions);
            const revisionQuestions = toNumber(row.revision_questions);
            const quotaTotal = toNumber(row.quota_total);
            const cloCount = toNumber(row.clo_count);
            const isUnderQuota = cloCount === 0
                || (quotaTotal > 0 ? approvedQuestions < quotaTotal : approvedQuestions === 0);
            return {
                courseId: row.id,
                courseCode: row.code,
                courseName: row.name,
                approvedQuestions,
                pendingQuestions,
                revisionQuestions,
                totalQuestions: toNumber(row.total_questions),
                totalQuizzes: toNumber(row.total_quizzes),
                publishedQuizzes: toNumber(row.published_quizzes),
                quotaTotal,
                cloCount,
                isUnderQuota,
            };
        });

        const courseBankDistribution = allCourseBanks.slice(0, 8);
        const underQuotaCourses = allCourseBanks.filter((c) => c.isUnderQuota);
        const pendingReviewQuestions = allCourseBanks.reduce((sum, c) => sum + c.pendingQuestions, 0);
        const revisionQuestionsTotal = allCourseBanks.reduce((sum, c) => sum + c.revisionQuestions, 0);
        const pendingReviewCoursesCount = allCourseBanks.filter((c) => c.pendingQuestions > 0).length;
        const opsQueue = opsQueueRows[0] || {};

        const actionQueue = {
            coursesUnderQuota: underQuotaCourses.length,
            underQuotaCourseCodes: underQuotaCourses.slice(0, 3).map((c) => c.courseCode),
            pendingReviewQuestions,
            pendingReviewCoursesCount,
            revisionQuestions: revisionQuestionsTotal,
            unreleasedQuizzes: toNumber(opsQueue.unreleased_quizzes),
            highViolationQuizzes: toNumber(opsQueue.high_violation_quizzes),
            highViolationAttempts: toNumber(opsQueue.high_violation_attempts),
            classesWithoutTeacher: toNumber(opsQueue.classes_without_teacher),
        };

        const scoreBandMap = new Map();
        let totalScoredAttempts = 0;
        (scoreBandRows || []).forEach((row) => {
            const count = toNumber(row.count);
            scoreBandMap.set(String(row.band || '').toUpperCase(), count);
            totalScoredAttempts += count;
        });

        const scoreDistribution = SCORE_BANDS_META.map((meta) => {
            const count = scoreBandMap.get(meta.band) || 0;
            const percent = totalScoredAttempts > 0 ? Math.round((count / totalScoredAttempts) * 100) : 0;
            return {
                ...meta,
                count,
                percent,
            };
        });

        res.json({
            success: true,
            generatedAt: new Date().toISOString(),
            currentSemester,
            stats: {
                // User stats
                totalUsers: toNumber(userStats.totalUsers),
                totalStudents: toNumber(userStats.totalStudents),
                totalTeachers: toNumber(userStats.totalTeachers),
                totalAdmins: toNumber(userStats.totalAdmins),
                activeUsers: toNumber(userStats.activeUsers),
                lockedUsers: toNumber(userStats.lockedUsers),
                newUsersToday: toNumber(userStats.newUsersToday),
                // Academic stats
                totalCourses,
                activeCourses,
                coursesWithClos,
                obeAlignmentRate,
                totalClasses,
                activeClasses,
                classesWithTeacher,
                classesWithTeacherRate,
                totalEnrollments,
                // Assessment stats
                totalQuizzes: toNumber(assessmentStats.totalQuizzes),
                publishedQuizzes: toNumber(assessmentStats.publishedQuizzes),
                courseLinkedQuizzes: toNumber(assessmentStats.courseLinkedQuizzes),
                activeQuestions: toNumber(assessmentStats.activeQuestions),
                submittedAttempts: toNumber(assessmentStats.submittedAttempts),
                attemptsToday,
                attemptsYesterday,
                attemptsTodayDelta: attemptsToday - attemptsYesterday,
                avgScore: toNumber(assessmentStats.avgScore),
            },
            bloomDistribution,
            courseBankDistribution,
            actionQueue,
            scoreDistribution,
            topClasses,
            attemptTrend: (trendRows || []).map((row) => ({
                date: row.date,
                total: toNumber(row.total),
            })),
            roleDistribution: (roleRows || []).map((row) => ({
                role: row.role,
                total: toNumber(row.total),
                active: toNumber(row.active),
                locked: toNumber(row.locked),
            })),
            statusDistribution: (statusRows || []).map((row) => ({
                status: row.status,
                total: toNumber(row.total),
            })),
            recentActivities: (activityRows || []).map((act) => ({
                action: act.action,
                targetType: act.targetType || act.targettype,
                targetId: act.targetId || act.targetid,
                title: act.title,
                subtitle: act.subtitle,
                createdAt: act.createdAt || act.createdat,
            })),
        });
    } catch (error) {
        next(error);
    }
};

