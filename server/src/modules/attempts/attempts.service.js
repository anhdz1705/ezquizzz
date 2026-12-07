const attemptStateService = require('./attemptState');
const { safeCreateNotification } = require('../notifications/notifications.service');
const {
    loadSnapshotOptionMap,
    ensureAttemptQuestionSnapshot,
    getAttemptElapsedSeconds,
} = require('./attemptSnapshots.repository');
const {
    evaluateQuestion,
    normalizeIds,
} = require('../smart-review/smartReview.service');

// Vòng đời attempt (idempotent submit, chốt điểm trong row-lock, deadline) —
// move nguyên văn từ studentDashboardController (ARCH-022).

function formatReadableDuration(seconds = 0) {
    const safeSeconds = Math.max(Number(seconds || 0), 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainSeconds = safeSeconds % 60;
    return `${minutes}p ${String(remainSeconds).padStart(2, '0')}s`;
}

function buildStudentAttemptPayload(attempt, gate, includeScore = false) {
    const canReviewAnswers = !!gate.canReviewAnswers;
    return {
        id: attempt.id,
        status: attempt.status,
        quizTitle: attempt.quizTitle,
        examSetCode: attempt.examSetCode || attempt.exam_set_code || null,
        durationMinutes: attempt.duration != null ? Number(attempt.duration) : (attempt.duration_minutes != null ? Number(attempt.duration_minutes) : null),
        startedAt: attempt.started_at || null,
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
            || attempt.submission_reason === 'quiz_closed'
            || attempt.submission_reason === 'anticheat_auto_submit',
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

        answerMap.set(questionId, {
            selectedOptionId: toPositiveInteger(answer?.selectedOptionId),
            selectedOptionIds: normalizeIds(answer?.selectedOptionIds).slice(0, 10),
            textAnswer: String(answer?.textAnswer || '').trim().slice(0, 1000),
        });
    }

    return answerMap;
}

function parseStoredIds(value, fallback) {
    if (Array.isArray(value)) return normalizeIds(value);
    if (typeof value === 'string' && value) {
        try {
            return normalizeIds(JSON.parse(value));
        } catch {
            return normalizeIds([fallback]);
        }
    }
    return normalizeIds([fallback]);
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
        autoSubmitted: submissionReason === 'duration_elapsed'
            || submissionReason === 'quiz_closed'
            || submissionReason === 'anticheat_auto_submit',
        canReviewAnswers,
        feedbackStatus: feedbackGate.feedbackStatus,
        feedbackMessage: feedbackGate.feedbackMessage,
    };
}

function hasAttemptDeadlinePassed(attempt = {}) {
    return Number(attempt.duration_expired || 0) === 1 || Number(attempt.quiz_closed || 0) === 1;
}

function isWithinSubmitGracePeriod(attempt = {}, graceSeconds = 10) {
    if (!hasAttemptDeadlinePassed(attempt)) return false;
    const overdueSeconds = Number(attempt.deadline_overdue_seconds);
    return Number.isFinite(overdueSeconds)
        && overdueSeconds >= 0
        && overdueSeconds <= graceSeconds;
}

