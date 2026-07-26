const db = require('../../infrastructure/database/pool');
const attemptStateService = require('./attemptState');
const { safeCreateNotification } = require('../notifications/notifications.service');
const {
    loadSnapshotOptionMap,
    ensureAttemptQuestionSnapshot,
    getAttemptElapsedSeconds,
} = require('./attemptSnapshots.repository');

// Vòng đời attempt (idempotent submit, chốt điểm trong row-lock, deadline) —
// move nguyên văn từ studentDashboardController (ARCH-022).

function formatReadableDuration(seconds = 0) {
    const safeSeconds = Math.max(Number(seconds || 0), 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainSeconds = safeSeconds % 60;
    return `${minutes}p ${String(remainSeconds).padStart(2, '0')}s`;
}

async function safeEnsureExamSession(attemptId) {
    try {
        await db.query(
            `INSERT INTO exam_sessions (attempt_id, quiz_id, student_id, log_data)
             SELECT id, quiz_id, user_id, ?
             FROM quiz_attempts
             WHERE id = ?
             ON DUPLICATE KEY UPDATE
                quiz_id = COALESCE(exam_sessions.quiz_id, VALUES(quiz_id)),
                student_id = COALESCE(exam_sessions.student_id, VALUES(student_id)),
                updated_at = updated_at`,
            [JSON.stringify([]), attemptId]
        );
        return true;
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
            try {
                await db.query(
                    `INSERT INTO exam_sessions (attempt_id, log_data)
                     VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE updated_at = updated_at`,
                    [attemptId, JSON.stringify([])]
                );
                return true;
            } catch (fallbackError) {
                if (fallbackError.code === 'ER_NO_SUCH_TABLE' || fallbackError.code === 'ER_BAD_FIELD_ERROR') {
                    return false;
                }
                throw fallbackError;
            }
        }
        throw error;
    }
}

function buildStudentAttemptPayload(attempt, gate, includeScore = false) {
    const canReviewAnswers = !!gate.canReviewAnswers;
    return {
        id: attempt.id,
        status: attempt.status,
        quizTitle: attempt.quizTitle,
        score: canReviewAnswers || includeScore ? Number(attempt.score) : null,
        correctAnswers: canReviewAnswers || includeScore ? Number(attempt.correct_answers) : null,
        totalQuestions: Number(attempt.total_questions),
        timeTakenSeconds: Number(attempt.time_taken_seconds),
        result: canReviewAnswers || includeScore ? attempt.result : null,
        passingScore: canReviewAnswers || includeScore ? Number(attempt.passing_score) : null,
        quizVersion: Number(attempt.quiz_version || 1),
        submittedAt: attempt.submitted_at,
        submissionReason: attempt.submission_reason || null,
        autoSubmitted: attempt.submission_reason === 'duration_elapsed'
            || attempt.submission_reason === 'quiz_closed',
        canReviewAnswers,
        feedbackStatus: gate.feedbackStatus,
        feedbackMessage: gate.feedbackMessage,
    };
}

function toPositiveInteger(value) {
    const numericValue = Number(value);
    return Number.isInteger(numericValue) && numericValue > 0 ? numericValue : null;
}

function buildSubmittedAnswerMap(answers, allowedQuestionIds) {
    const answerMap = new Map();
    if (!Array.isArray(answers)) return answerMap;

    for (const answer of answers) {
        const questionId = toPositiveInteger(answer?.questionId);
        if (!questionId || !allowedQuestionIds.has(questionId) || answerMap.has(questionId)) continue;

        answerMap.set(questionId, toPositiveInteger(answer?.selectedOptionId));
    }

    return answerMap;
}

function buildSubmitResponse(attempt, feedbackGate) {
    const canReviewAnswers = !!feedbackGate.canReviewAnswers;
    const submissionReason = attempt.submission_reason || 'student_submit';
    return {
        success: true,
        attemptId: attempt.id,
        status: attempt.status || attemptStateService.ATTEMPT_STATUS.SUBMITTED,
        score: canReviewAnswers ? Number(attempt.score || 0) : null,
        correctAnswers: canReviewAnswers ? Number(attempt.correct_answers || 0) : null,
        totalQuestions: Number(attempt.total_questions || 0),
        timeTakenSeconds: Number(attempt.time_taken_seconds || 0),
        result: canReviewAnswers ? attempt.result : null,
        passingScore: canReviewAnswers ? Number(attempt.passing_score || 0) : null,
        submissionReason,
        autoSubmitted: submissionReason === 'duration_elapsed' || submissionReason === 'quiz_closed',
        canReviewAnswers,
        feedbackStatus: feedbackGate.feedbackStatus,
        feedbackMessage: feedbackGate.feedbackMessage,
    };
}

