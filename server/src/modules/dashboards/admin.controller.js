const db = require('../../infrastructure/database/pool');
const { getCurrentActiveSemester } = require('../academic/semesters.service');

function toNumber(value) {
    return Number(value || 0);
}

exports.getDashboard = async (req, res, next) => {
    try {
        const [currentSem, [allSemesterRows]] = await Promise.all([
            getCurrentActiveSemester(db),
            db.query(`
                SELECT id, code, name, academic_year, start_date, end_date, is_active
                FROM academic_semesters
                WHERE is_active = TRUE
                ORDER BY is_active DESC, start_date DESC, id DESC
            `),
        ]);

        const rawSemesterParam = String(req.query.semester_id ?? 'active').trim().toLowerCase();
        let selectedSemesterId = null;
        if (rawSemesterParam === 'all') {
            selectedSemesterId = null;
        } else if (rawSemesterParam === 'active' || rawSemesterParam === '') {
            selectedSemesterId = currentSem?.id ? Number(currentSem.id) : null;
        } else if (/^\d+$/.test(rawSemesterParam)) {
            selectedSemesterId = Number(rawSemesterParam);
        }

        const semClassFilterSql = selectedSemesterId ? ' AND cc.semester_id = ?' : '';
        const semClassParams = selectedSemesterId ? [selectedSemesterId] : [];
        const semQuizFilterSql = selectedSemesterId ? ' AND COALESCE(q.semester_id, cc.semester_id) = ?' : '';
        const semQuizParams = selectedSemesterId ? [selectedSemesterId] : [];

        const [
            [userRows],
            [academicRows],
            [assessmentRows],
            [classRows],
            [activityRows],
            [courseBankRows],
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
            // 2. Academic Curriculum & Classes metrics (lọc lớp & ghi danh theo học kỳ đã chọn)
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM courses) AS totalCourses,
                    (SELECT COUNT(*) FROM courses WHERE status = 'active') AS activeCourses,
                    (SELECT COUNT(DISTINCT course_id) FROM course_clos WHERE is_active = TRUE) AS coursesWithClos,
                    (SELECT COUNT(*) FROM course_classes cc WHERE 1=1${semClassFilterSql}) AS totalClasses,
                    (SELECT COUNT(*) FROM course_classes cc WHERE cc.status = 'active'${semClassFilterSql}) AS activeClasses,
                    (SELECT COUNT(*) FROM course_classes cc WHERE cc.teacher_id IS NOT NULL${semClassFilterSql}) AS classesWithTeacher,
                    (SELECT COUNT(*) FROM class_enrollments ce JOIN course_classes cc ON cc.id = ce.class_id WHERE ce.status = 'enrolled'${semClassFilterSql}) AS totalEnrollments
            `, [...semClassParams, ...semClassParams, ...semClassParams, ...semClassParams]),
            // 3. Assessment & Exam metrics (lọc theo học kỳ đã chọn; score luôn lưu thang 0-100)
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM quizzes q LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE 1=1${semQuizFilterSql}) AS totalQuizzes,
                    (SELECT COUNT(*) FROM quizzes q LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE q.status = 'published'${semQuizFilterSql}) AS publishedQuizzes,
                    (SELECT COUNT(*) FROM quizzes q LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE q.course_id IS NOT NULL${semQuizFilterSql}) AS courseLinkedQuizzes,
                    (SELECT COUNT(*) FROM questions WHERE status = 'active') AS activeQuestions,
                    (SELECT COUNT(*) FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE qa.status = 'submitted'${semQuizFilterSql}) AS submittedAttempts,
                    (SELECT COUNT(*) FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE DATE(qa.started_at) = CURDATE()${semQuizFilterSql}) AS attemptsToday,
                    (SELECT COUNT(*) FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE DATE(qa.started_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)${semQuizFilterSql}) AS attemptsYesterday,
                    (SELECT COALESCE(ROUND(AVG(qa.score / 10.0), 1), 0) FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id LEFT JOIN course_classes cc ON cc.id = q.class_id WHERE qa.status = 'submitted' AND qa.score IS NOT NULL${semQuizFilterSql}) AS avgScore
            `, [
                ...semQuizParams, ...semQuizParams, ...semQuizParams,
                ...semQuizParams, ...semQuizParams, ...semQuizParams, ...semQuizParams,
            ]),
            // 4. Active classes in selected semester with exam participation & avg score
            db.query(`
                SELECT cc.id, cc.class_code, cc.class_name,
                       c.code AS course_code, c.name AS course_name,
                       u.name AS teacher_name,
                       (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.status = 'enrolled') AS student_count,
                       (SELECT COUNT(*) FROM quizzes q WHERE q.class_id = cc.id) AS quiz_count,
                       (SELECT COUNT(*) FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id WHERE q.class_id = cc.id AND qa.status = 'submitted') AS attempt_count
                FROM course_classes cc
                JOIN courses c ON c.id = cc.course_id
                LEFT JOIN users u ON u.id = cc.teacher_id
                WHERE cc.status = 'active'${semClassFilterSql}
                ORDER BY attempt_count DESC, student_count DESC, cc.id DESC
                LIMIT 6
            `, [...semClassParams]),
            // 5. Recent Operational Activities
            db.query(`
                SELECT action, targetType, targetId, title, subtitle, createdAt
                FROM (
                    SELECT
                        al.action AS action,
                        al.target_type AS targetType,
                        al.target_id AS targetId,
                        COALESCE(u.name, 'Quản trị viên') AS title,
                        al.action AS subtitle,
                        al.created_at AS createdAt
                    FROM activity_logs al
                    LEFT JOIN users u ON u.id = al.user_id

                    UNION ALL

                    SELECT
                        'user_registered' AS action,
                        'user' AS targetType,
                        u.id AS targetId,
                        u.name AS title,
                        CONCAT('Đăng ký tài khoản ', u.role) AS subtitle,
                        u.created_at AS createdAt
                    FROM users u

                    UNION ALL

                    SELECT
                        'course_created' AS action,
                        'course' AS targetType,
                        c.id AS targetId,
                        CONCAT('[', c.code, '] ', c.name) AS title,
                        'Học phần đào tạo mới' AS subtitle,
                        c.created_at AS createdAt
                    FROM courses c

                    UNION ALL

                    SELECT
                        'quiz_created' AS action,
                        'quiz' AS targetType,
                        q.id AS targetId,
                        q.title AS title,
                        CONCAT('Đề thi học phần (', q.status, ')') AS subtitle,
                        q.created_at AS createdAt
                    FROM quizzes q

                    UNION ALL

                    SELECT
                        'attempt_submitted' AS action,
                        'attempt' AS targetType,
                        qa.id AS targetId,
                        COALESCE(u.name, 'Sinh viên') AS title,
                        CONCAT('Nộp bài: ', COALESCE(q.title, 'Bài thi'), ' (', COALESCE(ROUND(qa.score / 10.0, 1), 0), '/10)') AS subtitle,
                        qa.submitted_at AS createdAt
                    FROM quiz_attempts qa
                    LEFT JOIN users u ON u.id = qa.user_id
                    LEFT JOIN quizzes q ON q.id = qa.quiz_id
                    WHERE qa.status = 'submitted' AND qa.submitted_at IS NOT NULL
                ) combined_activities
                ORDER BY createdAt DESC
                LIMIT 10
            `),
            // 6. Question Bank Progress by Course (ưu tiên các môn thiếu định mức / chờ thẩm định lên đầu)
            db.query(`
                SELECT
                    c.id,
                    c.code,
                    c.name,
                    COUNT(DISTINCT CASE WHEN q.status = 'active' AND (q.review_status = 'approved' OR q.review_status IS NULL) THEN q.id END) AS approved_questions,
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
                ORDER BY c.code ASC
            `),
            // 7. Actionable Operational Alerts Queue (scoped by selected semester)
            db.query(`
                SELECT
                    (
                        SELECT COUNT(*)
                        FROM (
                            SELECT q.id
                            FROM quizzes q
                            LEFT JOIN course_classes cc ON cc.id = q.class_id
                            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                            JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
                            WHERE NOT (
                                COALESCE(qs.show_explanation, TRUE) = TRUE
                                AND (
                                    COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                                    OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
                                )
                            )${semQuizFilterSql}
                            GROUP BY q.id
                        ) unreleased_q
                    ) AS unreleased_quizzes,
                    (
                        SELECT COUNT(DISTINCT qa.quiz_id)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        JOIN quizzes q ON q.id = qa.quiz_id
                        LEFT JOIN course_classes cc ON cc.id = q.class_id
                        WHERE es.violation_level = 'high' AND qa.status = 'submitted'${semQuizFilterSql}
                    ) AS high_violation_quizzes,
                    (
                        SELECT COUNT(*)
                        FROM exam_sessions es
                        JOIN quiz_attempts qa ON qa.id = es.attempt_id
                        JOIN quizzes q ON q.id = qa.quiz_id
                        LEFT JOIN course_classes cc ON cc.id = q.class_id
                        WHERE es.violation_level = 'high' AND qa.status = 'submitted'${semQuizFilterSql}
                    ) AS high_violation_attempts,
                    (
                        SELECT COUNT(*)
                        FROM course_classes cc
                        WHERE cc.status = 'active' AND cc.teacher_id IS NULL${semClassFilterSql}
                    ) AS classes_without_teacher
            `, [...semQuizParams, ...semQuizParams, ...semQuizParams, ...semClassParams]),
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

        const semesters = (allSemesterRows || []).map((sem) => ({
            id: Number(sem.id),
            code: sem.code,
            name: sem.name,
            academicYear: sem.academic_year,
            start_date: sem.start_date || null,
            end_date: sem.end_date || null,
            isActive: Boolean(sem.is_active),
        }));

        const selectedSemesterObj = selectedSemesterId
            ? (semesters.find((s) => s.id === selectedSemesterId) || null)
            : null;
        const currentSemester = selectedSemesterObj || (currentSem
            ? {
                id: currentSem.id,
                code: currentSem.code,
                name: currentSem.name,
                academicYear: currentSem.academic_year,
                start_date: currentSem.start_date || null,
                end_date: currentSem.end_date || null,
                isActive: Boolean(currentSem.is_active),
            }
            : null);

        const topClasses = (classRows || []).map((c) => ({
            id: c.id,
            classCode: c.class_code,
            className: c.class_name,
            courseCode: c.course_code,
            courseName: c.course_name,
            teacherName: c.teacher_name || 'Chưa phân công',
            studentCount: toNumber(c.student_count),
            quizCount: toNumber(c.quiz_count),
            attemptCount: toNumber(c.attempt_count),
        }));

        const allCourseBanks = (courseBankRows || []).map((row) => {
            const approvedQuestions = toNumber(row.approved_questions);
            const pendingQuestions = toNumber(row.pending_questions);
            const revisionQuestions = toNumber(row.revision_questions);
            const quotaTotal = toNumber(row.quota_total);
            const cloCount = toNumber(row.clo_count);
            const isUnderQuota = cloCount === 0
                || (quotaTotal > 0 ? approvedQuestions < quotaTotal : approvedQuestions === 0);
            const deficit = quotaTotal > 0 ? Math.max(0, quotaTotal - approvedQuestions) : (approvedQuestions === 0 ? 1 : 0);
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
                deficit,
            };
        });

        // Ưu tiên hiển thị học phần thiếu định mức hoặc tồn đọng thẩm định trước để Admin thấy ngay điểm nghẽn
        const sortedCourseBanks = [...allCourseBanks].sort((a, b) => {
            if (a.isUnderQuota !== b.isUnderQuota) return a.isUnderQuota ? -1 : 1;
            if (b.pendingQuestions !== a.pendingQuestions) return b.pendingQuestions - a.pendingQuestions;
            if (b.deficit !== a.deficit) return b.deficit - a.deficit;
            return b.totalQuestions - a.totalQuestions;
        });

        const courseBankDistribution = sortedCourseBanks.slice(0, 8);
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

        res.json({
            success: true,
            generatedAt: new Date().toISOString(),
            currentSemester,
            selectedSemesterId: selectedSemesterId ? String(selectedSemesterId) : 'all',
            semesters,
            stats: {
                totalUsers: toNumber(userStats.totalUsers),
                totalStudents: toNumber(userStats.totalStudents),
                totalTeachers: toNumber(userStats.totalTeachers),
                totalAdmins: toNumber(userStats.totalAdmins),
                activeUsers: toNumber(userStats.activeUsers),
                lockedUsers: toNumber(userStats.lockedUsers),
                newUsersToday: toNumber(userStats.newUsersToday),
                totalCourses,
                activeCourses,
                coursesWithClos,
                obeAlignmentRate,
                totalClasses,
                activeClasses,
                classesWithTeacher,
                classesWithTeacherRate,
                totalEnrollments,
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
            courseBankDistribution,
            actionQueue,
            topClasses,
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
