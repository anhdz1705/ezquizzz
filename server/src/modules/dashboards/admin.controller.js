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
                    (SELECT COALESCE(ROUND(AVG(score), 1), 0) FROM quiz_attempts WHERE status = 'submitted') AS avgScore
            `),
            // 4. Current active semester
            db.query(`
                SELECT id, code, name, academic_year, start_date, end_date, is_active
                FROM academic_semesters
                WHERE is_active = TRUE
                ORDER BY academic_year DESC, code ASC
                LIMIT 1
            `),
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
                // Fallback legacy properties
                activeCategories: 0,
                pendingCommunityContributions: 0,
            },
            bloomDistribution,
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
            // Legacy fallbacks so old consumers don't break
            categoryStats: [],
            revenueTrend: [],
        });
    } catch (error) {
        next(error);
    }
};

