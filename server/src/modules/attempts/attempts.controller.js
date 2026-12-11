const db = require('../../infrastructure/database/pool');
const attemptStateService = require('./attemptState');
const { canStartQuizByAccess } = require('../quizzes/joinCode.service');
const attainmentService = require('../outcomes/attainment.service');
const { formatDuration, buildFeedbackGate } = require('../dashboards/studentDashboards.service');
const {
    SECURITY_EVENT_TYPES,
} = require('../../shared/antiCheatUtils');
const {
    formatReadableDuration,
    buildStudentAttemptPayload,
    toPositiveInteger,
    buildSubmitResponse,
    hasAttemptDeadlinePassed,
    isWithinSubmitGracePeriod,
    getAttemptDeadlineMessage,
    finalizeLockedAttempt,
    finalizeDeadlineAttempt,
    notifyAttemptSubmitted,
} = require('./attempts.service');
const {
    loadSnapshotQuestions,
    loadSnapshotOptionMap,
    createAttemptConfigSnapshot,
    ensureAttemptQuestionSnapshot,
    attachReviewOptions,
    loadInProgressAttemptSnapshot,
    loadPlayableAttemptPayload,
} = require('./attemptSnapshots.repository');
const attemptSecurityService = require('./attemptSecurity.service');

// 7 handler luồng làm bài (info/start/submit/save-answer/heartbeat/security-event/review) —
// move nguyên văn từ studentDashboardController (ARCH-022, file gốc đã xóa).
// getStudentId là bản copy riêng của module (tiền lệ join.controller).

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản sinh viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

