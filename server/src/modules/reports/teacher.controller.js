const crypto = require('crypto');
const ExcelJS = require('exceljs');
const db = require('../../infrastructure/database/pool');
const attemptStateService = require('../attempts/attemptState');
const {
    finalizeLockedAttempt,
    notifyAttemptSubmitted,
} = require('../attempts/attempts.service');
const {
    appendEvent,
    ensureSession,
} = require('../attempts/attemptSecurity.repository');
const { logActivity } = require('../../shared/activityLog');
const {
    buildSecuritySummary,
    calculateViolationLevel,
    parseSecurityLog,
} = require('../../shared/antiCheatUtils');
const { mapSecurityAttempt, buildSecurityReportSummary } = require('./security.service');
const {
    roundOneDecimal,
    percentChange,
    pointChange,
    resolveReportWindow,
} = require('./reports.service');
const analyticsService = require('./analytics.service');
const { keepAlive, prepareStream, writeEvent } = require('../../shared/sse');
const { ensureFixedExamSetsSchema } = require('../quizzes/quizzes.service');
const attainmentService = require('../outcomes/attainment.service');

const QUIZ_ACCESS_WHERE = `(
    q.created_by = ?
    OR EXISTS (SELECT 1 FROM users u_adm WHERE u_adm.id = ? AND u_adm.role = 'admin')
    OR q.class_id IN (SELECT cc_own.id FROM course_classes cc_own WHERE cc_own.teacher_id = ?)
    OR (q.scope = 'common' AND (
        EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
        OR EXISTS (SELECT 1 FROM courses c_own WHERE c_own.id = q.course_id AND c_own.created_by = ?)
    ))
)`;

function quizAccessParams(teacherId) {
    return [teacherId, teacherId, teacherId, teacherId, teacherId];
}

// Sinh viên thuộc diện dự thi của một bài thi (alias bài thi là `q`, lớp là `rc`):
// - Bài thi của lớp: SV của chính lớp đó.
// - Bài thi chung: SV các lớp cùng học phần (cùng học kỳ nếu bài thi gắn học kỳ),
//   trừ những lớp đã có ca thi con riêng.
const QUIZ_ROSTER_CLASS_SQL = `(
    (q.class_id IS NOT NULL AND rc.id = q.class_id)
    OR (q.class_id IS NULL AND rc.course_id = q.course_id AND rc.status <> 'archived'
        AND (q.semester_id IS NULL OR rc.semester_id = q.semester_id)
        AND NOT EXISTS (SELECT 1 FROM quizzes cq WHERE cq.parent_quiz_id = q.id AND cq.class_id = rc.id))
)`;

// Phòng Khảo thí (Admin) xem đầy đủ câu hỏi cần chú ý & có quyền sửa trực tiếp trong ngân hàng đề;
// Giảng viên phụ trách lớp chỉ xem tổng hợp chất lượng đề thi (ẩn nguyên văn đề/đáp án để bảo mật kho đề).
function canViewQuestionContent(user) {
    return user?.role === 'admin';
}

function redactQuestionItem(item) {
    return {
        ...item,
        content: null,
        ...(Array.isArray(item.distractors)
            ? { distractors: item.distractors.map((option) => ({ ...option, text: null })) }
            : {}),
    };
}

async function loadQuizRoster(quizId) {
    const [rows] = await db.query(
        `SELECT rc.class_code, ce.status, ce.student_code, ce.full_name, ce.email, ce.ban_reason,
                CASE WHEN EXISTS (
                    SELECT 1 FROM quiz_attempts a
                    JOIN users u ON u.id = a.user_id
                    WHERE a.quiz_id = q.id AND a.status = 'submitted'
                      AND (a.user_id = ce.student_id OR LOWER(u.email) = LOWER(ce.email))
                ) THEN 1 ELSE 0 END AS has_submitted
         FROM quizzes q
         JOIN course_classes rc ON ${QUIZ_ROSTER_CLASS_SQL}
         JOIN class_enrollments ce ON ce.class_id = rc.id
         WHERE q.id = ? AND ce.status IN ('enrolled', 'banned')
         ORDER BY rc.class_code, ce.student_code`,
        [quizId]
    );
    const toStudent = (row) => ({
        studentCode: row.student_code,
        student_code: row.student_code,
        fullName: row.full_name,
        name: row.full_name,
        email: row.email,
        classCode: row.class_code,
        class_code: row.class_code,
        banReason: row.ban_reason || null,
        ban_reason: row.ban_reason || null,
    });
    const enrolled = rows.filter((row) => row.status === 'enrolled');
    return {
        eligible: enrolled.length,
        submitted: enrolled.filter((row) => Number(row.has_submitted) === 1).length,
        absentStudents: enrolled.filter((row) => Number(row.has_submitted) !== 1).map(toStudent),
        bannedStudents: rows.filter((row) => row.status === 'banned').map(toStudent),
    };
}

async function ensureTeacherReportQuiz(teacherId, quizId, connection = db) {
    await ensureFixedExamSetsSchema(connection);
    const [rows] = await connection.query(
        `SELECT q.id, q.title, q.status, q.course_id, q.class_id, q.scope, q.passing_score, q.duration,
                q.assessment_component_id,
                q.rubric_levels, q.parent_quiz_id,
                (SELECT pq.rubric_levels FROM quizzes pq WHERE pq.id = q.parent_quiz_id LIMIT 1) AS parent_rubric_levels,
                co.code AS course_code, co.name AS course_name,
                cc.class_code, cc.class_name,
                ac.name AS component_name, ac.weight AS component_weight
         FROM quizzes q
         LEFT JOIN courses co ON co.id = q.course_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.id = ? AND ${QUIZ_ACCESS_WHERE}
         LIMIT 1`,
        [quizId, ...quizAccessParams(teacherId)]
    );
    return rows[0] || null;
}

function violationLabel(level) {
    if (level === 'high') return 'Cao';
    if (level === 'medium') return 'Trung bình';
    if (level === 'low') return 'Thấp';
    return 'An toàn';
}

exports.getReports = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const reportWindow = resolveReportWindow({
            ...req.query,
            period: req.query.period || 'all',
        });
        const isAllTime = reportWindow.period === 'all';
        const currentBounds = isAllTime ? [] : [reportWindow.currentStart, reportWindow.currentEnd];
        const previousBounds = isAllTime ? [] : [reportWindow.previousStart, reportWindow.previousEnd];
        const attemptWindowSql = isAllTime
            ? ''
            : '\n                AND a.submitted_at >= ?\n                AND a.submitted_at < ?';
        const { course_id = 'all', class_id = 'all', semester_id = 'all', teacher_id = 'all' } = req.query;

        const extraConds = [];
        const extraParams = [];
        if (course_id && course_id !== 'all') {
            extraConds.push('q.course_id = ?');
            extraParams.push(Number(course_id));
        }
        if (class_id && class_id !== 'all') {
            extraConds.push('q.class_id = ?');
            extraParams.push(Number(class_id));
        }
        if (semester_id && semester_id !== 'all') {
            extraConds.push('COALESCE(q.semester_id, cc.semester_id) = ?');
            extraParams.push(Number(semester_id));
        }
        if (teacher_id && teacher_id !== 'all') {
            extraConds.push('COALESCE(cc.teacher_id, q.created_by) = ?');
            extraParams.push(Number(teacher_id));
        }
        const extraWhereSql = extraConds.length ? ` AND ${extraConds.join(' AND ')}` : '';

        await ensureFixedExamSetsSchema();
        const [rows] = await db.query(`
            SELECT q.id, q.title, q.status,
                   q.course_id, q.class_id, q.scope, q.exam_type, q.passing_score, q.duration,
                   q.rubric_levels,
                   MAX(co.code) AS course_code,
                   MAX(co.name) AS course_name,
                   MAX(cc.class_code) AS class_code,
                   MAX(cc.class_name) AS class_name,
                   MAX(COALESCE(q.semester_id, cc.semester_id)) AS semester_id,
                   MAX(sem.code) AS semester_code,
                   MAX(sem.name) AS semester_name,
                   MAX(CASE WHEN sem.is_active = TRUE THEN 1 ELSE 0 END) AS semester_is_active,
                   MAX(COALESCE(cc.teacher_id, q.created_by)) AS teacher_id,
                   MAX(t_owner.name) AS teacher_name,
                   MAX(ac.name) AS component_name,
                   MAX(ac.weight) AS component_weight,
                   MAX(CASE WHEN ac.is_final_exam = TRUE OR q.exam_type = 'final' THEN 1 ELSE 0 END) AS is_final_exam,
                   COALESCE(qs.show_explanation, TRUE) AS show_explanation,
                   COALESCE(qs.show_result_after, 'immediately') AS show_result_after,
                   CASE
                       WHEN COALESCE(qs.show_explanation, TRUE) = TRUE
                        AND (
                            COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                            OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
                        )
                       THEN TRUE ELSE FALSE
                   END AS results_released,
                   COUNT(a.id) AS total_attempts,
                   COUNT(DISTINCT a.user_id) AS unique_students,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts,
                   SUM(CASE WHEN a.id IS NOT NULL AND a.score >= 85 THEN 1 ELSE 0 END) AS tier_excellent,
                   SUM(CASE WHEN a.id IS NOT NULL AND a.score >= 70 AND a.score < 85 THEN 1 ELSE 0 END) AS tier_good,
                   SUM(CASE WHEN a.id IS NOT NULL AND a.score >= 50 AND a.score < 70 THEN 1 ELSE 0 END) AS tier_average,
                   SUM(CASE WHEN a.id IS NOT NULL AND a.score < 50 THEN 1 ELSE 0 END) AS tier_fail,
                   SUM(CASE WHEN es.violation_level = 'high' THEN 1 ELSE 0 END) AS high_violation_count,
                   (SELECT COUNT(*) FROM class_enrollments ce
                    JOIN course_classes rc ON rc.id = ce.class_id
                    WHERE ce.status = 'enrolled' AND ${QUIZ_ROSTER_CLASS_SQL}) AS eligible_students
            FROM quizzes q
            LEFT JOIN courses co ON co.id = q.course_id
            LEFT JOIN course_classes cc ON cc.id = q.class_id
            LEFT JOIN academic_semesters sem ON sem.id = COALESCE(q.semester_id, cc.semester_id)
            LEFT JOIN users t_owner ON t_owner.id = COALESCE(cc.teacher_id, q.created_by)
            LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id
                AND a.status = 'submitted'${attemptWindowSql}
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE ${QUIZ_ACCESS_WHERE}${extraWhereSql}
            GROUP BY q.id, qs.show_explanation, qs.show_result_after, qs.close_at
            ORDER BY q.created_at DESC
        `, [...currentBounds, ...quizAccessParams(teacherId), ...extraParams]);

        let trend = {};
        if (isAllTime) {
            const [allRows] = await db.query(`
                SELECT
                    COUNT(a.id) AS current_attempts,
                    COUNT(DISTINCT a.user_id) AS current_students,
                    COALESCE(ROUND(AVG(a.score), 1), 0) AS current_average_score,
                    SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS current_passed_attempts
                FROM quizzes q
                LEFT JOIN course_classes cc ON cc.id = q.class_id
                LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
                WHERE ${QUIZ_ACCESS_WHERE}${extraWhereSql}
            `, [...quizAccessParams(teacherId), ...extraParams]);
            trend = allRows[0] || {};
        } else {
            const [trendRows] = await db.query(`
                SELECT
                    COUNT(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.id END
                    ) AS current_attempts,
                    COUNT(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.id END
                    ) AS previous_attempts,
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.user_id END
                    ) AS current_students,
                    COUNT(DISTINCT CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.user_id END
                    ) AS previous_students,
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.score END
                    ), 1), 0) AS current_average_score,
                    COALESCE(ROUND(AVG(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                        THEN a.score END
                    ), 1), 0) AS previous_average_score,
                    SUM(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                         AND a.result = 'passed'
                        THEN 1 ELSE 0 END
                    ) AS current_passed_attempts,
                    SUM(CASE
                        WHEN a.submitted_at >= ? AND a.submitted_at < ?
                         AND a.result = 'passed'
                        THEN 1 ELSE 0 END
                    ) AS previous_passed_attempts
                FROM quizzes q
                LEFT JOIN course_classes cc ON cc.id = q.class_id
                LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
                WHERE ${QUIZ_ACCESS_WHERE}${extraWhereSql}
            `, [
                ...currentBounds,
                ...previousBounds,
                ...currentBounds,
                ...previousBounds,
                ...currentBounds,
                ...previousBounds,
                ...currentBounds,
                ...previousBounds,
                ...quizAccessParams(teacherId),
                ...extraParams,
            ]);
            trend = trendRows[0] || {};
        }

        const currentAttempts = Number(trend.current_attempts || 0);
        const previousAttempts = Number(trend.previous_attempts || 0);
        const currentPassRate = currentAttempts
            ? roundOneDecimal((Number(trend.current_passed_attempts || 0) / currentAttempts) * 100)
            : 0;
        const previousPassRate = previousAttempts
            ? roundOneDecimal((Number(trend.previous_passed_attempts || 0) / previousAttempts) * 100)
            : 0;

        let adminMeta = null;
        if (req.user?.role === 'admin') {
            const banConds = ["ce.status = 'banned'"];
            const banParams = [];
            if (course_id && course_id !== 'all') {
                banConds.push('cc.course_id = ?');
                banParams.push(Number(course_id));
            }
            if (class_id && class_id !== 'all') {
                banConds.push('cc.id = ?');
                banParams.push(Number(class_id));
            }
            if (semester_id && semester_id !== 'all') {
                banConds.push('cc.semester_id = ?');
                banParams.push(Number(semester_id));
            }
            if (teacher_id && teacher_id !== 'all') {
                banConds.push('cc.teacher_id = ?');
                banParams.push(Number(teacher_id));
            }
            const [banRows] = await db.query(
                `SELECT COUNT(*) AS banned_count
                 FROM class_enrollments ce
                 JOIN course_classes cc ON cc.id = ce.class_id
                 WHERE ${banConds.join(' AND ')}`,
                banParams
            );
            adminMeta = {
                bannedStudentsCount: Number(banRows[0]?.banned_count || 0),
            };
        }

        res.json({
            success: true,
            data: rows,
            summary: {
                adminMeta,
                trends: isAllTime
                    ? { studentsCount: 0, attemptsCount: 0, averageScore: 0, passRate: 0 }
                    : {
                        studentsCount: percentChange(trend.current_students, trend.previous_students),
                        attemptsCount: percentChange(currentAttempts, previousAttempts),
                        averageScore: pointChange(trend.current_average_score, trend.previous_average_score),
                        passRate: pointChange(currentPassRate, previousPassRate),
                    },
                trendLabels: {
                    studentsCount: reportWindow.comparisonLabel,
                    attemptsCount: reportWindow.comparisonLabel,
                    averageScore: reportWindow.comparisonLabel,
                    passRate: reportWindow.comparisonLabel,
                },
                range: reportWindow,
                currentMonth: {
                    studentsCount: Number(trend.current_students || 0),
                    attemptsCount: currentAttempts,
                    averageScore: Number(trend.current_average_score || 0),
                    passRate: currentPassRate,
                },
                previousMonth: {
                    studentsCount: Number(trend.previous_students || 0),
                    attemptsCount: previousAttempts,
                    averageScore: Number(trend.previous_average_score || 0),
                    passRate: previousPassRate,
                },
            },
        });
    } catch (error) { next(error); }
};

