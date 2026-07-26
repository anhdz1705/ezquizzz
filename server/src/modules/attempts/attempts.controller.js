const db = require('../../infrastructure/database/pool');
const attemptStateService = require('./attemptState');
const { canStartQuizByAccess } = require('../quizzes/joinCode.service');
const communityReviewService = require('../community/reviews.service');
const { formatDuration, buildFeedbackGate } = require('../dashboards/studentDashboards.service');
const {
    SECURITY_EVENT_TYPES,
    EVENT_COUNT_FIELD,
    buildSecuritySummary,
    calculateViolationLevel,
    parseSecurityLog,
    sanitizeSecurityMetadata,
} = require('../../shared/antiCheatUtils');
const {
    formatReadableDuration,
    safeEnsureExamSession,
    buildStudentAttemptPayload,
    toPositiveInteger,
    buildSubmitResponse,
    hasAttemptDeadlinePassed,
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

// 6 handler luồng làm bài (info/start/submit/save-answer/security-event/review) —
// move nguyên văn từ studentDashboardController (ARCH-022, file gốc đã xóa).
// getStudentId là bản copy riêng của module (tiền lệ join.controller).

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản học viên để truy cập.');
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
                    q.quiz_type, q.community_status,
                    (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted') AS participants,
                    COALESCE((SELECT ROUND(AVG(qa.score)/20, 1) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status = 'submitted'), 4.0) AS rating
             FROM quizzes q
             JOIN quiz_categories c ON c.id = q.category_id
             WHERE q.id = ? AND q.status = 'published'
             LIMIT 1`,
            [quizId]
        );

        if (!quizRows.length) {
            return res.status(404).json({ message: 'Không tìm thấy bài thi hoặc bài thi chưa được công khai.' });
        }

        const quiz = quizRows[0];
        if (quiz.quiz_type === 'practice' && quiz.community_status !== 'approved') {
            return res.status(404).json({ message: 'Quiz cộng đồng này chưa được Admin phê duyệt.' });
        }

        // Get quiz settings
        const [settingsRows] = await db.query('SELECT * FROM quiz_settings WHERE quiz_id = ?', [quizId]);
        const settings = settingsRows[0] || {};

        const [[attemptCountRows], [inProgressRows], [attemptHistoryRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS count FROM quiz_attempts WHERE user_id = ? AND quiz_id = ? AND status = 'submitted'`,
                [studentId, quizId]
            ),
            db.query(
                `SELECT a.id, a.started_at,
                        TIMESTAMPDIFF(SECOND, a.started_at, NOW()) AS elapsedSeconds,
                        (SELECT COUNT(DISTINCT aa.question_id)
                         FROM attempt_answers aa
                         WHERE aa.attempt_id = a.id AND aa.selected_option_id IS NOT NULL) AS savedAnswerCount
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

        const attemptHistory = attemptHistoryRows.map((attempt) => ({
            ...attempt,
            score: Number(attempt.score || 0),
            correctAnswers: Number(attempt.correctAnswers || 0),
            totalQuestions: Number(attempt.totalQuestions || 0),
            timeTakenSeconds: Number(attempt.timeTakenSeconds || 0),
            duration: formatReadableDuration(Number(attempt.timeTakenSeconds || 0)),
            statusLabel: attempt.result === 'passed' ? 'Đạt' : 'Chưa đạt',
        }));
        const latestSubmittedAttempt = attemptHistory[0] || null;

        res.json({
            success: true,
            data: {
                ...quiz,
                participants: Number(quiz.participants),
                rating: Number(quiz.rating),
                isNew,
                progress,
                personalStatus,
                personalStatusLabel,
                remainingAttempts,
                latestSubmittedAttemptId: latestSubmittedAttempt?.attemptId || null,
                latestScore: latestSubmittedAttempt?.score ?? null,
                bestScore: attemptHistory.reduce((best, attempt) => Math.max(best, attempt.score), 0),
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

        if (!quizId) {
            return res.status(400).json({ message: 'Ma bai thi khong hop le.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        let finalizedExistingAttempt = false;
        let existingAttempt = await loadInProgressAttemptSnapshot(connection, studentId, quizId);
        if (
            existingAttempt
            && attemptStateService.canResume(existingAttempt)
            && !hasAttemptDeadlinePassed(existingAttempt)
        ) {
            const payload = await loadPlayableAttemptPayload(connection, existingAttempt);
            await connection.commit();
            transactionOpen = false;
            try {
                await safeEnsureExamSession(existingAttempt.id);
            } catch {
                // Anti-cheat session rows are optional compatibility data.
            }
            return res.json(payload);
        }
        if (existingAttempt) {
            const deadlineResult = await finalizeDeadlineAttempt(connection, existingAttempt);
            if (deadlineResult.autoSubmitted) {
                await notifyAttemptSubmitted(req, deadlineResult.attempt, connection);
            }
            finalizedExistingAttempt = true;
        }

        const [quizRows] = await connection.query(
            `SELECT q.id, q.title, q.status, q.duration, q.passing_score,
                    q.question_count, q.join_code,
                    q.join_enabled, q.access_type, q.quiz_type, q.community_status,
                    q.community_version, q.created_by,
                    qs.open_at, qs.close_at, qs.max_attempts,
                    qs.shuffle_questions, qs.shuffle_options,
                    qs.show_result_after, qs.show_explanation,
                    qs.anti_cheat_enabled, qs.max_tab_switches, qs.fullscreen_mode,
                    CASE WHEN qs.open_at IS NOT NULL AND NOW() < qs.open_at THEN 1 ELSE 0 END AS before_open,
                    CASE WHEN qs.close_at IS NOT NULL AND NOW() > qs.close_at THEN 1 ELSE 0 END AS after_close
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE q.id = ?
             LIMIT 1
             FOR UPDATE`,
            [quizId]
        );

        if (!quizRows.length || quizRows[0].status !== 'published') {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Bai thi khong ton tai hoac chua duoc cong khai.' });
        }

        const quiz = quizRows[0];
        let antiCheatEnabled = !!quiz.anti_cheat_enabled;
        if (antiCheatEnabled && quiz.created_by) {
            const [entitlementRows] = await connection.query(
                `SELECT COALESCE(MAX(p.can_use_advanced_anticheat), 0) AS can_use_advanced_anticheat
                 FROM user_subscriptions us
                 JOIN subscription_plans p ON p.id = us.plan_id
                 WHERE us.user_id = ?
                   AND us.status = 'active'
                   AND p.is_active = TRUE
                   AND (us.expires_at IS NULL OR us.expires_at > NOW())`,
                [quiz.created_by]
            );
            antiCheatEnabled = Number(entitlementRows[0]?.can_use_advanced_anticheat || 0) === 1;
        }
        const [participantRows] = await connection.query(
            `SELECT status, joined_at, updated_at
             FROM quiz_participants
             WHERE quiz_id = ? AND student_id = ?
             LIMIT 1
             FOR UPDATE`,
            [quizId, studentId]
        );
        const participant = participantRows[0] || null;

        if (!canStartQuizByAccess(quiz, participant)) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: 'Ban can tham gia bai kiem tra bang ma/link truoc khi bat dau.' });
        }

        const quizVersion = Number(quiz.community_version || 1);
        existingAttempt = await loadInProgressAttemptSnapshot(connection, studentId, quizId);
        if (
            existingAttempt
            && attemptStateService.canResume(existingAttempt)
            && !hasAttemptDeadlinePassed(existingAttempt)
        ) {
            const payload = await loadPlayableAttemptPayload(connection, existingAttempt);
            await connection.commit();
            transactionOpen = false;
            try {
                await safeEnsureExamSession(existingAttempt.id);
            } catch {
                // Anti-cheat session rows are optional compatibility data.
            }
            return res.json(payload);
        }
        if (existingAttempt) {
            const deadlineResult = await finalizeDeadlineAttempt(connection, existingAttempt);
            if (deadlineResult.autoSubmitted) {
                await notifyAttemptSubmitted(req, deadlineResult.attempt, connection);
            }
            finalizedExistingAttempt = true;
        }

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.status
             FROM quiz_attempts a
             WHERE a.user_id = ? AND a.quiz_id = ? AND a.quiz_version = ?
             ORDER BY FIELD(a.status, 'in_progress', 'submitted', 'expired', 'invalidated'), a.started_at DESC
             FOR UPDATE`,
            [studentId, quizId, quizVersion]
        );

        if (Number(quiz.before_open || 0) === 1) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: 'Bai thi chua den thoi gian mo.' });
        }

        if (Number(quiz.after_close || 0) === 1) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: 'Bai thi da dong.' });
        }

        const maxAttempts = Number(quiz.max_attempts || 0);
        const completedAttemptCount = attemptRows.filter((attempt) => (
            attempt.status === 'submitted' || attempt.status === 'expired'
        )).length;

        if (maxAttempts > 0 && completedAttemptCount >= maxAttempts) {
            if (finalizedExistingAttempt) await connection.commit();
            else await connection.rollback();
            transactionOpen = false;
            return res.status(403).json({ message: `Ban da dung het ${maxAttempts} luot thi cho bai nay.` });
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
        const payload = await loadPlayableAttemptPayload(connection, activeAttempt);

        await connection.commit();
        transactionOpen = false;

        try {
            await safeEnsureExamSession(attemptId);
        } catch {
            // Anti-cheat session rows are optional compatibility data.
        }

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
        const { attemptId, answers } = req.body;
        const safeAttemptId = toPositiveInteger(attemptId);

        if (!quizId || !safeAttemptId) {
            return res.status(400).json({ message: 'Thieu ma luot thi.' });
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
                    GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                    CASE
                        WHEN acs.duration_minutes > 0
                         AND NOW() >= DATE_ADD(a.started_at, INTERVAL acs.duration_minutes MINUTE)
                        THEN 1 ELSE 0
                    END AS duration_expired,
                    CASE WHEN acs.close_at IS NOT NULL AND NOW() > acs.close_at THEN 1 ELSE 0 END AS quiz_closed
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
            return res.status(404).json({ message: 'Luot thi khong hop le.' });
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

        if (hasAttemptDeadlinePassed(attempt)) {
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
        const { attemptId, questionId, selectedOptionId, isFlagged } = req.body;
        const safeAttemptId = toPositiveInteger(attemptId);
        const safeQuestionId = toPositiveInteger(questionId);
        const safeSelectedOptionId = toPositiveInteger(selectedOptionId);

        if (!safeAttemptId || !safeQuestionId) {
            return res.status(400).json({ message: 'Du lieu cau tra loi khong hop le.' });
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
                    GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                    CASE
                        WHEN acs.duration_minutes > 0
                         AND NOW() >= DATE_ADD(a.started_at, INTERVAL acs.duration_minutes MINUTE)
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
            return res.status(404).json({ message: 'Luot thi khong hop le.' });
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
                    message: 'Da het thoi gian. He thong da tu dong nop cac dap an duoc luu.',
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
            return res.status(400).json({ message: 'Cau hoi khong thuoc luot thi nay.' });
        }

        let snapshotOption = null;
        if (safeSelectedOptionId) {
            const optionMap = await loadSnapshotOptionMap(connection, attempt.id);
            snapshotOption = optionMap.get(safeQuestionId)?.get(safeSelectedOptionId) || null;
            if (!snapshotOption) {
                await connection.rollback();
                transactionOpen = false;
                return res.status(400).json({ message: 'Dap an khong thuoc cau hoi trong luot thi.' });
            }
        }

        await connection.query(
            `INSERT INTO attempt_answers (
                attempt_id, question_id, selected_option_id,
                attempt_question_snapshot_id, selected_option_snapshot_id,
                is_flagged, answered_at
             ) VALUES (?, ?, ?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE
                selected_option_id = VALUES(selected_option_id),
                attempt_question_snapshot_id = VALUES(attempt_question_snapshot_id),
                selected_option_snapshot_id = VALUES(selected_option_snapshot_id),
                is_flagged = VALUES(is_flagged),
                answered_at = NOW()`,
            [
                safeAttemptId,
                snapshotQuestion.originalQuestionId,
                snapshotOption?.originalOptionId || null,
                safeQuestionId,
                snapshotOption?.id || null,
                isFlagged ? 1 : 0,
            ]
        );

        await connection.commit();
        transactionOpen = false;
        return res.json({ success: true });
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
        const { attemptId, quizId, eventType, metadata = {} } = req.body;

        if (!attemptId) return res.status(400).json({ message: 'Thiếu mã lượt thi.' });
        if (!SECURITY_EVENT_TYPES.has(eventType)) return res.status(400).json({ message: 'Sự kiện bảo mật không hợp lệ.' });

        const [attemptRows] = await db.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.status,
                    COALESCE(acs.max_tab_switches, 5) AS max_tab_switches
             FROM quiz_attempts a
             JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
             WHERE a.id = ? AND a.user_id = ?
             LIMIT 1`,
            [attemptId, studentId]
        );
        if (!attemptRows.length) {
            return res.status(404).json({ message: 'Lượt thi không hợp lệ hoặc đã nộp.' });
        }
        const attempt = attemptRows[0];
        if (!attemptStateService.canSaveAnswer(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'save');
            return res.status(stateError.statusCode).json({
                code: stateError.code,
                message: stateError.message,
            });
        }
        if (quizId && Number(quizId) !== Number(attempt.quiz_id)) {
            return res.status(403).json({ message: 'Lượt thi không thuộc bài thi này.' });
        }

        const sessionAvailable = await safeEnsureExamSession(attemptId);
        if (!sessionAvailable) {
            return res.json({ success: true, skipped: true });
        }

        const [sessionRows] = await db.query(
            `SELECT tab_switch_count, copy_count, right_click_count, fullscreen_exits, violation_level, log_data
             FROM exam_sessions
             WHERE attempt_id = ?
             LIMIT 1`,
            [attemptId]
        );
        const current = sessionRows[0] || {};
        const counts = {
            tab_switch_count: Number(current.tab_switch_count || 0),
            copy_count: Number(current.copy_count || 0),
            right_click_count: Number(current.right_click_count || 0),
            fullscreen_exits: Number(current.fullscreen_exits || 0),
        };

        const logData = parseSecurityLog(current.log_data);
        const now = new Date();
        const lastSameEvent = [...logData].reverse().find((item) => item?.eventType === eventType);
        const lastSameTime = lastSameEvent ? new Date(lastSameEvent.eventTime || lastSameEvent.createdAt).getTime() : 0;
        const duplicateTooSoon = lastSameTime && now.getTime() - lastSameTime < 1500;

        if (!duplicateTooSoon) {
            const countField = EVENT_COUNT_FIELD[eventType];
            if (countField) counts[countField] += 1;
        }

        logData.push({
            eventType,
            eventTime: now.toISOString(),
            metadata: sanitizeSecurityMetadata(metadata),
            createdAt: now.toISOString(),
        });

        const violationLevel = calculateViolationLevel(counts);
        const securitySummary = buildSecuritySummary(counts, violationLevel);

        await db.query(
            `UPDATE exam_sessions
             SET quiz_id = COALESCE(quiz_id, ?),
                 student_id = COALESCE(student_id, ?),
                 tab_switch_count = ?,
                 copy_count = ?,
                 right_click_count = ?,
                 fullscreen_exits = ?,
                 violation_level = ?,
                 log_data = ?
             WHERE attempt_id = ?`,
            [
                attempt.quiz_id,
                attempt.user_id,
                counts.tab_switch_count,
                counts.copy_count,
                counts.right_click_count,
                counts.fullscreen_exits,
                violationLevel,
                JSON.stringify(logData.slice(-80)),
                attemptId,
            ]
        );

        res.json({
            success: true,
            message: 'Security event recorded',
            duplicateSkipped: !!duplicateTooSoon,
            violationLevel,
            counts: {
                tabSwitches: counts.tab_switch_count,
                copyCount: counts.copy_count,
                rightClicks: counts.right_click_count,
                fullscreenExits: counts.fullscreen_exits,
            },
            securitySummary,
        });
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
            return res.json({ success: true, skipped: true });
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
        const [attemptRows] = await db.query(
            `SELECT a.*,
                    acs.quiz_title AS quizTitle,
                    acs.passing_score,
                    acs.community_status,
                    acs.quiz_type,
                    acs.access_type,
                    acs.show_result_after,
                    acs.show_explanation,
                    acs.close_at,
                    acs.snapshot_source,
                    a.submission_reason,
                    a.expiration_reason,
                    a.invalidated_at,
                    a.invalidated_by,
                    a.invalidation_reason
             FROM quiz_attempts a
             JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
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
        const feedbackGate = buildFeedbackGate(attempt);

        if (!feedbackGate.canReviewAnswers) {
            return res.json({
                success: true,
                canReviewAnswers: false,
                feedbackStatus: feedbackGate.feedbackStatus,
                message: feedbackGate.feedbackMessage,
                attempt: buildStudentAttemptPayload(attempt, feedbackGate),
                questions: [],
                leaderboard: [],
            });
        }

        const [currentQuizRows] = await db.query(
            `SELECT community_status, community_version
             FROM quizzes
             WHERE id = ?
             LIMIT 1`,
            [attempt.quiz_id]
        );
        const currentQuiz = currentQuizRows[0] || null;
        const isHistoricalCommunityVersion = attempt.quiz_type === 'practice'
            && (
                !currentQuiz
                || Number(attempt.quiz_version || 1) !== Number(currentQuiz.community_version || 1)
            );
        // Lời giải chỉ đi kèm khi bài đã nộp, đã được phép xem đáp án, và giảng
        // viên bật show_explanation cho lượt thi này (giá trị lấy từ snapshot).
        let questions = await loadSnapshotQuestions(db, attempt.id, {
            includeExplanation: !!attempt.show_explanation,
        });
        if (questions.length > 0) {
            const [answerRows] = await db.query(
                `SELECT attempt_question_snapshot_id AS questionId,
                        selected_option_snapshot_id AS selectedOptionId,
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
                    studentIsCorrect: answer.studentIsCorrect ?? null,
                };
            });
            questions = await attachReviewOptions(db, attempt.id, questions);
        }

        // Get leaderboard for this quiz (top 10)
        const [leaderboard] = await db.query(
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
                 WHERE a.quiz_id = ? AND a.quiz_version = ? AND a.status = 'submitted'
             ) ranked
             JOIN users u ON u.id = ranked.user_id
             WHERE ranked.bestRank = 1
             ORDER BY ranked.score DESC,
                      COALESCE(ranked.time_taken_seconds, 2147483647) ASC,
                      ranked.submitted_at ASC,
                      ranked.attemptId ASC
             LIMIT 10`,
            [attempt.quiz_id, Number(attempt.quiz_version || 1)]
        );

        let communityFeedback = null;
        if (
            attempt.quiz_type === 'practice'
            && currentQuiz?.community_status === 'approved'
            && !isHistoricalCommunityVersion
        ) {
            communityFeedback = await communityReviewService.getReviewOverview(
                Number(attempt.quiz_id),
                Number(studentId),
                { limit: 5 }
            );
        }

        res.json({
            success: true,
            canReviewAnswers: true,
            feedbackStatus: feedbackGate.feedbackStatus,
            message: feedbackGate.feedbackMessage,
            historicalVersion: isHistoricalCommunityVersion,
            attempt: buildStudentAttemptPayload(attempt, feedbackGate, true),
            questions,
            communityFeedback,
            leaderboard: leaderboard.map(l => ({
                ...l,
                isMe: l.user_id === studentId,
                time: formatDuration(Number(l.time_taken_seconds || 0)),
            })),
        });
    } catch (error) {
        next(error);
    }
};
