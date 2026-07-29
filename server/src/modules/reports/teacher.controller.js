const db = require('../../infrastructure/database/pool');
const subscriptionPolicy = require('../subscriptions/policy');
const attemptStateService = require('../attempts/attemptState');
const {
    buildSecuritySummary,
    calculateViolationLevel,
    parseSecurityLog,
} = require('../../shared/antiCheatUtils');
const { mapSecurityAttempt, buildSecurityReportSummary } = require('./security.service');
const { roundOneDecimal, percentChange, pointChange } = require('./reports.service');
const analyticsService = require('./analytics.service');
const { keepAlive, prepareStream, writeEvent } = require('../../shared/sse');

// 7 handler báo cáo move nguyên văn từ controllers/teacherController.js (ARCH-019).

exports.getReports = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(`
            SELECT q.id, q.title, q.status,
                   COALESCE(qs.show_explanation, TRUE) AS show_explanation,
                   COALESCE(qs.show_result_after, 'immediately') AS show_result_after,
                   CASE
                       WHEN COALESCE(qs.show_explanation, TRUE) = TRUE
                        AND (
                            COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                            OR (qs.show_result_after = 'after_close' AND qs.close_at IS NOT NULL AND qs.close_at <= NOW())
                        )
                       THEN TRUE ELSE FALSE
                   END AS results_released,
                   COUNT(a.id) AS total_attempts,
                   COUNT(DISTINCT a.user_id) AS unique_students,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
            GROUP BY q.id
            ORDER BY q.created_at DESC
        `, [teacherId]);

        const [trendRows] = await db.query(`
            SELECT
                COUNT(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.id END
                ) AS current_attempts,
                COUNT(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.id END
                ) AS previous_attempts,
                COUNT(DISTINCT CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.user_id END
                ) AS current_students,
                COUNT(DISTINCT CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.user_id END
                ) AS previous_students,
                COALESCE(ROUND(AVG(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.score END
                ), 1), 0) AS current_average_score,
                COALESCE(ROUND(AVG(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.score END
                ), 1), 0) AS previous_average_score,
                SUM(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.result = 'passed'
                    THEN 1 ELSE 0 END
                ) AS current_passed_attempts,
                SUM(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.result = 'passed'
                    THEN 1 ELSE 0 END
                ) AS previous_passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
        `, [teacherId]);
        const trend = trendRows[0] || {};
        const currentAttempts = Number(trend.current_attempts || 0);
        const previousAttempts = Number(trend.previous_attempts || 0);
        const currentPassRate = currentAttempts
            ? roundOneDecimal((Number(trend.current_passed_attempts || 0) / currentAttempts) * 100)
            : 0;
        const previousPassRate = previousAttempts
            ? roundOneDecimal((Number(trend.previous_passed_attempts || 0) / previousAttempts) * 100)
            : 0;

        res.json({
            success: true,
            data: rows,
            summary: {
                trends: {
                    studentsCount: percentChange(trend.current_students, trend.previous_students),
                    attemptsCount: percentChange(currentAttempts, previousAttempts),
                    averageScore: pointChange(trend.current_average_score, trend.previous_average_score),
                    passRate: pointChange(currentPassRate, previousPassRate),
                },
                trendLabels: {
                    studentsCount: 'vs tháng trước',
                    attemptsCount: 'vs tháng trước',
                    averageScore: 'vs tháng trước',
                    passRate: 'vs tháng trước',
                },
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

exports.exportQuizReport = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.id);

        if (!quizId) {
            return res.status(400).json({ message: 'Ma quiz khong hop le.' });
        }

        const [quizRows] = await db.query(
            `SELECT id, title
             FROM quizzes
             WHERE id = ? AND created_by = ?
             LIMIT 1`,
            [quizId, teacherId]
        );
        if (!quizRows.length) {
            return res.status(404).json({ message: 'Khong tim thay bai thi.' });
        }

        await subscriptionPolicy.assertCanExportReport(teacherId);

        const [attemptRows] = await db.query(
            `SELECT a.id AS attempt_id, u.name AS student_name, u.email AS student_email,
                    a.score, a.correct_answers, a.total_questions, a.time_taken_seconds,
                    a.result, a.submitted_at
             FROM quiz_attempts a
             JOIN users u ON u.id = a.user_id
             WHERE a.quiz_id = ? AND a.status = 'submitted'
             ORDER BY a.submitted_at DESC, a.id DESC`,
            [quizId]
        );

        const escapeCsv = (value) => {
            const text = String(value ?? '');
            return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        };
        const header = [
            'attempt_id',
            'student_name',
            'student_email',
            'score',
            'correct_answers',
            'total_questions',
            'time_taken_seconds',
            'result',
            'submitted_at',
        ];
        const rows = attemptRows.map((attempt) => header.map((key) => escapeCsv(attempt[key])).join(','));
        const csv = [header.join(','), ...rows].join('\r\n');
        const filename = `quiz-${quizId}-report.csv`;

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.send(csv);
    } catch (error) {
        next(error);
    }
};