function hasAttemptDeadlinePassed(attempt = {}) {
    return Number(attempt.duration_expired || 0) === 1 || Number(attempt.quiz_closed || 0) === 1;
}

function getAttemptDeadlineMessage(attempt = {}) {
    if (Number(attempt.quiz_closed || 0) === 1) {
        return 'Bai thi da dong, khong the tiep tuc ghi nhan cau tra loi.';
    }
    return 'Da het thoi gian lam bai, khong the tiep tuc ghi nhan cau tra loi.';
}

function getAttemptDeadlineReason(attempt = {}) {
    return Number(attempt.quiz_closed || 0) === 1 ? 'quiz_closed' : 'duration_elapsed';
}

function getAttemptTimeTakenSeconds(attempt = {}) {
    const durationSeconds = Math.max(0, Number(attempt.duration || 0) * 60);
    const elapsedSeconds = getAttemptElapsedSeconds(attempt);
    return durationSeconds > 0 ? Math.min(elapsedSeconds, durationSeconds) : elapsedSeconds;
}

function createAttemptLifecycleError(code, message, statusCode = 409) {
    const error = new Error(message);
    error.code = code;
    error.statusCode = statusCode;
    return error;
}

async function finalizeLockedAttempt(connection, attempt, options = {}) {
    if (!attemptStateService.canSubmit(attempt)) {
        const stateError = attemptStateService.getActionError(attempt, 'submit');
        throw createAttemptLifecycleError(stateError.code, stateError.message, stateError.statusCode);
    }

    const snapshotQuestions = await ensureAttemptQuestionSnapshot(connection, attempt);
    if (!snapshotQuestions.length) {
        throw createAttemptLifecycleError(
            'ATTEMPT_SNAPSHOT_UNAVAILABLE',
            'Luot thi chua co du lieu snapshot de cham diem.'
        );
    }
    if ((attempt.scoring_policy || 'equal_weight_percent') !== 'equal_weight_percent') {
        throw createAttemptLifecycleError(
            'UNSUPPORTED_SCORING_POLICY',
            'Chinh sach cham diem cua luot thi khong duoc ho tro.'
        );
    }

    const allowedQuestionIds = new Set(snapshotQuestions.map((question) => Number(question.id)));
    const answerMap = buildSubmittedAnswerMap(options.answers, allowedQuestionIds);
    const optionMap = await loadSnapshotOptionMap(connection, attempt.id);
    const questionsById = new Map(
        snapshotQuestions.map((question) => [Number(question.id), question])
    );
    const submittedAnswerRows = [];

    for (const [questionId, selectedOptionId] of answerMap) {
        const question = questionsById.get(questionId);
        let option = null;
        if (selectedOptionId) {
            option = optionMap.get(questionId)?.get(selectedOptionId);
            if (!option) {
                throw createAttemptLifecycleError(
                    'INVALID_ATTEMPT_ANSWER',
                    'Dap an khong thuoc cau hoi trong luot thi.',
                    400
                );
            }
        }

        submittedAnswerRows.push([
            attempt.id,
            question.originalQuestionId,
            option?.originalOptionId || null,
            questionId,
            option?.id || null,
        ]);
    }

    if (submittedAnswerRows.length) {
        const valuePlaceholders = submittedAnswerRows
            .map(() => '(?, ?, ?, ?, ?, NOW())')
            .join(', ');
        await connection.query(
            `INSERT INTO attempt_answers
                (attempt_id, question_id, selected_option_id,
                 attempt_question_snapshot_id, selected_option_snapshot_id,
                 answered_at)
             VALUES ${valuePlaceholders}
             ON DUPLICATE KEY UPDATE
                selected_option_id = VALUES(selected_option_id),
                attempt_question_snapshot_id = VALUES(attempt_question_snapshot_id),
                selected_option_snapshot_id = VALUES(selected_option_snapshot_id),
                is_correct = NULL,
                answered_at = NOW()`,
            submittedAnswerRows.flat()
        );
    }

    const [persistedAnswers] = await connection.query(
        `SELECT aa.attempt_question_snapshot_id,
                aa.selected_option_snapshot_id,
                aos.id AS snapshot_option_id, aos.is_correct
         FROM attempt_answers aa
         JOIN attempt_question_snapshots aqs
           ON aqs.id = aa.attempt_question_snapshot_id
          AND aqs.attempt_id = aa.attempt_id
         LEFT JOIN attempt_option_snapshots aos
           ON aos.id = aa.selected_option_snapshot_id
          AND aos.attempt_question_snapshot_id = aqs.id
         WHERE aa.attempt_id = ?
         ORDER BY aqs.display_order ASC`,
        [attempt.id]
    );

    if (persistedAnswers.some((answer) => (
        answer.selected_option_snapshot_id && !answer.snapshot_option_id
    ))) {
        throw createAttemptLifecycleError(
            'INVALID_ATTEMPT_ANSWER',
            'Du lieu cau tra loi da luu khong con phu hop voi luot thi.'
        );
    }

    const correctCount = persistedAnswers.reduce((total, answer) => (
        total + (answer.selected_option_snapshot_id && answer.is_correct ? 1 : 0)
    ), 0);
    const totalQuestions = snapshotQuestions.length;
    const passingScore = Number(attempt.passing_score || 60);
    const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const result = scorePercent >= passingScore ? 'passed' : 'failed';

    if (persistedAnswers.length) {
        await connection.query(
            `UPDATE attempt_answers aa
             JOIN attempt_question_snapshots aqs
               ON aqs.id = aa.attempt_question_snapshot_id
              AND aqs.attempt_id = aa.attempt_id
             LEFT JOIN attempt_option_snapshots aos
               ON aos.id = aa.selected_option_snapshot_id
              AND aos.attempt_question_snapshot_id = aqs.id
             SET aa.is_correct = CASE
                 WHEN aa.selected_option_snapshot_id IS NULL THEN NULL
                 ELSE aos.is_correct
             END
             WHERE aa.attempt_id = ?`,
            [attempt.id]
        );
    }

    const finalizedAttempt = await attemptStateService.markSubmitted(connection, attempt, {
        score: scorePercent,
        totalQuestions,
        correctAnswers: correctCount,
        timeTakenSeconds: getAttemptTimeTakenSeconds(attempt),
        result,
        submissionReason: options.submissionReason || 'student_submit',
    });

    await connection.query(
        `UPDATE quiz_participants
         SET status = 'submitted', updated_at = CURRENT_TIMESTAMP
         WHERE quiz_id = ? AND student_id = ?`,
        [attempt.quiz_id, attempt.user_id]
    );

    if (options.autoSubmitted) {
        await connection.query(
            `UPDATE exam_sessions
             SET is_auto_submitted = TRUE, updated_at = CURRENT_TIMESTAMP
             WHERE attempt_id = ?`,
            [attempt.id]
        );
    }

    return {
        ...finalizedAttempt,
        passing_score: passingScore,
    };
}