// ─── Quiz Info (for QuizInfoPage) ───────────────────
exports.getQuizInfo = async (req, res, next) => {
    try {
        const quizId = req.params.id;
        const studentId = await getStudentId(req);

        const [quizRows] = await db.query(
            `SELECT q.id, q.title, q.description, q.category_id, c.name AS categoryName,
                    c.slug AS categorySlug, c.icon AS categoryIcon,
                    q.question_count, q.duration, q.difficulty, q.passing_score, q.accent, q.created_at,
                    q.quiz_type,
                    q.class_id, q.semester_id, q.exam_type, q.open_time, q.close_time, q.is_strict_roster,
                    cc.class_code AS classCode, cc.class_name AS className,
                    sem.code AS semesterCode, sem.name AS semesterName,
                    (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                    COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
             FROM quizzes q
             LEFT JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN course_classes cc ON cc.id = q.class_id
             LEFT JOIN academic_semesters sem ON sem.id = q.semester_id
             WHERE q.id = ? AND q.status = 'published'
             LIMIT 1`,
            [quizId]
        );

        if (!quizRows.length) {
            return res.status(404).json({ message: 'Không tìm thấy bài thi hoặc bài thi chưa được công khai.' });
        }

        const quiz = quizRows[0];

        if (quiz.class_id && req.user?.role === 'student') {
            const userEmail = (req.user?.email || '').trim().toLowerCase();
            const [enrollmentRows] = await db.query(
                `SELECT id, status, ban_reason FROM class_enrollments
                 WHERE class_id = ?
                   AND (student_id = ? OR LOWER(email) = LOWER(?))
                 LIMIT 1`,
                [quiz.class_id, studentId, userEmail]
            );
            const enrollment = enrollmentRows[0] || null;
            if (enrollment?.status === 'banned') {
                const reasonSuffix = enrollment.ban_reason ? ` Lý do: ${enrollment.ban_reason}` : '';
                return res.status(403).json({
                    code: 'EXAM_BANNED',
                    message: `Bạn đang bị cấm thi tại lớp học phần ${quiz.classCode || quiz.className || 'này'}.${reasonSuffix}`,
                    banReason: enrollment.ban_reason || null,
                    classCode: quiz.classCode,
                    className: quiz.className,
                });
            }
            if (enrollment?.status === 'withdrawn') {
                return res.status(403).json({
                    code: 'ENROLLMENT_WITHDRAWN',
                    message: `Bạn đã rút học phần tại lớp ${quiz.classCode || quiz.className || 'này'} nên không thể tham gia bài thi.`,
                    enrollmentStatus: 'withdrawn',
                    classCode: quiz.classCode,
                    className: quiz.className,
                });
            }
            if (quiz.is_strict_roster !== false) {
                if (!enrollment) {
                    return res.status(403).json({
                        code: 'ROSTER_NOT_ENROLLED',
                        message: 'Bạn không có tên trong danh sách sinh viên của lớp học phần này. Vui lòng liên hệ giảng viên phụ trách.',
                        classCode: quiz.classCode,
                        className: quiz.className,
                    });
                }
                if (enrollment.status !== 'enrolled') {
                    return res.status(403).json({
                        code: 'ENROLLMENT_INACTIVE',
                        message: 'Trạng thái học vụ của bạn tại lớp học phần này hiện không đủ điều kiện dự thi.',
                        enrollmentStatus: enrollment.status,
                        classCode: quiz.classCode,
                        className: quiz.className,
                    });
                }
            }
        }

        // Get quiz settings
        const [settingsRows] = await db.query('SELECT * FROM quiz_settings WHERE quiz_id = ?', [quizId]);
        const settings = settingsRows[0] || {};

        const [[attemptCountRows], [inProgressRows], [attemptHistoryRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS count
                 FROM quiz_attempts
                 WHERE user_id = ? AND quiz_id = ?
                   AND status IN ('submitted', 'expired', 'invalidated')`,
                [studentId, quizId]
            ),
            db.query(
                `SELECT a.id, a.started_at,
                        TIMESTAMPDIFF(SECOND, a.started_at, NOW()) AS elapsedSeconds,
                        (SELECT COUNT(DISTINCT aa.question_id)
                         FROM attempt_answers aa
                         WHERE aa.attempt_id = a.id
                            AND (
                                aa.selected_option_id IS NOT NULL
                                OR aa.selected_option_snapshot_id IS NOT NULL
                                OR aa.selected_option_snapshot_ids IS NOT NULL
                                OR (aa.text_answer IS NOT NULL AND TRIM(aa.text_answer) != '')
                            )) AS savedAnswerCount
                 FROM quiz_attempts a
                 WHERE a.user_id = ? AND a.quiz_id = ? AND a.status = 'in_progress'
                 ORDER BY a.started_at DESC
                 LIMIT 1`,
                [studentId, quizId]
            ),
            db.query(
                `SELECT a.id AS attemptId,
                        DATE_FORMAT(a.submitted_at, '%d/%m/%Y %H:%i') AS submittedAt,
                        a.submitted_at AS submittedAtRaw,
                        a.score,
                        a.correct_answers AS correctAnswers,
                        a.total_questions AS totalQuestions,
                        a.time_taken_seconds AS timeTakenSeconds,
                        a.result
                 FROM quiz_attempts a
                 WHERE a.user_id = ? AND a.quiz_id = ? AND a.status = 'submitted'
                 ORDER BY a.submitted_at DESC`,
                [studentId, quizId]
            ),
        ]);

        const attemptCount = Number(attemptCountRows[0]?.count || 0);
        const maxAttempts = Number(settings.max_attempts || 0); // 0 = unlimited
        const remainingAttempts = maxAttempts === 0 ? null : Math.max(maxAttempts - attemptCount, 0);
        const inProgressAttempt = inProgressRows[0] || null;
        const savedAnswerCount = Number(inProgressAttempt?.savedAnswerCount || 0);
        const progress = inProgressAttempt
            ? Math.min(Math.round((savedAnswerCount / Math.max(Number(quiz.question_count || 1), 1)) * 100), 95)
            : attemptCount > 0 ? 100 : 0;
        const isNew = new Date(quiz.created_at).getTime() >= Date.now() - 7 * 24 * 60 * 60 * 1000;

        let personalStatus = 'todo';
        if (inProgressAttempt) personalStatus = 'in_progress';
        else if (attemptCount > 0) personalStatus = 'completed';
        else if (isNew) personalStatus = 'new';

        const personalStatusLabel = {
            todo: 'Chưa làm',
            new: 'Mới',
            in_progress: 'Đang làm dở',
            completed: 'Đã hoàn thành',
        }[personalStatus];

        const feedbackGate = buildFeedbackGate({
            ...settings,
            close_at: settings.close_at || quiz.close_time || null,
        });
        const canRevealScore = feedbackGate.canReviewAnswers;

        const attemptHistory = attemptHistoryRows.map((attempt) => ({
            ...attempt,
            score: canRevealScore ? Number(attempt.score || 0) : null,
            correctAnswers: canRevealScore ? Number(attempt.correctAnswers || 0) : null,
            totalQuestions: Number(attempt.totalQuestions || 0),
            timeTakenSeconds: Number(attempt.timeTakenSeconds || 0),
            duration: formatReadableDuration(Number(attempt.timeTakenSeconds || 0)),
            result: canRevealScore ? attempt.result : null,
            statusLabel: canRevealScore ? (attempt.result === 'passed' ? 'Đạt' : 'Chưa đạt') : 'Chờ công bố',
            canReviewAnswers: canRevealScore,
        }));
        const latestSubmittedAttempt = attemptHistory[0] || null;
        const effectiveOpen = quiz.open_time || settings.open_at || null;
        const effectiveClose = quiz.close_time || settings.close_at || null;
        const isBeforeOpen = effectiveOpen ? new Date() < new Date(effectiveOpen) : false;
        const isAfterClose = effectiveClose ? new Date() > new Date(effectiveClose) : false;

        res.json({
            success: true,
            data: {
                ...quiz,
                classId: quiz.class_id,
                classCode: quiz.classCode,
                className: quiz.className,
                semesterCode: quiz.semesterCode,
                semesterName: quiz.semesterName,
                examType: quiz.exam_type || 'quiz',
                openTime: effectiveOpen,
                closeTime: effectiveClose,
                isBeforeOpen,
                isAfterClose,
                participants: Number(quiz.participants),
                rating: Number(quiz.rating),
                isNew,
                progress,
                personalStatus,
                personalStatusLabel,
                remainingAttempts,
                latestSubmittedAttemptId: latestSubmittedAttempt?.attemptId || null,
                latestScore: canRevealScore ? (latestSubmittedAttempt?.score ?? null) : null,
                bestScore: canRevealScore
                    ? attemptHistory.reduce((best, attempt) => Math.max(best, Number(attempt.score || 0)), 0)
                    : null,
                canReviewAnswers: canRevealScore,
                attemptHistory,
                settings: {
                    maxAttempts: maxAttempts,
                    shuffleQuestions: !!settings.shuffle_questions,
                    shuffleOptions: !!settings.shuffle_options,
                    showExplanation: settings.show_explanation !== undefined ? !!settings.show_explanation : true,
                },
                studentAttempts: attemptCount,
                canAttempt: maxAttempts === 0 || attemptCount < maxAttempts,
                inProgressAttemptId: inProgressAttempt?.id || null,
                inProgressAttempt: inProgressAttempt ? {
                    id: inProgressAttempt.id,
                    startedAt: inProgressAttempt.started_at,
                    elapsedSeconds: Number(inProgressAttempt.elapsedSeconds || 0),
                    savedAnswerCount,
                } : null,
            },
        });
    } catch (error) {
        next(error);
    }
};

// Quiz attempt lifecycle handlers.
exports.startQuiz = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const quizId = toPositiveInteger(req.params.id);
        const studentId = await getStudentId(req);
        const presentedDeviceToken = req.body?.deviceToken;

        if (!quizId) {
            return res.status(400).json({ message: 'Mã bài thi không hợp lệ.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [quizRows] = await connection.query(
            `SELECT q.id, q.title, q.status, q.duration, q.passing_score,
                    q.question_count, q.join_code,
                    q.join_enabled, q.access_type, q.quiz_type,
                    q.content_version, q.created_by,
                    q.course_id, q.assessment_component_id,
                    q.class_id, q.semester_id, q.exam_type, q.open_time, q.close_time, q.is_strict_roster,
                    qs.open_at, qs.close_at, qs.max_attempts,
                    qs.shuffle_questions, qs.shuffle_options,
                    qs.scoring_policy, qs.negative_marking_rate,
                    qs.show_result_after, qs.show_explanation,
                    qs.anti_cheat_enabled, qs.max_tab_switches, qs.fullscreen_mode,
                    qs.violation_action,
                    CASE WHEN COALESCE(q.open_time, qs.open_at) IS NOT NULL AND NOW() < COALESCE(q.open_time, qs.open_at) THEN 1 ELSE 0 END AS before_open,
                    CASE WHEN COALESCE(q.close_time, qs.close_at) IS NOT NULL AND NOW() > COALESCE(q.close_time, qs.close_at) THEN 1 ELSE 0 END AS after_close
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE q.id = ?
             LIMIT 1
             FOR UPDATE OF q`,
            [quizId]
        );

        let finalizedExistingAttempt = false;
        let existingAttempt = await loadInProgressAttemptSnapshot(connection, studentId, quizId);
        // Kiểm tra trạng thái cấm thi theo đúng lớp học phần của bài thi (cô lập hoàn toàn giữa các lớp)
        const targetClassIdForBanCheck = quizRows[0]?.class_id || existingAttempt?.class_id || null;
        if (targetClassIdForBanCheck && req.user?.role === 'student') {
            const userEmail = (req.user?.email || '').trim().toLowerCase();
            const [banCheckRows] = await connection.query(
                `SELECT id, status, ban_reason FROM class_enrollments
                 WHERE class_id = ?
                   AND (student_id = ? OR LOWER(email) = LOWER(?))
                 LIMIT 1`,
                [targetClassIdForBanCheck, studentId, userEmail]
            );
            const classEnrollment = banCheckRows[0] || null;
            if (classEnrollment?.status === 'banned') {
                await connection.rollback();
                transactionOpen = false;
                const reasonSuffix = classEnrollment.ban_reason ? ` Lý do: ${classEnrollment.ban_reason}` : '';
                return res.status(403).json({
                    code: 'EXAM_BANNED',
                    message: `Bạn đang bị cấm thi tại lớp học phần này và không thể tham gia bài thi.${reasonSuffix}`,
                    banReason: classEnrollment.ban_reason || null,
                });
            }
            if (classEnrollment?.status === 'withdrawn') {
                await connection.rollback();
                transactionOpen = false;
                return res.status(403).json({
                    code: 'ENROLLMENT_WITHDRAWN',
                    message: 'Bạn đã rút học phần tại lớp học phần này nên không thể tham gia bài thi.',
                    enrollmentStatus: 'withdrawn',
                });
            }
        }

        if (
            existingAttempt
            && attemptStateService.canResume(existingAttempt)
            && !hasAttemptDeadlinePassed(existingAttempt)
        ) {
            const device = await attemptSecurityService.resolveAttemptDeviceSession(
                connection,
                existingAttempt,
                presentedDeviceToken
            );
            if (!device.accepted) {
                await connection.commit();
                transactionOpen = false;
                return res.status(409).json({
                    code: 'ATTEMPT_ACTIVE_ELSEWHERE',
                    message: 'Lượt thi đang hoạt động trên thiết bị khác.',
                });
            }
            const payload = await loadPlayableAttemptPayload(connection, existingAttempt, {
                deviceToken: device.deviceToken,
                deviceWarning: device.mismatch,
            });
            await connection.commit();
            transactionOpen = false;
            return res.json(payload);
        }
        if (existingAttempt) {
            const deadlineResult = await finalizeDeadlineAttempt(connection, existingAttempt);
            if (deadlineResult.autoSubmitted) {
                await notifyAttemptSubmitted(req, deadlineResult.attempt, connection);
            }
            finalizedExistingAttempt = true;
        }

        if (!quizRows.length || quizRows[0].status !== 'published') {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Bài thi không tồn tại hoặc chưa được công khai.' });
        }

        const quiz = quizRows[0];
        const antiCheatEnabled = !!quiz.anti_cheat_enabled;
        const [participantRows] = await connection.query(
            `SELECT status, joined_at, updated_at
             FROM quiz_participants
             WHERE quiz_id = ? AND student_id = ?
             LIMIT 1
             FOR UPDATE`,
            [quizId, studentId]
        );
        const participant = participantRows[0] || null;
        let isEnrolledInClass = false;
        let classEnrollmentRecord = null;
        if (quiz.class_id) {
            const userEmail = (req.user?.email || '').trim().toLowerCase();
            const [enrollmentRows] = await connection.query(
                `SELECT id, status, ban_reason FROM class_enrollments
                 WHERE class_id = ?
                   AND (student_id = ? OR LOWER(email) = LOWER(?))
                 LIMIT 1`,
                [quiz.class_id, studentId, userEmail]
            );
            classEnrollmentRecord = enrollmentRows[0] || null;
            isEnrolledInClass = classEnrollmentRecord?.status === 'enrolled';
        }

        if (quiz.class_id && req.user?.role === 'student' && classEnrollmentRecord?.status === 'banned') {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            const reasonSuffix = classEnrollmentRecord.ban_reason ? ` Lý do: ${classEnrollmentRecord.ban_reason}` : '';
            return res.status(403).json({
                code: 'EXAM_BANNED',
                message: `Bạn đang bị cấm thi tại lớp học phần này và không thể tham gia bài thi.${reasonSuffix}`,
                banReason: classEnrollmentRecord.ban_reason || null,
            });
        }

        if (quiz.class_id && req.user?.role === 'student' && classEnrollmentRecord?.status === 'withdrawn') {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({
                code: 'ENROLLMENT_WITHDRAWN',
                message: 'Bạn đã rút học phần tại lớp học phần này nên không thể tham gia bài thi.',
                enrollmentStatus: 'withdrawn',
            });
        }

        if (quiz.class_id && quiz.is_strict_roster !== false && req.user?.role === 'student' && !isEnrolledInClass) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            if (classEnrollmentRecord && classEnrollmentRecord.status !== 'enrolled') {
                return res.status(403).json({
                    code: 'ENROLLMENT_INACTIVE',
                    message: 'Trạng thái học vụ của bạn tại lớp học phần này hiện không đủ điều kiện dự thi.',
                    enrollmentStatus: classEnrollmentRecord.status,
                });
            }
            return res.status(403).json({
                code: 'ROSTER_NOT_ENROLLED',
                message: 'Bạn không có tên trong danh sách sinh viên của lớp học phần này. Vui lòng liên hệ giảng viên nếu có sự nhầm lẫn.',
            });
        }

        if (!canStartQuizByAccess(quiz, participant) && !isEnrolledInClass) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: 'Bạn cần tham gia bài kiểm tra bằng mã hoặc liên kết trước khi bắt đầu.' });
        }

        const quizVersion = Number(quiz.content_version || 1);

        // Áp dụng quy chế thi thống nhất cho mọi bài thi: luôn đếm tổng số lượt thi
        // xuyên suốt mọi phiên bản đề (kể cả khi Admin chỉnh sửa đề sau khi SV đã thi).
        const [attemptRows] = await connection.query(
            `SELECT a.id, a.status
             FROM quiz_attempts a
             WHERE a.user_id = ? AND a.quiz_id = ?
             ORDER BY FIELD(a.status, 'in_progress', 'submitted', 'expired', 'invalidated'), a.started_at DESC
             FOR UPDATE`,
            [studentId, quizId]
        );

        if (Number(quiz.before_open || 0) === 1) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({
                code: 'EXAM_NOT_STARTED',
                message: 'Ca thi chưa đến thời gian mở.',
                openTime: quiz.open_time || quiz.open_at || null,
            });
        }

        if (Number(quiz.after_close || 0) === 1) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({
                code: 'EXAM_CLOSED',
                message: 'Ca thi đã kết thúc thời gian làm bài.',
                closeTime: quiz.close_time || quiz.close_at || null,
            });
        }

        const maxAttempts = Number(quiz.max_attempts || 0);
        const completedAttemptCount = attemptRows.filter((attempt) => (
            attempt.status === 'submitted'
            || attempt.status === 'expired'
            || attempt.status === 'invalidated'
        )).length;

        if (maxAttempts > 0 && completedAttemptCount >= maxAttempts) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: `Bạn đã dùng hết ${maxAttempts} lượt thi cho bài này.` });
        }

        const [result] = await connection.query(
            `INSERT INTO quiz_attempts (user_id, quiz_id, quiz_version, total_questions, status)
             VALUES (?, ?, ?, ?, 'in_progress')`,
            [studentId, quizId, quizVersion, quiz.question_count]
        );
        const attemptId = result.insertId;

        await createAttemptConfigSnapshot(connection, attemptId, quiz, antiCheatEnabled);

        if (participant) {
            await connection.query(
                `UPDATE quiz_participants
                 SET status = CASE WHEN status = 'submitted' THEN status ELSE 'in_progress' END,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE quiz_id = ? AND student_id = ?`,
                [quizId, studentId]
            );
        }

        const snapshotAttempt = { id: attemptId, quiz_id: quizId };
        let questions = await ensureAttemptQuestionSnapshot(connection, snapshotAttempt, {
            createFromQuiz: true,
            shuffleQuestions: !!quiz.shuffle_questions,
            shuffleOptions: !!quiz.shuffle_options,
        });
        await connection.query(
            `UPDATE quiz_attempts
             SET total_questions = ?
             WHERE id = ? AND status = 'in_progress'`,
            [questions.length, attemptId]
        );
        const activeAttempt = await loadInProgressAttemptSnapshot(connection, studentId, quizId);
        const device = await attemptSecurityService.resolveAttemptDeviceSession(
            connection,
            activeAttempt,
            null,
            { isNewAttempt: true }
        );
        const payload = await loadPlayableAttemptPayload(connection, activeAttempt, {
            deviceToken: device.deviceToken,
        });

        await connection.commit();
        transactionOpen = false;

        return res.json(payload);
    } catch (error) {
        if (connection && transactionOpen) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.submitQuiz = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const quizId = toPositiveInteger(req.params.id);
        const studentId = await getStudentId(req);
        const { attemptId, answers, deviceToken } = req.body;
        const safeAttemptId = toPositiveInteger(attemptId);

        if (!quizId || !safeAttemptId) {
            return res.status(400).json({ message: 'Thiếu mã lượt thi' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.started_at, a.quiz_version,
                    a.status, a.score, a.total_questions, a.correct_answers,
                    a.time_taken_seconds, a.result, a.submitted_at, a.submission_reason,
                    acs.quiz_title AS quizTitle,
                    acs.duration_minutes AS duration,
                    acs.passing_score,
                    acs.owner_user_id AS created_by,
                    acs.community_status,
                    acs.quiz_type,
                    acs.show_result_after,
                    acs.show_explanation,
                    acs.close_at,
                    acs.scoring_policy,
                    acs.negative_marking_rate,
                    acs.anti_cheat_enabled,
                    acs.max_tab_switches,
                    acs.violation_action,
                    GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                    CASE
                        WHEN acs.duration_minutes > 0
                         AND NOW() >= (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                        THEN 1 ELSE 0
                    END AS duration_expired,
                    CASE WHEN acs.close_at IS NOT NULL AND NOW() > acs.close_at THEN 1 ELSE 0 END AS quiz_closed,
                    CASE
                        WHEN (
                            CASE
                                WHEN acs.duration_minutes > 0 AND acs.close_at IS NOT NULL
                                THEN LEAST(
                                    (a.started_at + (acs.duration_minutes * INTERVAL '1 minute')),
                                    acs.close_at
                                )
                                WHEN acs.duration_minutes > 0
                                THEN (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                                ELSE acs.close_at
                            END
                        ) IS NULL THEN 0
                        ELSE GREATEST(
                            TIMESTAMPDIFF(
                                MICROSECOND,
                                CASE
                                    WHEN acs.duration_minutes > 0 AND acs.close_at IS NOT NULL
                                    THEN LEAST(
                                        (a.started_at + (acs.duration_minutes * INTERVAL '1 minute')),
                                        acs.close_at
                                    )
                                    WHEN acs.duration_minutes > 0
                                    THEN (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                                    ELSE acs.close_at
                                END,
                                NOW(3)
                            ) / 1000000,
                            0
                        )
                    END AS deadline_overdue_seconds
             FROM quiz_attempts a
             JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             WHERE a.id = ? AND a.user_id = ? AND a.quiz_id = ?
             LIMIT 1
             FOR UPDATE`,
            [safeAttemptId, studentId, quizId]
        );

        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Lượt thi không hợp lệ.' });
        }

        const attempt = attemptRows[0];
        const feedbackGate = buildFeedbackGate(attempt);

        if (attemptStateService.canReview(attempt)) {
            await connection.commit();
            transactionOpen = false;
            return res.json(buildSubmitResponse(attempt, feedbackGate));
        }

        if (!attemptStateService.canSubmit(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'submit');
            await connection.rollback();
            transactionOpen = false;
            return res.status(stateError.statusCode).json({
                code: stateError.code,
                message: stateError.message,
            });
        }

        const device = await attemptSecurityService.resolveAttemptDeviceSession(
            connection,
            attempt,
            deviceToken
        );
        if (!device.accepted) {
            await connection.commit();
            transactionOpen = false;
            return res.status(409).json({
                code: 'ATTEMPT_ACTIVE_ELSEWHERE',
                message: 'Lượt thi đang hoạt động trên thiết bị khác.',
            });
        }

        if (hasAttemptDeadlinePassed(attempt)) {
            if (isWithinSubmitGracePeriod(attempt)) {
                const finalizedAttempt = await finalizeLockedAttempt(connection, attempt, {
                    answers,
                    submissionReason: 'grace_period',
                });
                await notifyAttemptSubmitted(req, finalizedAttempt, connection);
                await connection.commit();
                transactionOpen = false;
                return res.json(buildSubmitResponse(finalizedAttempt, feedbackGate));
            }

            const deadlineResult = await finalizeDeadlineAttempt(connection, attempt);
            if (deadlineResult.autoSubmitted) {
                await notifyAttemptSubmitted(req, deadlineResult.attempt, connection);
            }
            await connection.commit();
            transactionOpen = false;
            if (deadlineResult.autoSubmitted) {
                return res.json(buildSubmitResponse(deadlineResult.attempt, feedbackGate));
            }
            return res.status(409).json({
                code: 'ATTEMPT_EXPIRED',
                message: getAttemptDeadlineMessage(attempt),
            });
        }

        const finalizedAttempt = await finalizeLockedAttempt(connection, attempt, {
            answers,
            submissionReason: 'student_submit',
        });
        await notifyAttemptSubmitted(req, finalizedAttempt, connection);
        await connection.commit();
        transactionOpen = false;

        return res.json(buildSubmitResponse(finalizedAttempt, feedbackGate));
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

exports.saveAnswer = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const studentId = await getStudentId(req);
        const {
            attemptId,
            questionId,
            selectedOptionId,
            selectedOptionIds,
            textAnswer,
            isFlagged,
            deviceToken,
        } = req.body;
        const safeAttemptId = toPositiveInteger(attemptId);
        const safeQuestionId = toPositiveInteger(questionId);
        const safeSelectedOptionId = toPositiveInteger(selectedOptionId);
        const safeSelectedOptionIds = [...new Set(
            (Array.isArray(selectedOptionIds) && selectedOptionIds.length
                ? selectedOptionIds
                : [safeSelectedOptionId])
                .map(toPositiveInteger)
                .filter(Boolean)
        )];
        const safeTextAnswer = String(textAnswer || '').trim().slice(0, 1000);

        if (!safeAttemptId || !safeQuestionId) {
            return res.status(400).json({ message: 'Dữ liệu câu trả lời không hợp lệ.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.started_at, a.quiz_version, a.status,
                    acs.quiz_title AS quizTitle,
                    acs.duration_minutes AS duration,
                    acs.passing_score,
                    acs.owner_user_id AS created_by,
                    acs.community_status,
                    acs.quiz_type,
                    acs.show_result_after,
                    acs.show_explanation,
                    acs.close_at,
                    acs.scoring_policy,
                    acs.negative_marking_rate,
                    acs.anti_cheat_enabled,
                    acs.max_tab_switches,
                    acs.violation_action,
                    GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                    CASE
                        WHEN acs.duration_minutes > 0
                         AND NOW() >= (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                        THEN 1 ELSE 0
                    END AS duration_expired,
                    CASE WHEN acs.close_at IS NOT NULL AND NOW() > acs.close_at THEN 1 ELSE 0 END AS quiz_closed
             FROM quiz_attempts a
             JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             WHERE a.id = ? AND a.user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [safeAttemptId, studentId]
        );

        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Lượt thi không hợp lệ.' });
        }

        const attempt = attemptRows[0];
        if (!attemptStateService.canSaveAnswer(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'save');
            await connection.rollback();
            transactionOpen = false;
            return res.status(stateError.statusCode).json({
                code: stateError.code,
                message: stateError.message,
            });
        }

        const device = await attemptSecurityService.resolveAttemptDeviceSession(
            connection,
            attempt,
            deviceToken
        );
        if (!device.accepted) {
            await connection.commit();
            transactionOpen = false;
            return res.status(409).json({
                code: 'ATTEMPT_ACTIVE_ELSEWHERE',
                message: 'Lượt thi đang hoạt động trên thiết bị khác.',
            });
        }

        if (hasAttemptDeadlinePassed(attempt)) {
            const deadlineResult = await finalizeDeadlineAttempt(connection, attempt);
            if (deadlineResult.autoSubmitted) {
                await notifyAttemptSubmitted(req, deadlineResult.attempt, connection);
            }
            await connection.commit();
            transactionOpen = false;
            if (deadlineResult.autoSubmitted) {
                return res.status(409).json({
                    code: 'ATTEMPT_AUTO_SUBMITTED',
                    message: 'Đã hết thời gian. Hệ thống đã tự động nộp các đáp án đã lưu.',
                    result: buildSubmitResponse(deadlineResult.attempt, buildFeedbackGate(attempt)),
                });
            }
            return res.status(409).json({
                code: 'ATTEMPT_EXPIRED',
                message: getAttemptDeadlineMessage(attempt),
            });
        }

        const snapshotQuestions = await ensureAttemptQuestionSnapshot(connection, attempt);
        const snapshotQuestion = snapshotQuestions.find(
            (question) => Number(question.id) === safeQuestionId
        );
        if (!snapshotQuestion) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(400).json({ message: 'Câu hỏi không thuộc lượt thi này.' });
        }

        const optionMap = await loadSnapshotOptionMap(connection, attempt.id);
        const questionOptions = optionMap.get(safeQuestionId) || new Map();
        for (const selectedId of safeSelectedOptionIds) {
            if (!questionOptions.has(selectedId)) {
                await connection.rollback();
                transactionOpen = false;
                return res.status(400).json({ message: 'Đáp án không thuộc câu hỏi trong lượt thi.' });
            }
        }
        if (
            snapshotQuestion.questionType !== 'multiple_choice'
            && safeSelectedOptionIds.length > 1
        ) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(400).json({ message: 'Câu hỏi này chỉ chấp nhận một đáp án.' });
        }
        const snapshotOption = safeSelectedOptionIds.length
            ? questionOptions.get(safeSelectedOptionIds[0])
            : null;

        await connection.query(
            `INSERT INTO attempt_answers (
                attempt_id, question_id, selected_option_id,
                attempt_question_snapshot_id, selected_option_snapshot_id,
                selected_option_snapshot_ids, text_answer,
                is_flagged, answered_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
             ON CONFLICT (attempt_id, question_id) DO UPDATE SET
                selected_option_id = EXCLUDED.selected_option_id,
                attempt_question_snapshot_id = EXCLUDED.attempt_question_snapshot_id,
                selected_option_snapshot_id = EXCLUDED.selected_option_snapshot_id,
                selected_option_snapshot_ids = EXCLUDED.selected_option_snapshot_ids,
                text_answer = EXCLUDED.text_answer,
                is_flagged = EXCLUDED.is_flagged,
                answered_at = NOW()`,
            [
                safeAttemptId,
                snapshotQuestion.originalQuestionId,
                snapshotOption?.originalOptionId || null,
                safeQuestionId,
                snapshotOption?.id || null,
                safeSelectedOptionIds.length ? JSON.stringify(safeSelectedOptionIds) : null,
                safeTextAnswer || null,
                isFlagged ? 1 : 0,
            ]
        );

        const [clockRows] = await connection.query('SELECT NOW(3) AS server_now');
        await connection.commit();
        transactionOpen = false;
        return res.json({
            success: true,
            serverNow: clockRows[0].server_now,
            deviceToken: device.deviceToken,
            deviceWarning: device.mismatch,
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

exports.logQuizSecurityEvent = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const {
            attemptId,
            quizId,
            deviceToken,
            eventType,
            metadata = {},
        } = req.body;

        if (!attemptId) return res.status(400).json({ message: 'Thiếu mã lượt thi.' });
        if (!SECURITY_EVENT_TYPES.has(eventType)) return res.status(400).json({ message: 'Sự kiện bảo mật không hợp lệ.' });

        const result = await attemptSecurityService.recordSecurityEvent({
            attemptId: toPositiveInteger(attemptId),
            studentId,
            quizId: toPositiveInteger(quizId),
            deviceToken,
            eventType,
            metadata,
            requestUserEmail: req.user?.email,
        });

        if (result.statusCode) {
            return res.status(result.statusCode).json({
                code: result.code,
                message: result.message,
            });
        }

        let enforcement = null;
        if (result.enforcement?.action === 'auto_submit') {
            enforcement = {
                action: 'auto_submit',
                result: buildSubmitResponse(
                    result.enforcement.attempt,
                    buildFeedbackGate(result.enforcement.attempt)
                ),
            };
        } else if (result.enforcement?.action === 'lock') {
            enforcement = {
                action: 'lock',
                code: 'ATTEMPT_INVALIDATED',
                message: 'Lượt thi đã bị khóa do vượt ngưỡng chống gian lận.',
            };
        }

        return res.json({
            success: true,
            message: 'Đã ghi nhận sự kiện an ninh.',
            duplicateSkipped: result.duplicateSkipped,
            violationLevel: result.violationLevel,
            counts: {
                tabSwitches: result.counts.tab_switch_count,
                copyCount: result.counts.copy_count,
                rightClicks: result.counts.right_click_count,
                fullscreenExits: result.counts.fullscreen_exits,
            },
            securitySummary: result.securitySummary,
            serverNow: result.serverNow,
            deviceToken: result.deviceToken,
            deviceWarning: result.deviceWarning,
            enforcement,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                code: error.code,
                message: error.message,
            });
        }
        next(error);
    }
};

exports.recordQuizHeartbeat = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const {
            attemptId,
            deviceToken,
            visibilityState,
            fullscreen,
        } = req.body;
        const safeAttemptId = toPositiveInteger(attemptId);

        if (!safeAttemptId) {
            return res.status(400).json({ message: 'Thiếu mã lượt thi.' });
        }
        if (!['visible', 'hidden'].includes(visibilityState)) {
            return res.status(400).json({ message: 'Trạng thái hiện diện không hợp lệ.' });
        }

        const result = await attemptSecurityService.recordHeartbeat({
            attemptId: safeAttemptId,
            studentId,
            deviceToken,
            visibilityState,
            fullscreen: !!fullscreen,
        });
        if (result.statusCode) {
            return res.status(result.statusCode).json({
                code: result.code,
                message: result.message,
            });
        }

        return res.json({
            success: true,
            serverNow: result.serverNow,
            gapRecordedSeconds: result.gapRecordedSeconds,
            deviceToken: result.deviceToken,
            deviceWarning: result.deviceWarning,
            securitySummary: result.securitySummary,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                code: error.code,
                message: error.message,
            });
        }
        next(error);
    }
};