exports.exportReportsSummary = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const reportWindow = resolveReportWindow({
            ...req.query,
            period: req.query.period || 'all',
        });
        const isAllTime = reportWindow.period === 'all';
        const currentBounds = isAllTime ? [] : [reportWindow.currentStart, reportWindow.currentEnd];
        const attemptWindowSql = isAllTime
            ? ''
            : '\n                AND a.submitted_at >= ?\n                AND a.submitted_at < ?';
        const {
            course_id = 'all',
            class_id = 'all',
            semester_id = 'all',
            teacher_id = 'all',
            exam_type = 'all',
            status_filter = 'all',
            search = '',
        } = req.query;

        const extraConds = [];
        const extraParams = [];
        if (course_id && course_id !== 'all') {
            extraConds.push('q.course_id = ?');
            extraParams.push(Number(course_id));
        }
        if (class_id && class_id !== 'all') {
            extraConds.push('q.class_id = ?');
            extraParams.push(Number(class_id));
        }
        if (semester_id && semester_id !== 'all') {
            extraConds.push('COALESCE(q.semester_id, cc.semester_id) = ?');
            extraParams.push(Number(semester_id));
        }
        if (teacher_id && teacher_id !== 'all') {
            extraConds.push('COALESCE(cc.teacher_id, q.created_by) = ?');
            extraParams.push(Number(teacher_id));
        }
        const extraWhereSql = extraConds.length ? ` AND ${extraConds.join(' AND ')}` : '';

        await ensureFixedExamSetsSchema();
        const [rawRows] = await db.query(`
            SELECT q.id, q.title, q.status, q.exam_type,
                   MAX(co.code) AS course_code,
                   MAX(co.name) AS course_name,
                   MAX(cc.class_code) AS class_code,
                   MAX(sem.name) AS semester_name,
                   MAX(t_owner.name) AS teacher_name,
                   MAX(CASE WHEN ac.is_final_exam = TRUE OR q.exam_type = 'final' THEN 1 ELSE 0 END) AS is_final_exam,
                   CASE
                       WHEN COALESCE(qs.show_explanation, TRUE) = TRUE
                        AND (
                            COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                            OR (qs.show_result_after = 'after_close' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= NOW())
                        )
                       THEN TRUE ELSE FALSE
                   END AS results_released,
                   COUNT(a.id) AS total_attempts,
                   COUNT(DISTINCT a.user_id) AS unique_students,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts,
                   SUM(CASE WHEN es.violation_level = 'high' THEN 1 ELSE 0 END) AS high_violation_count,
                   (SELECT COUNT(*) FROM class_enrollments ce
                    JOIN course_classes rc ON rc.id = ce.class_id
                    WHERE ce.status = 'enrolled' AND ${QUIZ_ROSTER_CLASS_SQL}) AS eligible_students
            FROM quizzes q
            LEFT JOIN courses co ON co.id = q.course_id
            LEFT JOIN course_classes cc ON cc.id = q.class_id
            LEFT JOIN academic_semesters sem ON sem.id = COALESCE(q.semester_id, cc.semester_id)
            LEFT JOIN users t_owner ON t_owner.id = COALESCE(cc.teacher_id, q.created_by)
            LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id
                AND a.status = 'submitted'${attemptWindowSql}
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE ${QUIZ_ACCESS_WHERE}${extraWhereSql}
            GROUP BY q.id, qs.show_explanation, qs.show_result_after, qs.close_at
            ORDER BY q.created_at DESC
        `, [...currentBounds, ...quizAccessParams(teacherId), ...extraParams]);

        const normalizedSearch = String(search || '').trim().toLocaleLowerCase('vi');
        const rows = rawRows.filter((item) => {
            if (exam_type === 'final' && !(Number(item.is_final_exam || 0) === 1 || item.exam_type === 'final')) return false;
            if (exam_type === 'regular' && (Number(item.is_final_exam || 0) === 1 || item.exam_type === 'final')) return false;
            const isRel = item.results_released === true || item.results_released === 1 || item.results_released === '1';
            if (status_filter === 'published' && item.status !== 'published') return false;
            if (status_filter === 'released' && !isRel) return false;
            if (status_filter === 'unreleased' && (isRel || Number(item.total_attempts || 0) === 0)) return false;
            if (status_filter === 'violations' && Number(item.high_violation_count || 0) <= 0) return false;
            if (!normalizedSearch) return true;
            const hay = [item.title, item.course_code, item.course_name, item.class_code, item.teacher_name, item.semester_name]
                .filter(Boolean).join(' ').toLocaleLowerCase('vi');
            return hay.includes(normalizedSearch);
        });

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Hệ thống Quản lý Khảo thí';
        workbook.created = new Date();
        const ws = workbook.addWorksheet('Tổng hợp Khảo thí', {
            views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
        });

        const columns = [
            { header: 'STT', width: 6, align: 'center' },
            { header: 'Tên bài thi', width: 28, align: 'left' },
            { header: 'Mã HP', width: 12, align: 'center' },
            { header: 'Học phần', width: 26, align: 'left' },
            { header: 'Lớp HP', width: 11, align: 'center' },
            { header: 'Giảng viên', width: 22, align: 'left' },
            { header: 'Học kỳ', width: 22, align: 'center' },
            { header: 'Loại bài thi', width: 18, align: 'center' },
            { header: 'Trạng thái', width: 13, align: 'center' },
            { header: 'Công bố điểm', width: 15, align: 'center' },
            { header: 'SV dự thi', width: 11, align: 'center' },
            { header: 'Sĩ số đủ ĐK', width: 12, align: 'center' },
            { header: 'SV vắng thi', width: 12, align: 'center' },
            { header: 'Lượt nộp', width: 11, align: 'center' },
            { header: 'Điểm TB (/10)', width: 14, align: 'center', isScore10: true },
            { header: 'Tỷ lệ đạt (%)', width: 13, align: 'center' },
            { header: 'Cảnh báo cao', width: 14, align: 'center' },
        ];
        ws.columns = columns.map((c) => ({ width: c.width }));

        const thinBorder = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        ws.mergeCells(1, 1, 1, columns.length);
        ws.getCell(1, 1).value = 'BÁO CÁO TỔNG HỢP KẾT QUẢ KHẢO THÍ & ĐÁNH GIÁ HỌC PHẦN';
        ws.getCell(1, 1).font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF0F172A' } };
        ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(1).height = 28;

        ws.mergeCells(2, 1, 2, columns.length);
        ws.getCell(2, 1).value = `Phạm vi: ${reportWindow.label}  •  Tổng số ca thi: ${rows.length}  •  Xuất lúc: ${new Date().toLocaleString('vi-VN')}`;
        ws.getCell(2, 1).font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
        ws.getCell(2, 1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(2).height = 20;

        ws.getRow(3).height = 8;

        const headerRow = ws.getRow(4);
        headerRow.values = columns.map((c) => c.header);
        headerRow.height = 26;
        columns.forEach((_, idx) => {
            const cell = headerRow.getCell(idx + 1);
            cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.border = thinBorder;
        });

        let sumJoined = 0;
        let sumEligible = 0;
        let sumAbsent = 0;
        let sumAttempts = 0;
        let sumPassed = 0;
        let weightedScoreSum = 0;
        let sumHighViol = 0;

        rows.forEach((r, idx) => {
            const totalAttempts = Number(r.total_attempts || 0);
            const passed = Number(r.passed_attempts || 0);
            const passRate = totalAttempts > 0 ? Math.round((passed / totalAttempts) * 100) : 0;
            const joined = Number(r.unique_students || 0);
            const eligible = Number(r.eligible_students || 0);
            const absent = eligible > 0 ? Math.max(0, eligible - joined) : 0;
            const avg10 = Math.round((Number(r.average_score || 0) / 10) * 100) / 100;
            const highViol = Number(r.high_violation_count || 0);
            const isFinal = Number(r.is_final_exam || 0) === 1 || r.exam_type === 'final';
            const isReleased = r.results_released === true || r.results_released === 1 || r.results_released === '1';
            const statusText = r.status === 'published' ? 'Đang mở' : r.status === 'draft' ? 'Bản nháp' : 'Đã đóng';

            sumJoined += joined;
            sumEligible += eligible;
            sumAbsent += absent;
            sumAttempts += totalAttempts;
            sumPassed += passed;
            weightedScoreSum += Number(r.average_score || 0) * totalAttempts;
            sumHighViol += highViol;

            const excelRow = ws.getRow(5 + idx);
            excelRow.values = [
                idx + 1,
                r.title || '—',
                r.course_code || '—',
                r.course_name || '—',
                r.class_code || '—',
                r.teacher_name || '—',
                r.semester_name || '—',
                isFinal ? 'Thi kết thúc HP' : 'Kiểm tra quá trình',
                statusText,
                isReleased ? 'Đã công bố' : 'Chờ công bố',
                joined,
                eligible > 0 ? eligible : '—',
                eligible > 0 ? absent : '—',
                totalAttempts,
                avg10,
                `${passRate}%`,
                highViol,
            ];
            excelRow.height = 21;
            columns.forEach((colDef, cIdx) => {
                const cell = excelRow.getCell(cIdx + 1);
                cell.font = {
                    name: 'Arial',
                    size: 9.5,
                    bold: cIdx === 14 || (cIdx === 16 && highViol > 0),
                    color: {
                        argb: (cIdx === 16 && highViol > 0)
                            ? 'FFB91C1C'
                            : (cIdx === 12 && absent > 0)
                                ? 'FFB45309'
                                : 'FF1E293B',
                    },
                };
                cell.alignment = { horizontal: colDef.align, vertical: 'middle' };
                if (colDef.isScore10) cell.numFmt = '0.00';
                cell.border = thinBorder;
                if (idx % 2 === 1) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                }
            });
        });

        if (rows.length > 0) {
            const totalAvg10 = sumAttempts > 0 ? Math.round(((weightedScoreSum / sumAttempts) / 10) * 100) / 100 : 0;
            const totalPassRate = sumAttempts > 0 ? Math.round((sumPassed / sumAttempts) * 100) : 0;
            const sumRow = ws.getRow(5 + rows.length);
            sumRow.values = [
                '',
                `TỔNG CỘNG (${rows.length} ca thi)`,
                '', '', '', '', '', '', '', '',
                sumJoined,
                sumEligible > 0 ? sumEligible : '—',
                sumEligible > 0 ? sumAbsent : '—',
                sumAttempts,
                totalAvg10,
                `${totalPassRate}%`,
                sumHighViol,
            ];
            sumRow.height = 24;
            columns.forEach((colDef, cIdx) => {
                const cell = sumRow.getCell(cIdx + 1);
                cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
                cell.alignment = { horizontal: colDef.align, vertical: 'middle' };
                if (colDef.isScore10) cell.numFmt = '0.00';
                cell.border = thinBorder;
            });
        }

        ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: columns.length } };

        const fileName = `Bao_cao_tong_hop_khao_thi_${new Date().toISOString().slice(0, 10)}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) { next(error); }
};

exports.exportQuizReport = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.id);

        if (!quizId) {
            return res.status(400).json({ message: 'Mã bài thi không hợp lệ.' });
        }

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        }

        await ensureFixedExamSetsSchema();

        let cloReport = null;
        try {
            cloReport = await attainmentService.calculateQuizCloAttainment(quizId, teacherId);
        } catch (err) {
            console.warn('exportQuizReport: calculateQuizCloAttainment fallback:', err.message);
            cloReport = null;
        }

        const closList = (Array.isArray(cloReport?.clos) ? cloReport.clos : []).filter(
            (c) => Number(c.questionCount || 0) > 0
        );
        const rubricDistribution = Array.isArray(cloReport?.rubricDistribution) ? cloReport.rubricDistribution : [];
        const criteriaSummary = Array.isArray(cloReport?.criteriaSummary) ? cloReport.criteriaSummary : [];
        const examSetDistribution = Array.isArray(cloReport?.examSetDistribution) ? cloReport.examSetDistribution : [];
        const scoreStats = cloReport?.scoreStats || null;
        const cloStudentResults = Array.isArray(cloReport?.studentResults) ? cloReport.studentResults : [];
        const quizPassingScore = Number(quiz.passing_score ?? cloReport?.threshold ?? 50);

        const formatDurationLabel = (secondsVal) => {
            const totalSec = Math.max(0, Math.round(Number(secondsVal || 0)));
            if (!totalSec) return '0s';
            const mins = Math.floor(totalSec / 60);
            const secs = totalSec % 60;
            return mins > 0 ? `${mins}p ${secs}s` : `${secs}s`;
        };

        const findCloStudent = (row) => {
            if (!cloStudentResults.length) return null;
            const byAttempt = row.attempt_id
                ? cloStudentResults.find((s) => s.attemptId && String(s.attemptId) === String(row.attempt_id))
                : null;
            if (byAttempt) return byAttempt;
            return cloStudentResults.find(
                (s) =>
                    (row.user_id && String(s.userId) === String(row.user_id)) ||
                    (row.student_email && s.studentEmail === row.student_email) ||
                    (row.student_code && s.studentCode === row.student_code) ||
                    s.studentName === row.student_name
            ) || null;
        };

        const { evaluateRubricLevel } = require('../outcomes/clos.service');
        const { normalizeQuizRubricLevels } = require('../quizzes/quizzes.service');
        const effectiveQuizRubric = normalizeQuizRubricLevels(quiz.rubric_levels || quiz.parent_rubric_levels);
        const resolveDefaultRubricLabel = (rawPercent) => {
            const evaluated = evaluateRubricLevel(Number(rawPercent || 0), effectiveQuizRubric);
            if (evaluated?.label) return evaluated.label;
            const pct = Number(rawPercent || 0);
            if (pct >= 85) return 'Mức 4 - Giỏi / Xuất sắc';
            if (pct >= 70) return 'Mức 3 - Khá / Đạt chuẩn';
            if (pct >= 50) return 'Mức 2 - Đạt yêu cầu';
            return 'Mức 1 - Chưa đạt';
        };

        const [attemptRows] = await db.query(
            `SELECT a.id AS attempt_id,
                    a.user_id,
                    u.name AS student_name,
                    u.email AS student_email,
                    u.status AS student_status,
                    COALESCE(
                        u.student_code,
                        (SELECT ce.student_code
                         FROM class_enrollments ce
                         WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                           AND ce.student_code IS NOT NULL
                         ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                         LIMIT 1)
                    ) AS student_code,
                    COALESCE(
                        u.cohort_class,
                        (SELECT ce.cohort_class
                         FROM class_enrollments ce
                         WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                           AND ce.cohort_class IS NOT NULL
                         ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                         LIMIT 1)
                    ) AS cohort_class,
                    acs.exam_set_code,
                    a.score,
                    a.correct_answers,
                    a.total_questions,
                    a.time_taken_seconds,
                    a.result,
                    a.submitted_at,
                    COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                    COALESCE(es.copy_count, 0) AS copy_count,
                    COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                    COALESCE(es.right_click_count, 0) AS right_click_count,
                    COALESCE(es.presence_gap_seconds, 0) AS presence_gap_seconds,
                    COALESCE(es.concurrent_session_count, 0) AS concurrent_session_count,
                    COALESCE(es.violation_level, 'none') AS violation_level
             FROM quiz_attempts a
             JOIN users u ON u.id = a.user_id
             LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             LEFT JOIN exam_sessions es ON es.attempt_id = a.id
             WHERE a.quiz_id = ? AND a.status = 'submitted'
             ORDER BY a.submitted_at DESC, a.id DESC`,
            [quiz.class_id || 0, quiz.class_id || 0, quizId]
        );

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Academic Examination Platform';
        workbook.created = new Date();

        const ws = workbook.addWorksheet('Bảng điểm bài thi', {
            views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
        });

        const navyHeaderFill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0F172A' },
        };
        const zebraFill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
        };
        const summaryRowFill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEFF6FF' },
        };
        const thinBorder = {
            top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };

        const hasMultiCriteriaExcel = criteriaSummary.length >= 2;
        const columns = [
            { header: 'STT', width: 7, align: 'center' },
            { header: 'MSSV', width: 15, align: 'center' },
            { header: 'Họ và tên sinh viên', width: 26, align: 'left' },
            { header: 'Email', width: 28, align: 'left' },
            { header: 'Lớp học phần', width: 15, align: 'center' },
            { header: 'Mã đề', width: 11, align: 'center' },
            { header: 'Số câu đúng', width: 13, align: 'center' },
            { header: 'Điểm hệ 10', width: 13, align: 'center', isScore10: true },
            { header: 'Xếp loại Rubric', width: 23, align: 'center' },
            ...(hasMultiCriteriaExcel
                ? criteriaSummary.map((crit) => ({
                    header: `${crit.code} (${Number(crit.weight || 0).toFixed(0)}%)`,
                    width: 18,
                    align: 'center',
                    criterionId: crit.id,
                    criterionCode: crit.code,
                }))
                : []),
            ...closList.map((clo) => ({
                header: `${clo.code} (/10)`,
                width: 13,
                align: 'center',
                isCloScale10: true,
                cloCode: clo.code,
            })),
            { header: 'Kết quả', width: 13, align: 'center', isResult: true },
            { header: 'Thời gian làm', width: 14, align: 'center' },
            { header: 'Thời điểm nộp bài', width: 20, align: 'center' },
        ];

        const lastColLetter = ws.getColumn(columns.length).letter;

        ws.mergeCells(`A1:${lastColLetter}1`);
        ws.getCell('A1').value = `BẢNG ĐIỂM BÀI THI: ${String(quiz.title || '').toUpperCase()}`;
        ws.getCell('A1').font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF0F172A' } };
        ws.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(1).height = 30;

        const courseInfo = quiz.course_code ? `${quiz.course_code} — ${quiz.course_name}` : 'Chưa gán học phần';
        const classInfo = quiz.class_code ? `${quiz.class_code}${quiz.class_name ? ` (${quiz.class_name})` : ''}` : 'Đề chung / Tất cả lớp';
        const componentInfo = quiz.component_name
            ? `   |   Thành phần: ${quiz.component_name}${quiz.component_weight != null ? ` (${Number(quiz.component_weight)}% HP)` : ''}`
            : '';
        const passedTotal = attemptRows.filter((r) => r.result === 'passed').length;
        const passRatePct = attemptRows.length > 0 ? Math.round((passedTotal / attemptRows.length) * 100) : 0;
        const avgScale10Num = attemptRows.length
            ? Math.round((attemptRows.reduce((s, r) => s + Number(r.score || 0), 0) / attemptRows.length / 10) * 100) / 100
            : 0;
        const statsMetaText = scoreStats
            ? `Điểm TB: ${Number(scoreStats.mean10).toFixed(2)}/10   |   Trung vị: ${Number(scoreStats.median10).toFixed(2)}   |   SD: ${Number(scoreStats.sd10).toFixed(2)}   |   Min–Max: ${Number(scoreStats.min10).toFixed(1)}–${Number(scoreStats.max10).toFixed(1)}đ`
            : `Điểm TB hệ 10: ${avgScale10Num.toFixed(2)}/10`;

        ws.mergeCells(`A2:${lastColLetter}2`);
        ws.getCell('A2').value = `Học phần: ${courseInfo}   |   Lớp học phần: ${classInfo}${componentInfo}`;
        ws.getCell('A2').font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
        ws.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(2).height = 20;

        ws.mergeCells(`A3:${lastColLetter}3`);
        ws.getCell('A3').value = `Tổng bài nộp: ${attemptRows.length}   |   Tỷ lệ đạt: ${passRatePct}% (${passedTotal}/${attemptRows.length})   |   ${statsMetaText}   |   Xuất lúc: ${new Date().toLocaleString('vi-VN')}`;
        ws.getCell('A3').font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
        ws.getCell('A3').alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(3).height = 20;

        ws.getRow(4).height = 8;

        columns.forEach((col, idx) => {
            ws.getColumn(idx + 1).width = col.width;
        });

        const headerRow = ws.getRow(5);
        headerRow.values = columns.map((c) => c.header);
        headerRow.height = 28;
        columns.forEach((_, idx) => {
            const cell = headerRow.getCell(idx + 1);
            cell.fill = navyHeaderFill;
            cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.border = thinBorder;
        });

        const normalizedSecurityLevels = new Map();

        attemptRows.forEach((attempt, idx) => {
            const row = ws.getRow(6 + idx);
            const rawPercent = Number(attempt.score || 0);
            const scale10 = Math.round((rawPercent / 10) * 100) / 100;
            const submittedAtStr = attempt.submitted_at
                ? new Date(attempt.submitted_at).toLocaleString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                    hour12: false,
                })
                : '';
            const matchedClo = findCloStudent(attempt);
            const rubricLabel = matchedClo?.rubricEvaluation?.label || resolveDefaultRubricLabel(rawPercent);

            const normalizedLevel = calculateViolationLevel({
                tab_switch_count: attempt.tab_switch_count,
                copy_count: attempt.copy_count,
                right_click_count: attempt.right_click_count,
                fullscreen_exits: attempt.fullscreen_exits,
                presence_gap_seconds: attempt.presence_gap_seconds,
                concurrent_session_count: attempt.concurrent_session_count,
            });
            normalizedSecurityLevels.set(attempt.attempt_id, normalizedLevel);

            const criteriaCellValues = hasMultiCriteriaExcel
                ? criteriaSummary.map((crit) => {
                    const matchedCrit = matchedClo?.rubricCriteriaEvaluation?.criteria?.find(
                        (c) => c.id === crit.id || c.code === crit.code
                    );
                    if (!matchedCrit || !matchedCrit.isAssessed || matchedCrit.scorePercent == null) return '—';
                    const lvl = matchedCrit.level || matchedCrit.evaluatedLevel;
                    return `${Number(matchedCrit.scorePercent).toFixed(1)}%${lvl?.level ? ` (M${lvl.level})` : ''}`;
                })
                : [];

            const cloCellValues = closList.map((clo) => {
                const sc = matchedClo?.clos ? matchedClo.clos[clo.code] : null;
                if (!sc || sc.unassessed) return '—';
                return Math.round((Number(sc.percent || 0) / 10) * 100) / 100;
            });

            row.values = [
                idx + 1,
                attempt.student_code || '—',
                attempt.student_name || '',
                attempt.student_email || '',
                quiz.class_code || attempt.cohort_class || '—',
                attempt.exam_set_code || '—',
                `${Number(attempt.correct_answers || 0)}/${Number(attempt.total_questions || 0)}`,
                scale10,
                rubricLabel,
                ...criteriaCellValues,
                ...cloCellValues,
                attempt.result === 'passed' ? 'Đạt' : 'Chưa đạt',
                formatDurationLabel(attempt.time_taken_seconds),
                submittedAtStr,
            ];
            row.height = 22;
            const useZebra = idx % 2 === 1;
            columns.forEach((colDef, colIdx) => {
                const cell = row.getCell(colIdx + 1);
                if (useZebra) cell.fill = zebraFill;
                cell.font = {
                    name: 'Arial',
                    size: 10,
                    bold: Boolean(colDef.isScore10 || colDef.isResult),
                    color: colDef.isResult
                        ? { argb: attempt.result === 'passed' ? 'FF059669' : 'FFDC2626' }
                        : { argb: 'FF0F172A' },
                };
                cell.alignment = {
                    horizontal: colDef.align || 'center',
                    vertical: 'middle',
                };
                if ((colDef.isScore10 || colDef.isCloScale10) && typeof cell.value === 'number') {
                    cell.numFmt = '0.00';
                }
                cell.border = thinBorder;
            });
        });

        // Dòng Tổng hợp / Trung bình cuối bảng điểm
        if (attemptRows.length > 0) {
            const sumRow = ws.getRow(6 + attemptRows.length);
            const criteriaAvgValues = hasMultiCriteriaExcel
                ? criteriaSummary.map((c) => (c.averagePercent != null ? `${Number(c.averagePercent).toFixed(1)}%` : '—'))
                : [];
            const cloAvgValues = closList.map((c) => (
                Number(c.questionCount || 0) > 0
                    ? Math.round((Number(c.averageAttainment || 0) / 10) * 100) / 100
                    : '—'
            ));
            const avgTimeSec = Math.round(
                attemptRows.reduce((s, r) => s + Number(r.time_taken_seconds || 0), 0) / attemptRows.length
            );

            sumRow.values = [
                '',
                '',
                `TỔNG HỢP / TRUNG BÌNH (${attemptRows.length} SV)`,
                '',
                '',
                '',
                '',
                avgScale10Num,
                resolveDefaultRubricLabel(avgScale10Num * 10),
                ...criteriaAvgValues,
                ...cloAvgValues,
                `Đạt ${passRatePct}%`,
                formatDurationLabel(avgTimeSec),
                '',
            ];
            sumRow.height = 24;
            columns.forEach((colDef, colIdx) => {
                const cell = sumRow.getCell(colIdx + 1);
                cell.fill = summaryRowFill;
                cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
                cell.alignment = { horizontal: colDef.align || 'center', vertical: 'middle' };
                if ((colDef.isScore10 || colDef.isCloScale10) && typeof cell.value === 'number') {
                    cell.numFmt = '0.00';
                }
                cell.border = thinBorder;
            });
        }

        // Bổ sung danh sách SV Vắng thi & Bị cấm thi + Phần chữ ký xác nhận biên bản phòng thi
        const totalCols = columns.length;
        const rosterForExcel = await loadQuizRoster(quizId);
        let nextSheet1Row = 6 + attemptRows.length + (attemptRows.length > 0 ? 1 : 0);
        const nonSubmittedRows = [
            ...(rosterForExcel.absentStudents || []).map((s) => ({ ...s, statusLabel: 'Vắng thi', reasonNote: 'Không tham dự ca thi' })),
            ...(rosterForExcel.bannedStudents || []).map((s) => ({
                ...s,
                statusLabel: 'Bị cấm thi',
                reasonNote: s.banReason ? `Cấm thi: ${s.banReason}` : 'Bị cấm thi theo danh sách lớp',
            })),
        ];
        if (nonSubmittedRows.length > 0) {
            nextSheet1Row += 1;
            const nonSubTitleRow = ws.getRow(nextSheet1Row);
            ws.mergeCells(nextSheet1Row, 1, nextSheet1Row, totalCols);
            nonSubTitleRow.getCell(1).value = `DANH SÁCH SINH VIÊN VẮNG THI / BỊ CẤM THI (${nonSubmittedRows.length} SV)`;
            nonSubTitleRow.getCell(1).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF991B1B' } };
            nonSubTitleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
            nonSubTitleRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };
            nonSubTitleRow.height = 22;
            nextSheet1Row += 1;

            nonSubmittedRows.forEach((studentItem, nsIdx) => {
                const nsRow = ws.getRow(nextSheet1Row);
                const emptyCriteria = hasMultiCriteriaExcel ? criteriaSummary.map(() => '—') : [];
                const emptyClos = closList.map(() => '—');
                nsRow.values = [
                    nsIdx + 1,
                    studentItem.studentCode || '—',
                    studentItem.fullName || '—',
                    studentItem.email || '—',
                    studentItem.classCode || quiz.class_code || '—',
                    '—',
                    '—',
                    '—',
                    '—',
                    ...emptyCriteria,
                    ...emptyClos,
                    studentItem.statusLabel,
                    '—',
                    studentItem.reasonNote,
                ];
                nsRow.height = 20;
                columns.forEach((colDef, colIdx) => {
                    const cell = nsRow.getCell(colIdx + 1);
                    cell.font = {
                        name: 'Arial',
                        size: 9.5,
                        bold: colDef.isResult,
                        color: { argb: colDef.isResult ? 'FFB91C1C' : 'FF475569' },
                    };
                    cell.alignment = { horizontal: colDef.align || 'center', vertical: 'middle' };
                    cell.border = thinBorder;
                });
                nextSheet1Row += 1;
            });
        }

        // Chân ký xác nhận biên bản phòng thi
        nextSheet1Row += 2;
        const sigCol1End = Math.max(2, Math.floor(totalCols / 3));
        const sigCol2End = Math.max(sigCol1End + 1, Math.floor((totalCols * 2) / 3));
        ws.mergeCells(nextSheet1Row, 1, nextSheet1Row, sigCol1End);
        ws.getCell(nextSheet1Row, 1).value = 'NGƯỜI LẬP BẢNG';
        ws.getCell(nextSheet1Row, 1).font = { name: 'Arial', size: 10, bold: true };
        ws.getCell(nextSheet1Row, 1).alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells(nextSheet1Row, sigCol1End + 1, nextSheet1Row, sigCol2End);
        ws.getCell(nextSheet1Row, sigCol1End + 1).value = 'GIẢNG VIÊN PHỤ TRÁCH';
        ws.getCell(nextSheet1Row, sigCol1End + 1).font = { name: 'Arial', size: 10, bold: true };
        ws.getCell(nextSheet1Row, sigCol1End + 1).alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells(nextSheet1Row, sigCol2End + 1, nextSheet1Row, totalCols);
        ws.getCell(nextSheet1Row, sigCol2End + 1).value = 'TRƯỞNG KHOA / BỘ MÔN';
        ws.getCell(nextSheet1Row, sigCol2End + 1).font = { name: 'Arial', size: 10, bold: true };
        ws.getCell(nextSheet1Row, sigCol2End + 1).alignment = { horizontal: 'center', vertical: 'middle' };

        const signHintRow = nextSheet1Row + 1;
        ws.mergeCells(signHintRow, 1, signHintRow, sigCol1End);
        ws.getCell(signHintRow, 1).value = '(Ký và ghi rõ họ tên)';
        ws.getCell(signHintRow, 1).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF64748B' } };
        ws.getCell(signHintRow, 1).alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells(signHintRow, sigCol1End + 1, signHintRow, sigCol2End);
        ws.getCell(signHintRow, sigCol1End + 1).value = '(Ký và ghi rõ họ tên)';
        ws.getCell(signHintRow, sigCol1End + 1).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF64748B' } };
        ws.getCell(signHintRow, sigCol1End + 1).alignment = { horizontal: 'center', vertical: 'middle' };

        ws.mergeCells(signHintRow, sigCol2End + 1, signHintRow, totalCols);
        ws.getCell(signHintRow, sigCol2End + 1).value = '(Ký, ghi rõ họ tên và đóng dấu)';
        ws.getCell(signHintRow, sigCol2End + 1).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF64748B' } };
        ws.getCell(signHintRow, sigCol2End + 1).alignment = { horizontal: 'center', vertical: 'middle' };

        // Sheet 2: Tổng hợp Rubric, Tiêu chí, CLO & Mã đề
        if (closList.length > 0 || rubricDistribution.length > 0 || criteriaSummary.length > 0 || examSetDistribution.length > 0) {
            const ws2 = workbook.addWorksheet('Tổng hợp Rubric & CLO', {
                views: [{ state: 'normal', showGridLines: true }],
            });

            ws2.columns = [
                { width: 16 },
                { width: 42 },
                { width: 16 },
                { width: 18 },
                { width: 18 },
                { width: 18 },
                { width: 22 },
            ];

            ws2.mergeCells('A1:G1');
            ws2.getCell('A1').value = `TỔNG HỢP PHỔ RUBRIC, CHUẨN ĐẦU RA (CLO) & MÃ ĐỀ: ${String(quiz.title || '').toUpperCase()}`;
            ws2.getCell('A1').font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF0F172A' } };
            ws2.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
            ws2.getRow(1).height = 28;

            ws2.mergeCells('A2:G2');
            ws2.getCell('A2').value = `Học phần: ${courseInfo}${componentInfo}   |   Chỉ tiêu lớp τ ≥ ${cloReport?.target ?? 70}%   |   Ngưỡng đạt cá nhân θ ≥ ${cloReport?.threshold ?? 50}%`;
            ws2.getCell('A2').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
            ws2.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
            ws2.getRow(2).height = 20;

            let currentRow = 4;
            let sectionNo = 1;
            const roman = ['I', 'II', 'III', 'IV'];

            if (rubricDistribution.length > 0) {
                ws2.mergeCells(`A${currentRow}:G${currentRow}`);
                ws2.getCell(`A${currentRow}`).value = `${roman[sectionNo - 1]}. PHỔ PHÂN LOẠI NĂNG LỰC THEO THANG RUBRIC BÀI THI (4 MỨC)`;
                ws2.getCell(`A${currentRow}`).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
                ws2.getRow(currentRow).height = 22;
                sectionNo += 1;
                currentRow += 1;

                const rubricHeaders = ['Mức Rubric', 'Tên mức đánh giá', 'Khoảng điểm (/10)', 'Số lượng SV', 'Tỷ lệ (%)', 'Mô tả tiêu chí đạt được', 'Trạng thái'];
                const rHead = ws2.getRow(currentRow);
                rHead.values = rubricHeaders;
                rHead.height = 24;
                rubricHeaders.forEach((_, i) => {
                    const c = rHead.getCell(i + 1);
                    c.fill = navyHeaderFill;
                    c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.alignment = { horizontal: 'center', vertical: 'middle' };
                    c.border = thinBorder;
                });
                currentRow += 1;

                rubricDistribution.forEach((lvl) => {
                    const min10 = ((Number(lvl.min_percent) || 0) / 10).toFixed(1);
                    const max10 = ((Number(lvl.max_percent) || 0) / 10).toFixed(1);
                    const rRow = ws2.getRow(currentRow);
                    rRow.values = [
                        `Mức ${lvl.level}`,
                        lvl.label || `Mức ${lvl.level}`,
                        `${min10} – ${max10} đ`,
                        Number(lvl.student_count || 0),
                        `${Number(lvl.rate_percent || 0)}%`,
                        lvl.description || '—',
                        Number(lvl.min_percent || 0) >= quizPassingScore ? 'Đạt ngưỡng bài thi' : 'Chưa đạt ngưỡng',
                    ];
                    rRow.height = 22;
                    for (let i = 1; i <= 7; i += 1) {
                        const c = rRow.getCell(i);
                        c.font = { name: 'Arial', size: 9.5 };
                        c.alignment = { horizontal: i === 2 || i === 6 ? 'left' : 'center', vertical: 'middle', wrapText: true };
                        c.border = thinBorder;
                    }
                    currentRow += 1;
                });
                currentRow += 1;
            }

            if (criteriaSummary.length > 0) {
                ws2.mergeCells(`A${currentRow}:G${currentRow}`);
                ws2.getCell(`A${currentRow}`).value = `${roman[sectionNo - 1]}. PHÂN TÍCH RUBRIC THEO TỪNG TIÊU CHÍ (${criteriaSummary.length} TIÊU CHÍ)`;
                ws2.getCell(`A${currentRow}`).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
                ws2.getRow(currentRow).height = 22;
                sectionNo += 1;
                currentRow += 1;

                const critHeaders = ['Mã TC', 'Tên tiêu chí & CLO gắn kết', 'Trọng số (%)', 'Đạt TB (%)', 'M1 / M2 (SV)', 'M3 / M4 (SV)', 'Số bài đánh giá'];
                const crHead = ws2.getRow(currentRow);
                crHead.values = critHeaders;
                crHead.height = 24;
                critHeaders.forEach((_, i) => {
                    const c = crHead.getCell(i + 1);
                    c.fill = navyHeaderFill;
                    c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.alignment = { horizontal: 'center', vertical: 'middle' };
                    c.border = thinBorder;
                });
                currentRow += 1;

                criteriaSummary.forEach((crit) => {
                    const dist = Array.isArray(crit.distribution) ? crit.distribution : [];
                    const m = (lv) => Number(dist.find((d) => Number(d.level) === lv)?.student_count || 0);
                    const crRow = ws2.getRow(currentRow);
                    crRow.values = [
                        crit.code,
                        `${crit.title}${crit.cloCode ? ` (${crit.cloCode})` : ''}`,
                        `${Number(crit.weight || 0).toFixed(0)}%`,
                        crit.averagePercent != null ? `${Number(crit.averagePercent).toFixed(1)}%` : '—',
                        `M1: ${m(1)} · M2: ${m(2)}`,
                        `M3: ${m(3)} · M4: ${m(4)}`,
                        Number(crit.assessedCount || 0),
                    ];
                    crRow.height = 22;
                    for (let i = 1; i <= 7; i += 1) {
                        const c = crRow.getCell(i);
                        c.font = { name: 'Arial', size: 9.5, bold: i === 1 || i === 4 };
                        c.alignment = { horizontal: i === 2 ? 'left' : 'center', vertical: 'middle', wrapText: true };
                        c.border = thinBorder;
                    }
                    currentRow += 1;
                });
                currentRow += 1;
            }

            if (closList.length > 0) {
                ws2.mergeCells(`A${currentRow}:G${currentRow}`);
                ws2.getCell(`A${currentRow}`).value = `${roman[sectionNo - 1]}. KẾT QUẢ ĐO LƯỜNG CHUẨN ĐẦU RA HỌC PHẦN (CLO) TRONG ĐỀ THI`;
                ws2.getCell(`A${currentRow}`).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
                ws2.getRow(currentRow).height = 22;
                sectionNo += 1;
                currentRow += 1;

                const cloHeaders = ['Mã CLO', 'Mô tả chuẩn đầu ra học phần', 'Số câu hỏi', 'Độ thành thạo TB', 'Số SV đạt (≥ θ)', 'Tỷ lệ đạt R (%)', 'Kết luận (so với τ)'];
                const cHead = ws2.getRow(currentRow);
                cHead.values = cloHeaders;
                cHead.height = 24;
                cloHeaders.forEach((_, i) => {
                    const c = cHead.getCell(i + 1);
                    c.fill = navyHeaderFill;
                    c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.alignment = { horizontal: 'center', vertical: 'middle' };
                    c.border = thinBorder;
                });
                currentRow += 1;

                closList.forEach((clo) => {
                    const cRow = ws2.getRow(currentRow);
                    const statusLabel = Number(clo.questionCount || 0) === 0
                        ? 'Không gắn câu hỏi'
                        : clo.isMet
                            ? 'Đạt chỉ tiêu'
                            : 'Chưa đạt chỉ tiêu';
                    cRow.values = [
                        clo.code,
                        clo.description || '',
                        `${Number(clo.questionCount || 0)} câu`,
                        `${Number(clo.averageAttainment || 0)}%`,
                        `${Number(clo.passCount || 0)}/${Number(clo.totalStudents || 0)}`,
                        `${Number(clo.passRate || 0)}%`,
                        statusLabel,
                    ];
                    cRow.height = 22;
                    for (let i = 1; i <= 7; i += 1) {
                        const c = cRow.getCell(i);
                        c.font = {
                            name: 'Arial',
                            size: 9.5,
                            bold: i === 1 || i === 6 || i === 7,
                            color: i === 7
                                ? { argb: clo.isMet ? 'FF059669' : 'FFDC2626' }
                                : { argb: 'FF0F172A' },
                        };
                        c.alignment = { horizontal: i === 2 ? 'left' : 'center', vertical: 'middle', wrapText: true };
                        c.border = thinBorder;
                    }
                    currentRow += 1;
                });
                currentRow += 1;
            }

            if (examSetDistribution.length > 0) {
                ws2.mergeCells(`A${currentRow}:G${currentRow}`);
                ws2.getCell(`A${currentRow}`).value = `${roman[sectionNo - 1] || 'IV'}. PHÂN BỔ & ĐỐI SÁNH ĐỘ ĐỒNG ĐỀU MÃ ĐỀ THI (${examSetDistribution.length} MÃ ĐỀ)`;
                ws2.getCell(`A${currentRow}`).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
                ws2.getRow(currentRow).height = 22;
                currentRow += 1;

                const setHeaders = ['Mã đề', 'Phạm vi phân bổ', 'Số SV thi', 'Tỷ lệ (%)', 'Điểm TB (/10)', 'Độ lệch chuẩn (SD)', 'Tỷ lệ đạt (%)'];
                const sHead = ws2.getRow(currentRow);
                sHead.values = setHeaders;
                sHead.height = 24;
                setHeaders.forEach((_, i) => {
                    const c = sHead.getCell(i + 1);
                    c.fill = navyHeaderFill;
                    c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.alignment = { horizontal: 'center', vertical: 'middle' };
                    c.border = thinBorder;
                });
                currentRow += 1;

                examSetDistribution.forEach((setItem) => {
                    const sRow = ws2.getRow(currentRow);
                    sRow.values = [
                        setItem.setCode || setItem.code,
                        'Bộ đề cố định chia đều tự động',
                        Number(setItem.count ?? 0),
                        `${Number(setItem.percent ?? 0)}%`,
                        setItem.averageScore10 != null ? Number(setItem.averageScore10) : '—',
                        setItem.sd10 != null ? Number(setItem.sd10) : '—',
                        setItem.passRate != null ? `${Number(setItem.passRate)}%` : '—',
                    ];
                    sRow.height = 22;
                    for (let i = 1; i <= 7; i += 1) {
                        const c = sRow.getCell(i);
                        c.font = { name: 'Arial', size: 9.5, bold: i === 1 || i === 5 };
                        c.alignment = { horizontal: i === 2 ? 'left' : 'center', vertical: 'middle' };
                        if ((i === 5 || i === 6) && typeof c.value === 'number') {
                            c.numFmt = '0.00';
                        }
                        c.border = thinBorder;
                    }
                    currentRow += 1;
                });
            }
        }

        // Sheet 3: Giám sát phòng thi (chỉ giữ hành vi trọng yếu: rời tab, thoát toàn màn hình, mất kết nối, đa thiết bị)
        const ws3 = workbook.addWorksheet('Giám sát phòng thi', {
            views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
        });
        const secCols = [
            { header: 'STT', width: 7 },
            { header: 'MSSV', width: 15 },
            { header: 'Họ và tên', width: 26 },
            { header: 'Mã đề', width: 12 },
            { header: 'Rời tab', width: 11 },
            { header: 'Thoát toàn màn hình', width: 19 },
            { header: 'Mất kết nối (giây)', width: 17 },
            { header: 'Thiết bị đồng thời', width: 17 },
            { header: 'Mức cảnh báo', width: 15 },
            { header: 'Thời điểm nộp bài', width: 20 },
        ];
        secCols.forEach((c, idx) => { ws3.getColumn(idx + 1).width = c.width; });
        ws3.mergeCells('A1:J1');
        ws3.getCell('A1').value = `BÁO CÁO GIÁM SÁT PHÒNG THI: ${String(quiz.title || '').toUpperCase()}`;
        ws3.getCell('A1').font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF0F172A' } };
        ws3.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
        ws3.getRow(1).height = 28;
        ws3.mergeCells('A2:J2');
        ws3.getCell('A2').value = `Học phần: ${courseInfo}   |   Tổng lượt nộp: ${attemptRows.length}   |   Chỉ tổng hợp các hành vi trọng yếu đáng lưu tâm`;
        ws3.getCell('A2').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
        ws3.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
        ws3.getRow(2).height = 20;

        const secHeaderRow = ws3.getRow(4);
        secHeaderRow.values = secCols.map((c) => c.header);
        secHeaderRow.height = 26;
        secCols.forEach((_, idx) => {
            const cell = secHeaderRow.getCell(idx + 1);
            cell.fill = navyHeaderFill;
            cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.border = thinBorder;
        });

        attemptRows.forEach((attempt, idx) => {
            const r = ws3.getRow(5 + idx);
            const submittedAtStr = attempt.submitted_at
                ? new Date(attempt.submitted_at).toLocaleString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                    hour12: false,
                })
                : '';
            const level = normalizedSecurityLevels.get(attempt.attempt_id) || 'none';
            r.values = [
                idx + 1,
                attempt.student_code || '—',
                attempt.student_name || '',
                attempt.exam_set_code || '—',
                Number(attempt.tab_switch_count || 0),
                Number(attempt.fullscreen_exits || 0),
                Number(attempt.presence_gap_seconds || 0),
                Number(attempt.concurrent_session_count || 0),
                level === 'none' ? 'Không có' : violationLabel(level),
                submittedAtStr,
            ];
            r.height = 21;
            const useZebra = idx % 2 === 1;
            for (let i = 1; i <= 10; i += 1) {
                const cell = r.getCell(i);
                if (useZebra) cell.fill = zebraFill;
                cell.font = {
                    name: 'Arial',
                    size: 9.5,
                    bold: i === 9 && level !== 'none',
                    color: i === 9 && level === 'high'
                        ? { argb: 'FFDC2626' }
                        : i === 9 && level === 'medium'
                            ? { argb: 'FFD97706' }
                            : { argb: 'FF0F172A' },
                };
                cell.alignment = { horizontal: i === 3 ? 'left' : 'center', vertical: 'middle' };
                cell.border = thinBorder;
            }
        });

        const safeCode = String(quiz.class_code || quiz.course_code || `quiz_${quizId}`).replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Bang_diem_${safeCode}_bai_${quizId}.xlsx`;

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        await workbook.xlsx.write(res);
        return res.end();
    } catch (error) {
        return next(error);
    }
};