async function finalizeDeadlineAttempt(connection, attempt) {
    try {
        return {
            attempt: await finalizeLockedAttempt(connection, attempt, {
                answers: [],
                submissionReason: getAttemptDeadlineReason(attempt),
                autoSubmitted: true,
            }),
            autoSubmitted: true,
        };
    } catch (error) {
        const expirableErrors = new Set([
            'ATTEMPT_SNAPSHOT_UNAVAILABLE',
            'UNSUPPORTED_SCORING_POLICY',
            'INVALID_ATTEMPT_ANSWER',
        ]);
        if (!expirableErrors.has(error.code)) throw error;

        const expiredAttempt = await attemptStateService.markExpired(connection, attempt, {
            expirationReason: `auto_submit_failed:${error.code.toLowerCase()}`,
            timeTakenSeconds: getAttemptTimeTakenSeconds(attempt),
        });

        await connection.query(
            `UPDATE quiz_participants
             SET status = 'submitted', updated_at = CURRENT_TIMESTAMP
             WHERE quiz_id = ? AND student_id = ?`,
            [attempt.quiz_id, attempt.user_id]
        );

        return { attempt: expiredAttempt, autoSubmitted: false, error };
    }
}

async function notifyAttemptSubmitted(req, attempt, connection) {
    if (!attempt.created_by) return;

    await safeCreateNotification(attempt.created_by, {
        title: 'Hoc vien vua nop bai',
        message: `${req.user?.email || 'Mot hoc vien'} da nop bai "${attempt.quizTitle}" voi diem ${Number(attempt.score || 0)}%.`,
        type: 'quiz',
        link: `/teacher/dashboard?tab=results`,
    }, connection);
}

module.exports = {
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
};