exports.getQuizAttempts = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
        const offset = (page - 1) * limit;

        const [quiz] = await db.query('SELECT id FROM quizzes WHERE id = ? AND created_by = ?', [quizId, teacherId]);
        if (!quiz.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [[attempts], [countRows], [versionRows]] = await Promise.all([
            db.query(`
            SELECT a.id, u.name, u.email, a.score, a.correct_answers, a.total_questions,
                   a.time_taken_seconds, a.result, a.submitted_at, a.quiz_version,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.presence_gap_seconds, 0) AS presence_gap_seconds,
                   COALESCE(es.concurrent_session_count, 0) AS concurrent_session_count,
                   es.last_heartbeat_at,
                   CASE
                       WHEN COALESCE(acs.anti_cheat_enabled, 0) = 1
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status = 'submitted'
            ORDER BY a.submitted_at DESC
            LIMIT ? OFFSET ?
        `, [quizId, limit, offset]),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quiz_attempts
                 WHERE quiz_id = ? AND status = 'submitted'`,
                [quizId]
            ),
            db.query(
                `SELECT quiz_version AS version, COUNT(*) AS attemptCount
                 FROM quiz_attempts
                 WHERE quiz_id = ? AND status = 'submitted'
                 GROUP BY quiz_version
                 ORDER BY quiz_version DESC`,
                [quizId]
            ),
        ]);
        const total = Number(countRows[0]?.total || 0);
        res.json({
            success: true,
            data: attempts,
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
            return res.status(400).json({ message: 'Ma bai thi hoac luot thi khong hop le.' });
        }
        if (!reason || reason.length > 500) {
            return res.status(400).json({
                code: 'INVALIDATION_REASON_REQUIRED',
                message: 'Ly do vo hieu hoa phai co tu 1 den 500 ky tu.',
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.status
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             WHERE a.id = ? AND a.quiz_id = ? AND q.created_by = ?
             LIMIT 1
             FOR UPDATE`,
            [attemptId, quizId, teacherId]
        );
        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Khong tim thay luot thi thuoc bai thi nay.' });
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
                message: `Khong the vo hieu hoa luot thi dang o trang thai ${attempt.status}.`,
            });
        }

        const invalidatedAttempt = await attemptStateService.markInvalidated(connection, attempt, {
            actorId: teacherId,
            reason,
        });

        await connection.query(
            `UPDATE quiz_participants qp
             SET qp.status = CASE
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
                 qp.updated_at = CURRENT_TIMESTAMP
             WHERE qp.quiz_id = ? AND qp.student_id = ?`,
            [attempt.quiz_id, attempt.user_id]
        );

        await connection.commit();
        transactionOpen = false;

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
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.getQuizQuestionStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;

        const [quiz] = await db.query('SELECT id FROM quizzes WHERE id = ? AND created_by = ?', [quizId, teacherId]);
        if (!quiz.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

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

        res.json({
            success: true,
            data: rows.map((row) => {
                const answered = Number(row.answered_count || 0);
                const wrong = Number(row.wrong_count || 0);
                return {
                    ...row,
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

        const [quizRows] = await db.query(
            'SELECT id, title, status FROM quizzes WHERE id = ? AND created_by = ? LIMIT 1',
            [quizId, teacherId]
        );
        if (!quizRows.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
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
                       WHEN COALESCE(acs.anti_cheat_enabled, 0) = 1
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status IN ('in_progress', 'submitted', 'invalidated')
            ORDER BY FIELD(COALESCE(es.violation_level, 'none'), 'high', 'medium', 'low', 'none'),
                     a.submitted_at DESC
        `, [quizId]);

        const attempts = rows.map(mapSecurityAttempt);

        res.json({
            success: true,
            quiz: quizRows[0],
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

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
                   q.id AS quiz_id,
                   q.title AS quiz_title,
                   a.score,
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
                       WHEN COALESCE(acs.anti_cheat_enabled, 0) = 1
                        AND a.status = 'in_progress'
                        AND es.last_heartbeat_at IS NOT NULL
                        AND TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()) > 60
                       THEN TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW())
                       ELSE 0
                   END AS current_presence_gap_seconds,
                   COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                   COALESCE(acs.violation_action, 'warn') AS violation_action,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted,
                   es.log_data
            FROM quiz_attempts a
            JOIN quizzes q ON q.id = a.quiz_id
            JOIN users u ON u.id = a.user_id
            LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE q.id = ? AND a.id = ? AND q.created_by = ?
            LIMIT 1
        `, [quizId, attemptId, teacherId]);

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
        const events = [...legacyEvents, ...appendOnlyEvents]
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
                studentName: row.student_name,
                studentEmail: row.student_email,
                score: row.score === null || row.score === undefined ? null : Number(row.score),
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
        return res.json({
            success: true,
            data: analysis.items,
            scoreDistribution: analysis.scoreDistribution,
            attemptsCount: analysis.attemptsCount,
            cohortSize: analysis.cohortSize,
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