exports.getQuizAttempts = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
        const offset = (page - 1) * limit;

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await ensureFixedExamSetsSchema();

        const [[attempts], [countRows], [versionRows]] = await Promise.all([
            db.query(`
            SELECT a.id, a.user_id, u.name, u.email,
                   COALESCE(
                       u.student_code,
                       (SELECT ce.student_code
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.student_code IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS student_code,
                   COALESCE(
                       u.cohort_class,
                       (SELECT ce.cohort_class
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.cohort_class IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS cohort_class,
                   acs.exam_set_code,
                   a.score, a.correct_answers, a.total_questions,
                   a.time_taken_seconds, a.result, a.submitted_at, a.quiz_version,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.presence_gap_seconds, 0) AS presence_gap_seconds,
                   COALESCE(es.concurrent_session_count, 0) AS concurrent_session_count,
                   es.last_heartbeat_at,
                   CASE
                       WHEN COALESCE(acs.anti_cheat_enabled, FALSE) = TRUE
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, FALSE) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status = 'submitted'
            ORDER BY a.submitted_at DESC
            LIMIT ? OFFSET ?
        `, [quiz.class_id || 0, quiz.class_id || 0, quizId, limit, offset]),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quiz_attempts
                 WHERE quiz_id = ? AND status = 'submitted'`,
                [quizId]
            ),
            db.query(
                `SELECT quiz_version AS version, COUNT(*) AS "attemptCount"
                 FROM quiz_attempts
                 WHERE quiz_id = ? AND status = 'submitted'
                 GROUP BY quiz_version
                 ORDER BY quiz_version DESC`,
                [quizId]
            ),
        ]);
        const total = Number(countRows[0]?.total || 0);
        const roster = page === 1 ? await loadQuizRoster(quizId) : null;
        res.json({
            success: true,
            roster,
            data: attempts.map((item) => {
                const tabSwitchCount = Number(item.tab_switch_count || 0);
                const copyCount = Number(item.copy_count || 0);
                const fullscreenExits = Number(item.fullscreen_exits || 0);
                const presenceGapSeconds = Number(item.presence_gap_seconds || 0);
                const currentPresenceGapSeconds = Number(item.current_presence_gap_seconds || 0);
                const concurrentSessionCount = Number(item.concurrent_session_count || 0);
                const computedLevel = calculateViolationLevel({
                    tabSwitchCount,
                    copyCount,
                    fullscreenExits,
                    presenceGapSeconds: presenceGapSeconds + currentPresenceGapSeconds,
                    concurrentSessionCount,
                    maxTabSwitches: Number(item.max_tab_switches || 5),
                });
                return {
                    ...item,
                    attemptId: item.id,
                    studentName: item.name,
                    studentCode: item.student_code || null,
                    studentEmail: item.email || null,
                    examSetCode: item.exam_set_code || null,
                    timeSpent: Number(item.time_taken_seconds || 0),
                    tabSwitchCount,
                    copyCount,
                    fullscreenExits,
                    presenceGapSeconds,
                    currentPresenceGapSeconds,
                    concurrentSessionCount,
                    isAutoSubmitted: Boolean(item.is_auto_submitted),
                    violation_level: computedLevel,
                    violationLevel: computedLevel,
                    correct_count: item.correct_answers,
                    class_code: quiz.class_code || null,
                };
            }),
            versions: versionRows.map((row) => ({
                version: Number(row.version || 1),
                attemptCount: Number(row.attemptCount || 0),
                label: `Đề phiên bản ${Number(row.version || 1)}`,
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) { next(error); }
};

exports.invalidateQuizAttempt = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const teacherId = Number(req.user.id);
        const quizId = Number(req.params.quizId);
        const attemptId = Number(req.params.attemptId);
        const reason = String(req.body?.reason || '').trim();

        if (!Number.isInteger(quizId) || quizId <= 0 || !Number.isInteger(attemptId) || attemptId <= 0) {
            return res.status(400).json({ message: 'Mã bài thi hoặc lượt thi không hợp lệ.' });
        }
        if (!reason || reason.length > 500) {
            return res.status(400).json({
                code: 'INVALIDATION_REASON_REQUIRED',
                message: 'Lý do vô hiệu hóa phải có từ 1 đến 500 ký tự.',
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.status
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             WHERE a.id = ? AND a.quiz_id = ?
               AND (
                   q.created_by = ?
                   OR EXISTS (SELECT 1 FROM users u_adm WHERE u_adm.id = ? AND u_adm.role = 'admin')
                   OR q.class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?)
               )
             LIMIT 1
             FOR UPDATE`,
            [attemptId, quizId, teacherId, teacherId, teacherId]
        );
        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Không tìm thấy lượt thi thuộc bài thi này.' });
        }

        const attempt = attemptRows[0];
        if (!attemptStateService.canTransition(
            attempt.status,
            attemptStateService.ATTEMPT_STATUS.INVALIDATED
        )) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(409).json({
                code: 'INVALID_ATTEMPT_TRANSITION',
                message: `Không thể vô hiệu hóa lượt thi đang ở trạng thái ${attempt.status}.`,
            });
        }

        const invalidatedAttempt = await attemptStateService.markInvalidated(connection, attempt, {
            actorId: teacherId,
            reason,
        });

        await connection.query(
            `UPDATE quiz_participants qp
             SET status = CASE
                    WHEN EXISTS (
                        SELECT 1 FROM quiz_attempts submitted_attempt
                        WHERE submitted_attempt.quiz_id = qp.quiz_id
                          AND submitted_attempt.user_id = qp.student_id
                          AND submitted_attempt.status = 'submitted'
                    ) THEN 'submitted'
                    WHEN EXISTS (
                        SELECT 1 FROM quiz_attempts active_attempt
                        WHERE active_attempt.quiz_id = qp.quiz_id
                          AND active_attempt.user_id = qp.student_id
                          AND active_attempt.status = 'in_progress'
                    ) THEN 'in_progress'
                    ELSE 'joined'
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE qp.quiz_id = ? AND qp.student_id = ?`,
            [attempt.quiz_id, attempt.user_id]
        );

        await connection.commit();
        transactionOpen = false;

        await logActivity(req, 'proctor_invalidate_attempt', 'attempt', invalidatedAttempt.id, {
            quiz_id: quizId,
            student_id: attempt.user_id,
            previous_status: attempt.status,
            reason,
        });

        return res.json({
            success: true,
            attemptId: invalidatedAttempt.id,
            previousStatus: attempt.status,
            status: invalidatedAttempt.status,
            invalidatedBy: teacherId,
            invalidationReason: invalidatedAttempt.invalidation_reason,
        });
    } catch (error) {
        if (connection && transactionOpen) await connection.rollback();
        if (error.statusCode && error.code) {
            return res.status(error.statusCode).json({ code: error.code, message: error.message });
        }
        return next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.proctorAttemptAction = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.quizId);
        const attemptId = Number(req.params.attemptId);
        const action = String(req.body?.action || '').trim();
        const reason = String(req.body?.reason || '').trim().slice(0, 500);

        if (!Number.isInteger(quizId) || quizId <= 0 || !Number.isInteger(attemptId) || attemptId <= 0) {
            return res.status(400).json({ message: 'Mã bài thi hoặc lượt thi không hợp lệ.' });
        }

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy bài thi hoặc bạn không có quyền giám sát.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.started_at, a.quiz_version,
                    a.status, a.score, a.total_questions, a.correct_answers,
                    a.time_taken_seconds, a.result, a.submitted_at, a.submission_reason,
                    COALESCE(acs.quiz_title, q.title) AS "quizTitle",
                    COALESCE(acs.duration_minutes, q.duration, 0) AS duration,
                    COALESCE(acs.passing_score, q.passing_score, 60) AS passing_score,
                    COALESCE(acs.scoring_policy, 'equal_weight_percent') AS scoring_policy,
                    COALESCE(acs.negative_marking_rate, 0) AS negative_marking_rate,
                    GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                    u.name AS student_name,
                    u.email AS student_email,
                    u.status AS student_status,
                    COALESCE(
                        u.student_code,
                        (SELECT ce.student_code
                         FROM class_enrollments ce
                         WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                           AND ce.student_code IS NOT NULL
                         ORDER BY CASE WHEN ce.class_id = q.class_id THEN 0 ELSE 1 END, ce.id DESC
                         LIMIT 1)
                    ) AS student_code
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             JOIN users u ON u.id = a.user_id
             LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             WHERE a.id = ? AND a.quiz_id = ?
             LIMIT 1
             FOR UPDATE OF a`,
            [attemptId, quizId]
        );

        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Không tìm thấy lượt thi của sinh viên.' });
        }

        const attempt = attemptRows[0];
        await ensureSession(connection, attempt);

        if (action === 'unlock_resume') {
            if (
                attempt.status === 'submitted'
                && (!attempt.submission_reason || attempt.submission_reason === 'student_submit')
            ) {
                await connection.rollback();
                transactionOpen = false;
                return res.status(409).json({
                    code: 'ATTEMPT_ALREADY_SUBMITTED',
                    message: 'Sinh viên đã chủ động nộp bài hoàn tất. Chỉ có thể mở khóa đối với bài đang làm hoặc bị khóa/thu tự động do sự cố/vi phạm.',
                });
            }
            const elapsedMinutes = Math.ceil(Number(attempt.elapsed_seconds || 0) / 60);
            const currentDuration = Number(attempt.duration || 0);
            const requestedExtra = Number.isInteger(Number(req.body?.extraMinutes)) && Number(req.body?.extraMinutes) > 0
                ? Math.min(Number(req.body.extraMinutes), 180)
                : 0;
            let newDuration = currentDuration;
            if (currentDuration > 0) {
                if (requestedExtra > 0) {
                    newDuration = Math.max(currentDuration + requestedExtra, elapsedMinutes + requestedExtra);
                } else if (currentDuration <= elapsedMinutes + 2) {
                    newDuration = elapsedMinutes + 5;
                }
            }

            await connection.query(
                `UPDATE quiz_attempts
                 SET status = 'in_progress',
                     submitted_at = NULL,
                     submission_reason = NULL,
                     invalidated_at = NULL,
                     invalidated_by = NULL,
                     invalidation_reason = NULL,
                     expired_at = NULL,
                     expiration_reason = NULL
                 WHERE id = ?`,
                [attempt.id]
            );

            if (newDuration !== currentDuration) {
                const addedMinutes = Math.max(newDuration - currentDuration, requestedExtra || 5);
                await connection.query(
                    `UPDATE attempt_config_snapshots
                     SET duration_minutes = ?,
                         close_at = CASE
                             WHEN close_at IS NOT NULL THEN GREATEST(close_at, NOW() + (? * INTERVAL '1 minute'))
                             ELSE NULL
                         END
                     WHERE attempt_id = ?`,
                    [newDuration, addedMinutes, attempt.id]
                );
            }

            await connection.query(
                `UPDATE exam_sessions
                 SET tab_switch_count = 0,
                     violation_level = 'none',
                     is_auto_submitted = FALSE,
                     device_token = NULL,
                     last_heartbeat_at = NOW(3),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE attempt_id = ?`,
                [attempt.id]
            );

            await connection.query(
                `UPDATE quiz_participants
                 SET status = 'in_progress', updated_at = CURRENT_TIMESTAMP
                 WHERE quiz_id = ? AND student_id = ?`,
                [attempt.quiz_id, attempt.user_id]
            );

            await appendEvent(connection, attempt.id, 'proctor_unlock', {
                actorId: teacherId,
                previousStatus: attempt.status,
                durationMinutes: newDuration,
                reason: reason || 'Giám thị mở khóa cho phép tiếp tục làm bài',
            }, false);

            await connection.commit();
            transactionOpen = false;

            await logActivity(req, 'proctor_unlock_attempt', 'attempt', attempt.id, {
                quiz_id: quizId,
                student_id: attempt.user_id,
                previous_status: attempt.status,
                duration_minutes: newDuration,
            });

            return res.json({
                success: true,
                action: 'unlock_resume',
                attemptId: attempt.id,
                previousStatus: attempt.status,
                status: 'in_progress',
                durationMinutes: newDuration,
                message: `Đã mở khóa phiên thi và đặt lại bộ đếm vi phạm cho sinh viên ${attempt.student_name}.`,
            });
        }

        if (action === 'extend_time') {
            const extraMinutes = Math.min(Math.max(Number(req.body?.extraMinutes || 5), 1), 180);
            const elapsedMinutes = Math.ceil(Number(attempt.elapsed_seconds || 0) / 60);
            const currentDuration = Number(attempt.duration || 0);
            const baseDuration = attempt.status === 'in_progress'
                ? currentDuration
                : Math.max(currentDuration, elapsedMinutes);
            const newDuration = baseDuration + extraMinutes;

            await connection.query(
                `UPDATE attempt_config_snapshots
                 SET duration_minutes = ?,
                     close_at = CASE
                         WHEN close_at IS NOT NULL THEN GREATEST(close_at, NOW() + (? * INTERVAL '1 minute'))
                         ELSE NULL
                     END
                 WHERE attempt_id = ?`,
                [newDuration, extraMinutes, attempt.id]
            );

            let nextStatus = attempt.status;
            if (
                attempt.status === 'expired'
                || (attempt.status === 'submitted' && attempt.submission_reason === 'duration_elapsed')
            ) {
                await connection.query(
                    `UPDATE quiz_attempts
                     SET status = 'in_progress',
                         submitted_at = NULL,
                         submission_reason = NULL,
                         expired_at = NULL,
                         expiration_reason = NULL
                     WHERE id = ?`,
                    [attempt.id]
                );
                await connection.query(
                    `UPDATE quiz_participants
                     SET status = 'in_progress', updated_at = CURRENT_TIMESTAMP
                     WHERE quiz_id = ? AND student_id = ?`,
                    [attempt.quiz_id, attempt.user_id]
                );
                nextStatus = 'in_progress';
            }

            await appendEvent(connection, attempt.id, 'proctor_extend_time', {
                actorId: teacherId,
                extraMinutes,
                newDurationMinutes: newDuration,
                reason: reason || `Giám thị cộng bù +${extraMinutes} phút`,
            }, false);

            await connection.commit();
            transactionOpen = false;

            await logActivity(req, 'proctor_extend_time', 'attempt', attempt.id, {
                quiz_id: quizId,
                student_id: attempt.user_id,
                extra_minutes: extraMinutes,
                new_duration_minutes: newDuration,
            });

            return res.json({
                success: true,
                action: 'extend_time',
                attemptId: attempt.id,
                extraMinutes,
                durationMinutes: newDuration,
                status: nextStatus,
                message: `Đã cộng bù +${extraMinutes} phút làm bài cho sinh viên ${attempt.student_name} (tổng thời lượng: ${newDuration} phút).`,
            });
        }

        if (action === 'force_submit') {
            if (attempt.status !== 'in_progress') {
                await connection.rollback();
                transactionOpen = false;
                return res.status(409).json({
                    code: 'ATTEMPT_NOT_IN_PROGRESS',
                    message: 'Lượt thi không còn ở trạng thái đang làm bài để thu bài cưỡng chế.',
                });
            }

            const finalized = await finalizeLockedAttempt(connection, attempt, {
                answers: [],
                submissionReason: 'proctor_force_submit',
                autoSubmitted: true,
            });

            await appendEvent(connection, attempt.id, 'proctor_force_submit', {
                actorId: teacherId,
                score: finalized.score,
                reason: reason || 'Giám thị thu bài cưỡng chế tại phòng thi',
            }, false);

            await notifyAttemptSubmitted(
                { user: { email: attempt.student_email } },
                finalized,
                connection
            );

            await connection.commit();
            transactionOpen = false;

            await logActivity(req, 'proctor_force_submit', 'attempt', attempt.id, {
                quiz_id: quizId,
                student_id: attempt.user_id,
                score: finalized.score,
            });

            return res.json({
                success: true,
                action: 'force_submit',
                attemptId: attempt.id,
                status: 'submitted',
                score: finalized.score,
                correctAnswers: finalized.correct_answers,
                totalQuestions: finalized.total_questions,
                message: `Đã thu bài cưỡng chế và chấm điểm tức thì cho sinh viên ${attempt.student_name}.`,
            });
        }

        if (action === 'issue_bypass_code') {
            if (attempt.student_status === 'locked' && req.user.role !== 'admin') {
                await connection.rollback();
                transactionOpen = false;
                return res.status(403).json({
                    code: 'ACCOUNT_LOCKED_BY_ADMIN',
                    message: 'Tài khoản sinh viên đang bị Quản trị viên khóa. Không thể cấp mã cứu hộ 1 lần cho tài khoản bị khóa.',
                });
            }
            const bypassCode = String(crypto.randomInt(100000, 1000000));
            const codeHash = crypto.createHash('sha256').update(bypassCode).digest('hex');
            const expiresInMinutes = 15;
            const expiresAtMs = Date.now() + expiresInMinutes * 60 * 1000;
            const bypassPayload = JSON.stringify({
                h: codeHash,
                exp: expiresAtMs,
                cid: Number(quiz.class_id || 0),
                by: Number(teacherId),
            });

            await connection.query(
                `UPDATE users
                 SET reset_token = ?,
                     status = CASE WHEN status = 'locked' THEN 'locked' ELSE 'active' END,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [bypassPayload, attempt.user_id]
            );

            await connection.query(
                `UPDATE exam_sessions
                 SET device_token = NULL,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE attempt_id = ?`,
                [attempt.id]
            );

            await appendEvent(connection, attempt.id, 'proctor_bypass_code', {
                actorId: teacherId,
                expiresInMinutes,
                reason: reason || 'Giám thị cấp Mã cứu hộ 1 lần để đổi máy / đăng nhập lại',
            }, false);

            await connection.commit();
            transactionOpen = false;

            await logActivity(req, 'proctor_issue_bypass_code', 'attempt', attempt.id, {
                quiz_id: quizId,
                student_id: attempt.user_id,
                expires_in_minutes: expiresInMinutes,
            });

            return res.json({
                success: true,
                action: 'issue_bypass_code',
                attemptId: attempt.id,
                student: {
                    studentId: attempt.user_id,
                    studentName: attempt.student_name,
                    studentCode: attempt.student_code,
                    studentEmail: attempt.student_email,
                    bypassCode,
                    expiresInMinutes,
                },
                message: `Đã cấp Mã cứu hộ phòng thi 1 lần (15 phút) và mở khóa thiết bị cho sinh viên ${attempt.student_name}.`,
            });
        }

        await connection.rollback();
        transactionOpen = false;
        return res.status(400).json({ message: 'Hành động giám thị không hợp lệ.' });
    } catch (error) {
        if (connection && transactionOpen) await connection.rollback();
        if (error.statusCode && error.code) {
            return res.status(error.statusCode).json({ code: error.code, message: error.message });
        }
        return next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.getQuizQuestionStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [rows] = await db.query(`
            SELECT q.id, q.content, q.difficulty, qq.order_number,
                   COUNT(aa.id) AS answered_count,
                   SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_count,
                   SUM(CASE WHEN aa.is_correct = FALSE THEN 1 ELSE 0 END) AS wrong_count
            FROM quiz_questions qq
            JOIN questions q ON q.id = qq.question_id
            LEFT JOIN quiz_attempts qa ON qa.quiz_id = qq.quiz_id AND qa.status = 'submitted'
            LEFT JOIN attempt_answers aa ON aa.attempt_id = qa.id AND aa.question_id = q.id
            WHERE qq.quiz_id = ?
            GROUP BY q.id, q.content, q.difficulty, qq.order_number
            ORDER BY wrong_count DESC, answered_count DESC, qq.order_number ASC
            LIMIT 12
        `, [quizId]);

        const showContent = canViewQuestionContent(req.user);
        res.json({
            success: true,
            contentHidden: !showContent,
            data: rows.map((row) => {
                const answered = Number(row.answered_count || 0);
                const wrong = Number(row.wrong_count || 0);
                return {
                    ...row,
                    content: showContent ? row.content : null,
                    answered_count: answered,
                    correct_count: Number(row.correct_count || 0),
                    wrong_count: wrong,
                    wrong_rate: answered > 0 ? Math.round((wrong / answered) * 100) : 0,
                };
            }),
        });
    } catch (error) { next(error); }
};