// ─── Review Attempt (respect feedback visibility) ─
exports.reviewAttempt = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const attemptId = req.params.attemptId;

        // Verify attempt belongs to student and is submitted
        // Kết hợp thêm quiz_settings & quizzes hiện tại để ngay khi Giảng viên/Admin bấm Trả điểm
        // hoặc mở hiển thị kết quả, sinh viên F5 sẽ thấy điểm & đáp án ngay (không lệ thuộc snapshot cũ).
        const [attemptRows] = await db.query(
            `SELECT a.*,
                    acs.quiz_title AS quizTitle,
                    acs.exam_set_code AS examSetCode,
                    acs.duration_minutes AS duration,
                    acs.passing_score,
                    acs.community_status,
                    acs.quiz_type,
                    acs.exam_type,
                    acs.access_type,
                    acs.show_result_after,
                    acs.show_explanation,
                    COALESCE(q.close_time, qs.close_at, acs.close_at) AS close_at,
                    qs.show_result_after AS live_show_result_after,
                    qs.show_explanation AS live_show_explanation,
                    acs.snapshot_source,
                    a.submission_reason,
                    a.expiration_reason,
                    a.invalidated_at,
                    a.invalidated_by,
                    a.invalidation_reason
             FROM quiz_attempts a
             JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             LEFT JOIN quizzes q ON q.id = a.quiz_id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = a.quiz_id
             WHERE a.id = ? AND a.user_id = ?
             LIMIT 1`,
            [attemptId, studentId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Không tìm thấy kết quả bài thi.' });
        }

        const attempt = attemptRows[0];
        if (!attemptStateService.canReview(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'review');
            return res.status(stateError.statusCode).json({
                code: stateError.code,
                message: stateError.message,
            });
        }
        const liveGate = buildFeedbackGate({
            show_result_after: attempt.live_show_result_after ?? attempt.show_result_after,
            show_explanation: attempt.live_show_explanation ?? attempt.show_explanation,
            close_at: attempt.close_at,
        });
        const snapshotGate = buildFeedbackGate(attempt);
        const feedbackGate = liveGate.canReviewAnswers ? liveGate : snapshotGate;

        if (!feedbackGate.canReviewAnswers) {
            return res.json({
                success: true,
                canReviewAnswers: false,
                feedbackStatus: feedbackGate.feedbackStatus,
                message: feedbackGate.feedbackMessage,
                attempt: buildStudentAttemptPayload(attempt, feedbackGate),
                questions: [],
                retakePolicy: {
                    canRetake: false,
                    isPracticeMode: false,
                },
                leaderboard: [],
            });
        }

        // Lời giải chỉ đi kèm khi bài đã nộp, đã được phép xem đáp án, và giảng
        // viên bật show_explanation cho lượt thi này (giá trị lấy từ snapshot).
        // Không trả nhãn mã CLO trên từng câu hỏi cho phía Sinh viên để bảo mật ma trận đặc tả đề.
        let questions = await loadSnapshotQuestions(db, attempt.id, {
            includeExplanation: !!attempt.show_explanation,
            includeCloSnapshot: false,
        });
        if (questions.length > 0) {
            const [answerRows] = await db.query(
                `SELECT attempt_question_snapshot_id AS questionId,
                        selected_option_snapshot_id AS selectedOptionId,
                        selected_option_snapshot_ids AS selectedOptionIds,
                        text_answer AS textAnswer,
                        is_correct AS studentIsCorrect
                 FROM attempt_answers
                 WHERE attempt_id = ?`,
                [attempt.id]
            );
            const answersByQuestion = new Map(
                answerRows.map((answer) => [Number(answer.questionId), answer])
            );
            questions = questions.map((question) => {
                const answer = answersByQuestion.get(Number(question.id)) || {};
                return {
                    ...question,
                    selected_option_id: answer.selectedOptionId ?? null,
                    selected_option_ids: Array.isArray(answer.selectedOptionIds)
                        ? answer.selectedOptionIds.map(Number)
                        : (() => {
                            try {
                                const parsed = JSON.parse(answer.selectedOptionIds || '[]');
                                return Array.isArray(parsed) ? parsed.map(Number) : [];
                            } catch {
                                return answer.selectedOptionId ? [Number(answer.selectedOptionId)] : [];
                            }
                        })(),
                    text_answer: answer.textAnswer || '',
                    studentIsCorrect: answer.studentIsCorrect ?? null,
                };
            });
            questions = await attachReviewOptions(db, attempt.id, questions);
        }

        const [[quizMetaRows], [allRankedRows], [myAttemptCountRows]] = await Promise.all([
            db.query(
                `SELECT q.status AS quizStatus,
                        q.exam_type AS examType,
                        q.quiz_type AS quizType,
                        COALESCE(q.open_time, qs.open_at) AS openTime,
                        COALESCE(q.close_time, qs.close_at) AS closeTime,
                        COALESCE(qs.max_attempts, 0) AS maxAttempts,
                        co.code AS courseCode,
                        co.name AS courseName,
                        cc.class_code AS classCode,
                        cc.class_name AS className,
                        ac.name AS componentName
                 FROM quizzes q
                 LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                 LEFT JOIN course_classes cc ON cc.id = q.class_id
                 LEFT JOIN courses co ON co.id = COALESCE(q.course_id, cc.course_id)
                 LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
                 WHERE q.id = ?
                 LIMIT 1`,
                [attempt.quiz_id]
            ),
            db.query(
                `SELECT ranked.attemptId, u.name, ranked.score, ranked.correct_answers,
                        ranked.total_questions, ranked.time_taken_seconds, ranked.user_id
                 FROM (
                     SELECT a.id AS attemptId, a.score, a.correct_answers, a.total_questions,
                            a.time_taken_seconds, a.user_id, a.submitted_at,
                            ROW_NUMBER() OVER (
                                PARTITION BY a.user_id
                                ORDER BY a.score DESC,
                                         COALESCE(a.time_taken_seconds, 2147483647) ASC,
                                         a.submitted_at ASC,
                                         a.id ASC
                            ) AS bestRank
                     FROM quiz_attempts a
                     WHERE a.quiz_id = ? AND a.status = 'submitted' AND a.invalidated_at IS NULL
                 ) ranked
                 JOIN users u ON u.id = ranked.user_id
                 WHERE ranked.bestRank = 1
                 ORDER BY ranked.score DESC,
                          COALESCE(ranked.time_taken_seconds, 2147483647) ASC,
                          ranked.submitted_at ASC,
                          ranked.attemptId ASC`,
                [attempt.quiz_id]
            ),
            db.query(
                `SELECT COUNT(*) AS completedCount
                 FROM quiz_attempts
                 WHERE quiz_id = ? AND user_id = ?
                   AND status IN ('submitted', 'expired', 'invalidated')`,
                [attempt.quiz_id, studentId]
            ),
        ]);

        const quizMeta = quizMetaRows[0] || {};
        const resolvedExamType = attempt.exam_type || quizMeta.examType || (attempt.quiz_type === 'practice' || quizMeta.quizType === 'practice' ? 'practice' : 'quiz');
        const isPracticeMode = resolvedExamType === 'practice' || attempt.quiz_type === 'practice';
        const maxAttempts = Number(quizMeta.maxAttempts || 0);
        const completedAttempts = Number(myAttemptCountRows[0]?.completedCount || 1);
        const nowTs = Date.now();
        const openTs = quizMeta.openTime ? new Date(quizMeta.openTime).getTime() : null;
        const closeTs = (quizMeta.closeTime || attempt.close_at) ? new Date(quizMeta.closeTime || attempt.close_at).getTime() : null;
        const isBeforeOpen = Number.isFinite(openTs) && nowTs < openTs;
        const isClosed = Number.isFinite(closeTs) && nowTs > closeTs;
        const isOfficialSingleAttempt = !isPracticeMode && maxAttempts <= 1;
        const hasRemainingAttempts = isOfficialSingleAttempt
            ? completedAttempts < 1
            : (maxAttempts === 0 || completedAttempts < maxAttempts);
        const canRetake = quizMeta.quizStatus === 'published' && !isBeforeOpen && !isClosed && hasRemainingAttempts;

        const totalParticipants = allRankedRows.length;
        const canShowClassComparison = totalParticipants >= 10;
        const participantScores = allRankedRows.map((item) => Number(item.score || 0));
        const rawClassAverageScore = totalParticipants > 0
            ? Math.round((participantScores.reduce((sum, val) => sum + val, 0) / totalParticipants) * 10) / 10
            : Number(attempt.score || 0);
        const rawHighestScore = totalParticipants > 0
            ? Math.max(...participantScores)
            : Number(attempt.score || 0);
        const myIndex = allRankedRows.findIndex((item) => Number(item.user_id) === studentId);
        const rawMyRank = myIndex >= 0 ? myIndex + 1 : null;
        const rawTopPercent = rawMyRank && totalParticipants > 0
            ? Math.max(1, Math.round((rawMyRank / totalParticipants) * 100))
            : null;

        // NFR09 (Luật 91/2025): Chỉ công bố thống kê so sánh & xếp hạng lớp khi có >= 10 sinh viên nộp bài
        const classBenchmark = {
            totalParticipants,
            canShowClassComparison,
            classAverageScore: canShowClassComparison ? rawClassAverageScore : null,
            highestScore: canShowClassComparison ? rawHighestScore : null,
            myBestScore: myIndex >= 0 ? Number(allRankedRows[myIndex].score || 0) : Number(attempt.score || 0),
            myRank: canShowClassComparison ? rawMyRank : null,
            topPercent: canShowClassComparison ? rawTopPercent : null,
            isPracticeMode,
        };

        const retakePolicy = {
            canRetake,
            isPracticeMode,
            examType: resolvedExamType,
            maxAttempts,
            completedAttempts,
            isClosed,
            isBeforeOpen,
            courseCode: quizMeta.courseCode || null,
            courseName: quizMeta.courseName || null,
            classCode: quizMeta.classCode || null,
            className: quizMeta.className || null,
            componentName: quizMeta.componentName || null,
        };

        const leaderboard = isPracticeMode && canShowClassComparison
            ? allRankedRows.slice(0, 10).map((l) => ({
                ...l,
                isMe: Number(l.user_id) === studentId,
                time: formatDuration(Number(l.time_taken_seconds || 0)),
            }))
            : [];

        let cloAttainment = null;
        try {
            cloAttainment = await attainmentService.calculateAttemptCloAttainment(attempt.id, studentId);
        } catch (err) {
            console.error('Lỗi tính toán CLO cho sinh viên:', err);
        }

        res.json({
            success: true,
            canReviewAnswers: true,
            feedbackStatus: feedbackGate.feedbackStatus,
            message: feedbackGate.feedbackMessage,
            historicalVersion: false,
            attempt: buildStudentAttemptPayload(attempt, feedbackGate, true),
            questions,
            cloAttainment,
            classBenchmark,
            retakePolicy,
            leaderboard,
        });
    } catch (error) {
        next(error);
    }
};
