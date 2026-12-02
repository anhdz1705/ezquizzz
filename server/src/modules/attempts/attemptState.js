const ATTEMPT_STATUS = Object.freeze({
    IN_PROGRESS: 'in_progress',
    SUBMITTED: 'submitted',
    EXPIRED: 'expired',
    INVALIDATED: 'invalidated',
});

const allowedTransitions = Object.freeze({
    [ATTEMPT_STATUS.IN_PROGRESS]: Object.freeze([
        ATTEMPT_STATUS.SUBMITTED,
        ATTEMPT_STATUS.EXPIRED,
        ATTEMPT_STATUS.INVALIDATED,
    ]),
    [ATTEMPT_STATUS.SUBMITTED]: Object.freeze([ATTEMPT_STATUS.INVALIDATED]),
    [ATTEMPT_STATUS.EXPIRED]: Object.freeze([ATTEMPT_STATUS.INVALIDATED]),
    [ATTEMPT_STATUS.INVALIDATED]: Object.freeze([]),
});

class AttemptStateError extends Error {
    constructor(code, message, details = {}) {
        super(message);
        this.name = 'AttemptStateError';
        this.code = code;
        this.statusCode = 409;
        this.details = details;
    }
}

function getStatus(attemptOrStatus) {
    return typeof attemptOrStatus === 'string'
        ? attemptOrStatus
        : attemptOrStatus?.status;
}

function canSaveAnswer(attemptOrStatus) {
    return getStatus(attemptOrStatus) === ATTEMPT_STATUS.IN_PROGRESS;
}

function canSubmit(attemptOrStatus) {
    return getStatus(attemptOrStatus) === ATTEMPT_STATUS.IN_PROGRESS;
}

function canResume(attemptOrStatus) {
    return getStatus(attemptOrStatus) === ATTEMPT_STATUS.IN_PROGRESS;
}

function canReview(attemptOrStatus) {
    return getStatus(attemptOrStatus) === ATTEMPT_STATUS.SUBMITTED;
}

function canTransition(fromStatus, toStatus) {
    return (allowedTransitions[getStatus(fromStatus)] || []).includes(getStatus(toStatus));
}

function getActionError(attemptOrStatus, action) {
    const status = getStatus(attemptOrStatus);

    if (status === ATTEMPT_STATUS.INVALIDATED) {
        return {
            statusCode: 409,
            code: 'ATTEMPT_INVALIDATED',
            message: 'Lượt thi đã bị vô hiệu hóa và không thể tiếp tục.',
        };
    }
    if (status === ATTEMPT_STATUS.EXPIRED) {
        return {
            statusCode: 409,
            code: 'ATTEMPT_EXPIRED',
            message: 'Lượt thi đã hết hạn.',
        };
    }
    if (status === ATTEMPT_STATUS.SUBMITTED) {
        return {
            statusCode: 409,
            code: 'ATTEMPT_ALREADY_SUBMITTED',
            message: action === 'review'
                ? 'Kết quả lượt thi đã sẵn sàng để xem lại.'
                : 'Lượt thi đã được nộp và không thể thay đổi.',
        };
    }
    if (status === ATTEMPT_STATUS.IN_PROGRESS && action === 'review') {
        return {
            statusCode: 409,
            code: 'ATTEMPT_NOT_SUBMITTED',
            message: 'Lượt thi chưa được nộp.',
        };
    }

    return {
        statusCode: 409,
        code: 'INVALID_ATTEMPT_STATE',
        message: 'Trạng thái lượt thi không cho phép thao tác này.',
    };
}

function assertTransition(attempt, targetStatus) {
    const fromStatus = getStatus(attempt);
    if (!canTransition(fromStatus, targetStatus)) {
        throw new AttemptStateError(
            'INVALID_ATTEMPT_TRANSITION',
            `Không thể chuyển lượt thi từ ${fromStatus || 'không xác định'} sang ${targetStatus}.`,
            { attemptId: attempt?.id, fromStatus, targetStatus }
        );
    }
}