function getAttemptDeadlineMessage(attempt = {}) {
    if (Number(attempt.quiz_closed || 0) === 1) {
        return 'Bài thi đã đóng, không thể tiếp tục ghi nhận câu trả lời.';
    }
    return 'Đã hết thời gian làm bài, không thể tiếp tục ghi nhận câu trả lời.';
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
            'Lượt thi chưa có dữ liệu đề thi để chấm điểm.'
        );
    }
    const allowedQuestionIds = new Set(snapshotQuestions.map((question) => Number(question.id)));
    const answerMap = buildSubmittedAnswerMap(options.answers, allowedQuestionIds);
    const optionMap = await loadSnapshotOptionMap(connection, attempt.id);
    const questionsById = new Map(
        snapshotQuestions.map((question) => [Number(question.id), question])
    );
    const submittedAnswerRows = [];

    for (const [questionId, answer] of answerMap) {
        const question = questionsById.get(questionId);
        const selectedIds = normalizeIds(
            answer.selectedOptionIds.length
                ? answer.selectedOptionIds
                : [answer.selectedOptionId]
        );
        const questionOptions = optionMap.get(questionId) || new Map();
        for (const selectedId of selectedIds) {
            if (!questionOptions.has(selectedId)) {
                throw createAttemptLifecycleError(
                    'INVALID_ATTEMPT_ANSWER',
                    'Đáp án không thuộc câu hỏi trong lượt thi.',
                    400
                );
            }
        }
        const firstOption = selectedIds.length ? questionOptions.get(selectedIds[0]) : null;

        submittedAnswerRows.push([
            attempt.id,
            question.originalQuestionId,
            firstOption?.originalOptionId || null,
            questionId,
            firstOption?.id || null,
            selectedIds.length ? JSON.stringify(selectedIds) : null,
            answer.textAnswer || null,
        ]);
    }

    if (submittedAnswerRows.length) {
        const valuePlaceholders = submittedAnswerRows
            .map(() => '(?, ?, ?, ?, ?, ?, ?, NOW())')
            .join(', ');
        await connection.query(
            `INSERT INTO attempt_answers
                (attempt_id, question_id, selected_option_id,
                 attempt_question_snapshot_id, selected_option_snapshot_id,
                 selected_option_snapshot_ids, text_answer, answered_at)
             VALUES ${valuePlaceholders}
             ON CONFLICT (attempt_id, question_id) DO UPDATE SET
                selected_option_id = EXCLUDED.selected_option_id,
                attempt_question_snapshot_id = EXCLUDED.attempt_question_snapshot_id,
                selected_option_snapshot_id = EXCLUDED.selected_option_snapshot_id,
                selected_option_snapshot_ids = EXCLUDED.selected_option_snapshot_ids,
                text_answer = EXCLUDED.text_answer,
                is_correct = NULL,
                answered_at = NOW()`,
            submittedAnswerRows.flat()
        );
    }

    const [persistedAnswers] = await connection.query(
        `SELECT aa.id, aa.attempt_question_snapshot_id,
                aa.selected_option_snapshot_id,
                aa.selected_option_snapshot_ids,
                aa.text_answer
         FROM attempt_answers aa
         JOIN attempt_question_snapshots aqs
           ON aqs.id = aa.attempt_question_snapshot_id
          AND aqs.attempt_id = aa.attempt_id
         WHERE aa.attempt_id = ?
         ORDER BY aqs.display_order ASC`,
        [attempt.id]
    );

    const persistedByQuestion = new Map(
        persistedAnswers.map((answer) => [Number(answer.attempt_question_snapshot_id), answer])
    );
    const outcomes = [];
    for (const question of snapshotQuestions) {
        const persisted = persistedByQuestion.get(Number(question.id));
        const parsedIds = parseStoredIds(
            persisted?.selected_option_snapshot_ids,
            persisted?.selected_option_snapshot_id
        );
        const answer = {
            selectedOptionIds: normalizeIds(parsedIds),
            textAnswer: persisted?.text_answer || '',
        };
        const questionOptions = [...(optionMap.get(Number(question.id))?.values() || [])]
            .map((option) => ({
                id: option.id,
                option_text: option.optionText,
                is_correct: option.isCorrect,
            }));
        const evaluation = evaluateQuestion(question.questionType, questionOptions, answer);
        const outcome = {
            answerId: persisted?.id || null,
            originalQuestionId: Number(question.originalQuestionId),
            points: Math.max(Number(question.points || 1), 0),
            ...evaluation,
        };
        outcomes.push(outcome);
        if (persisted?.id) {
            await connection.query(
                'UPDATE attempt_answers SET is_correct = ? WHERE id = ?',
                [evaluation.answered ? (evaluation.correct ? 1 : 0) : null, persisted.id]
            );
        }
    }

    const correctCount = outcomes.filter((outcome) => outcome.correct).length;
    const totalQuestions = snapshotQuestions.length;
    const passingScore = attempt.passing_score !== undefined && attempt.passing_score !== null
        ? Number(attempt.passing_score)
        : 40;
    const weighted = attempt.scoring_policy === 'weighted_percent';
    const totalPoints = outcomes.reduce(
        (total, outcome) => total + (weighted ? outcome.points : 1),
        0
    );
    const negativeRate = Math.min(Math.max(Number(attempt.negative_marking_rate || 0), 0), 1);
    const earnedPoints = outcomes.reduce((total, outcome) => {
        const points = weighted ? outcome.points : 1;
        if (outcome.correct) return total + points;
        if (outcome.answered) return total - (points * negativeRate);
        return total;
    }, 0);
    const scorePercent = totalPoints > 0
        ? Math.round(Math.max(0, Math.min(100, (earnedPoints / totalPoints) * 100)) * 100) / 100
        : 0;
    const result = scorePercent >= passingScore ? 'passed' : 'failed';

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

    const score10 = (Math.max(0, Math.min(100, Number(attempt.score || 0))) / 10).toFixed(2);
    await safeCreateNotification(attempt.created_by, {
        title: 'Sinh viên vừa nộp bài',
        message: `${req.user?.name || req.user?.email || 'Một sinh viên'} đã nộp bài "${attempt.quizTitle}" với điểm ${score10}/10.`,
        type: 'quiz',
        link: `/teacher/dashboard?tab=results`,
    }, connection);
}

module.exports = {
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
};