exports.getQuizSecurityReport = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.quizId;

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await ensureFixedExamSetsSchema();

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
                   COALESCE(
                       u.student_code,
                       (SELECT ce.student_code
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.student_code IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS student_code,
                   COALESCE(
                       u.cohort_class,
                       (SELECT ce.cohort_class
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.cohort_class IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS cohort_class,
                   ? AS class_code,
                   acs.exam_set_code,
                   a.score,
                   a.correct_answers,
                   a.total_questions,
                   a.time_taken_seconds,
                   a.result,
                   a.status,
                   a.submitted_at,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.presence_gap_seconds, 0) AS presence_gap_seconds,
                   COALESCE(es.concurrent_session_count, 0) AS concurrent_session_count,
                   es.last_heartbeat_at,
                   CASE
                       WHEN COALESCE(acs.anti_cheat_enabled, FALSE) = TRUE
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, FALSE) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status IN ('in_progress', 'submitted', 'invalidated')
            ORDER BY FIELD(COALESCE(es.violation_level, 'none'), 'high', 'medium', 'low', 'none'),
                     a.submitted_at DESC
        `, [quiz.class_id || 0, quiz.class_id || 0, quiz.class_code || null, quizId]);

        const attempts = rows.map(mapSecurityAttempt);

        res.json({
            success: true,
            quiz,
            summary: buildSecurityReportSummary(attempts),
            attempts,
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuizSecurityEvents = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { quizId, attemptId } = req.params;

        const quiz = await ensureTeacherReportQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy phiên thi.' });

        await ensureFixedExamSetsSchema();

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
                   COALESCE(
                       u.student_code,
                       (SELECT ce.student_code
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.student_code IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS student_code,
                   COALESCE(
                       u.cohort_class,
                       (SELECT ce.cohort_class
                        FROM class_enrollments ce
                        WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                          AND ce.cohort_class IS NOT NULL
                        ORDER BY CASE WHEN ce.class_id = ? THEN 0 ELSE 1 END, ce.id DESC
                        LIMIT 1)
                   ) AS cohort_class,
                   q.id AS quiz_id,
                   q.title AS quiz_title,
                   acs.exam_set_code,
                   a.score,
                   a.time_taken_seconds,
                   a.result,
                   a.status,
                   a.submitted_at,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.presence_gap_seconds, 0) AS presence_gap_seconds,
                   COALESCE(es.concurrent_session_count, 0) AS concurrent_session_count,
                   es.last_heartbeat_at,
                   CASE
                       WHEN COALESCE(acs.anti_cheat_enabled, FALSE) = TRUE
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, FALSE) AS is_auto_submitted,
                   es.log_data
            FROM quiz_attempts a
            JOIN quizzes q ON q.id = a.quiz_id
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE q.id = ? AND a.id = ?
            LIMIT 1
        `, [quiz.class_id || 0, quiz.class_id || 0, quizId, attemptId]);

        if (!rows.length) return res.status(404).json({ message: 'Không tìm thấy phiên thi.' });

        const row = rows[0];
        const counts = {
            tab_switch_count: row.tab_switch_count,
            copy_count: row.copy_count,
            right_click_count: row.right_click_count,
            fullscreen_exits: row.fullscreen_exits,
            presence_gap_seconds: Number(row.presence_gap_seconds || 0)
                + Number(row.current_presence_gap_seconds || 0),
            concurrent_session_count: row.concurrent_session_count,
        };
        const violationLevel = calculateViolationLevel(counts);
        const [eventRows] = await db.query(
            `SELECT id, event_type, event_time, metadata, counted
             FROM exam_session_events
             WHERE attempt_id = ?
             ORDER BY event_time ASC, id ASC`,
            [attemptId]
        );
        const legacyEvents = parseSecurityLog(row.log_data).map((event, index) => ({
            id: `legacy-${index + 1}`,
            eventType: event.eventType || event.type || 'unknown',
            eventTime: event.eventTime || event.createdAt || null,
            metadata: {
                ...(event.metadata && typeof event.metadata === 'object' ? event.metadata : {}),
                legacy: true,
            },
        }));
        const appendOnlyEvents = eventRows.map((event) => {
            let metadata = event.metadata || {};
            if (typeof metadata === 'string') {
                try {
                    metadata = JSON.parse(metadata);
                } catch {
                    metadata = {};
                }
            }
            return {
                id: Number(event.id),
                eventType: event.event_type,
                eventTime: event.event_time,
                metadata: { ...metadata, counted: !!event.counted },
            };
        });
        const BASIC_NOISE_EVENT_TYPES = new Set([
            'copy',
            'paste',
            'right_click',
            'blocked_shortcut',
            'window_blur',
            'window_focus',
        ]);
        const events = [...legacyEvents, ...appendOnlyEvents]
            .filter((ev) => !BASIC_NOISE_EVENT_TYPES.has(String(ev.eventType || '')))
            .sort((left, right) => (
                new Date(left.eventTime || 0).getTime() - new Date(right.eventTime || 0).getTime()
            ));
        if (Number(row.current_presence_gap_seconds || 0) > 0) {
            events.push({
                id: `active-gap-${attemptId}`,
                eventType: 'presence_gap',
                eventTime: row.last_heartbeat_at,
                metadata: {
                    gapSeconds: Number(row.current_presence_gap_seconds),
                    active: true,
                    counted: false,
                },
            });
        }

        res.json({
            success: true,
            attempt: {
                attemptId: row.attempt_id,
                quizId: row.quiz_id,
                quizTitle: row.quiz_title,
                studentId: row.student_id,
                studentCode: row.student_code || null,
                cohortClass: row.cohort_class || null,
                classCode: quiz.class_code || null,
                examSetCode: row.exam_set_code || null,
                studentName: row.student_name,
                studentEmail: row.student_email,
                score: row.score === null || row.score === undefined ? null : Number(row.score),
                timeSpent: Number(row.time_taken_seconds || 0),
                result: row.result,
                status: row.status,
                submittedAt: row.submitted_at,
                isAutoSubmitted: Boolean(row.is_auto_submitted),
                violationLevel,
                securitySummary: buildSecuritySummary(counts, violationLevel, {
                    violationAction: row.violation_action,
                    maxTabSwitches: row.max_tab_switches,
                }),
            },
            events,
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuizItemAnalysis = async (req, res, next) => {
    try {
        const analysis = await analyticsService.getItemAnalysis(
            req.user.id,
            req.params.quizId
        );
        if (!analysis) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        const showContent = canViewQuestionContent(req.user);
        return res.json({
            success: true,
            contentHidden: !showContent,
            canEditQuestions: showContent,
            data: showContent ? analysis.items : analysis.items.map(redactQuestionItem),
            attemptsCount: analysis.attemptsCount,
            cohortSize: analysis.cohortSize,
            examStats: analysis.examStats,
            sampleInfo: analysis.sampleInfo,
            timeScoreCorrelation: analysis.timeScoreCorrelation,
        });
    } catch (error) {
        return next(error);
    }
};

exports.getExamRoomMonitor = async (req, res, next) => {
    try {
        const snapshot = await analyticsService.getExamRoomSnapshot(
            req.user.id,
            req.params.quizId
        );
        if (!snapshot) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        return res.json({ success: true, ...snapshot });
    } catch (error) {
        return next(error);
    }
};

exports.streamExamRoomMonitor = async (req, res, next) => {
    try {
        const loadSnapshot = () => analyticsService.getExamRoomSnapshot(
            req.user.id,
            req.params.quizId
        );
        const initial = await loadSnapshot();
        if (!initial) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        prepareStream(res);
        writeEvent(res, 'snapshot', initial);
        const timer = setInterval(async () => {
            try {
                const snapshot = await loadSnapshot();
                if (snapshot) writeEvent(res, 'snapshot', snapshot);
            } catch (_error) {
                writeEvent(res, 'error', { message: 'Không thể cập nhật phòng thi.' });
            }
        }, 3000);
        timer.unref?.();
        const stopHeartbeat = keepAlive(res);
        req.on('close', () => {
            clearInterval(timer);
            stopHeartbeat();
        });
        return undefined;
    } catch (error) {
        return next(error);
    }
};