function normalizeReason(value, fallback, maxLength) {
    const reason = String(value || fallback || '').trim();
    if (!reason) {
        throw new AttemptStateError('ATTEMPT_REASON_REQUIRED', 'Can cung cap ly do thay doi trang thai.');
    }
    return reason.slice(0, maxLength);
}

async function ensureSingleTransition(connection, attempt, targetStatus, query, params) {
    assertTransition(attempt, targetStatus);
    const [result] = await connection.query(query, params);
    if (result.affectedRows !== 1) {
        throw new AttemptStateError(
            'ATTEMPT_STATE_CONFLICT',
            'Trang thai luot thi da thay doi boi mot yeu cau khac.',
            { attemptId: attempt.id, fromStatus: attempt.status, targetStatus }
        );
    }
}

async function markSubmitted(connection, attempt, result) {
    const submissionReason = normalizeReason(result.submissionReason, 'student_submit', 40);
    await ensureSingleTransition(
        connection,
        attempt,
        ATTEMPT_STATUS.SUBMITTED,
        `UPDATE quiz_attempts
         SET submitted_at = NOW(),
             score = ?,
             total_questions = ?,
             correct_answers = ?,
             time_taken_seconds = ?,
             status = 'submitted',
             result = ?,
             submission_reason = ?
         WHERE id = ? AND status = ?`,
        [
            Number(result.score || 0),
            Number(result.totalQuestions || 0),
            Number(result.correctAnswers || 0),
            Number(result.timeTakenSeconds || 0),
            result.result,
            submissionReason,
            attempt.id,
            attempt.status,
        ]
    );

    return {
        ...attempt,
        status: ATTEMPT_STATUS.SUBMITTED,
        score: Number(result.score || 0),
        total_questions: Number(result.totalQuestions || 0),
        correct_answers: Number(result.correctAnswers || 0),
        time_taken_seconds: Number(result.timeTakenSeconds || 0),
        result: result.result,
        submission_reason: submissionReason,
    };
}

async function markExpired(connection, attempt, details = {}) {
    const expirationReason = normalizeReason(
        details.expirationReason,
        'attempt_could_not_be_auto_submitted',
        255
    );
    await ensureSingleTransition(
        connection,
        attempt,
        ATTEMPT_STATUS.EXPIRED,
        `UPDATE quiz_attempts
         SET status = 'expired',
             expired_at = NOW(),
             expiration_reason = ?,
             time_taken_seconds = ?
         WHERE id = ? AND status = ?`,
        [
            expirationReason,
            Number(details.timeTakenSeconds || 0),
            attempt.id,
            attempt.status,
        ]
    );

    return {
        ...attempt,
        status: ATTEMPT_STATUS.EXPIRED,
        expiration_reason: expirationReason,
        time_taken_seconds: Number(details.timeTakenSeconds || 0),
    };
}

async function markInvalidated(connection, attempt, details = {}) {
    const invalidationReason = normalizeReason(details.reason, null, 500);
    const actorId = Number.isInteger(Number(details.actorId)) && Number(details.actorId) > 0
        ? Number(details.actorId)
        : null;

    await ensureSingleTransition(
        connection,
        attempt,
        ATTEMPT_STATUS.INVALIDATED,
        `UPDATE quiz_attempts
         SET status = 'invalidated',
             invalidated_at = NOW(),
             invalidated_by = ?,
             invalidation_reason = ?
         WHERE id = ? AND status = ?`,
        [actorId, invalidationReason, attempt.id, attempt.status]
    );

    return {
        ...attempt,
        status: ATTEMPT_STATUS.INVALIDATED,
        invalidated_by: actorId,
        invalidation_reason: invalidationReason,
    };
}

module.exports = {
    ATTEMPT_STATUS,
    AttemptStateError,
    allowedTransitions,
    canResume,
    canReview,
    canSaveAnswer,
    canSubmit,
    canTransition,
    getActionError,
    markExpired,
    markInvalidated,
    markSubmitted,
};
