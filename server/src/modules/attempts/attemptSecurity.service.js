const crypto = require('node:crypto');
const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');
const attemptStateService = require('./attemptState');
const {
    EVENT_COUNT_FIELD,
    normalizeViolationAction,
} = require('../../shared/antiCheatUtils');
const {
    finalizeLockedAttempt,
    notifyAttemptSubmitted,
} = require('./attempts.service');
const {
    appendEvent,
    ensureSession,
    getLastEventTime,
    loadSecurityAttempt,
    loadSession,
    refreshViolationLevel,
} = require('./attemptSecurity.repository');

const DEVICE_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DUPLICATE_EVENT_WINDOW_MS = 1500;
const DUPLICATE_DEVICE_WINDOW_MS = 5000;
const PRESENCE_GAP_THRESHOLD_SECONDS = 60;

function createSecurityError(code, message, statusCode) {
    const error = new Error(message);
    error.code = code;
    error.statusCode = statusCode;
    return error;
}

function normalizeDeviceToken(value) {
    const token = String(value || '').trim();
    return DEVICE_TOKEN_PATTERN.test(token) ? token : null;
}

async function resolveAttemptDeviceSession(
    connection,
    attempt,
    presentedDeviceToken,
    { isNewAttempt = false } = {}
) {
    const existingSession = await loadSession(connection, attempt.id);
    const hadNoDeviceToken = !existingSession || !existingSession.device_token;
    let session = await ensureSession(connection, attempt);
    const activeToken = normalizeDeviceToken(session.device_token);
    const presentedToken = normalizeDeviceToken(presentedDeviceToken);

    if (isNewAttempt || hadNoDeviceToken || presentedToken === activeToken || !attempt.anti_cheat_enabled) {
        return { accepted: true, session, deviceToken: activeToken, mismatch: false };
    }

    const [nowRows] = await connection.query('SELECT NOW(3) AS server_now');
    const serverNow = nowRows[0].server_now;
    const lastMismatchAt = await getLastEventTime(connection, attempt.id, 'concurrent_session');
    const duplicate = lastMismatchAt
        && new Date(serverNow).getTime() - new Date(lastMismatchAt).getTime() < DUPLICATE_DEVICE_WINDOW_MS;

    await appendEvent(connection, attempt.id, 'concurrent_session', {
        presentedTokenSuffix: presentedToken ? presentedToken.slice(-8) : null,
        reason: presentedToken ? 'device_token_mismatch' : 'device_token_missing',
        duplicate,
    }, !duplicate, serverNow);

    if (!duplicate) {
        await connection.query(
            `UPDATE exam_sessions
             SET concurrent_session_count = concurrent_session_count + 1
             WHERE attempt_id = ?`,
            [attempt.id]
        );
    }

    const strictMode = normalizeViolationAction(attempt.violation_action) === 'lock';
    let resolvedToken = activeToken;
    if (!strictMode) {
        resolvedToken = crypto.randomUUID();
        await connection.query(
            `UPDATE exam_sessions
             SET device_token = ?
             WHERE attempt_id = ?`,
            [resolvedToken, attempt.id]
        );
    }
    session = await loadSession(connection, attempt.id);
    const summary = await refreshViolationLevel(connection, session, attempt);
    return {
        accepted: !strictMode,
        session,
        deviceToken: resolvedToken,
        mismatch: true,
        duplicate,
        ...summary,
    };
}

async function lockAttemptForReview(connection, attempt) {
    const invalidatedAttempt = await attemptStateService.markInvalidated(connection, attempt, {
        reason: 'Hệ thống vô hiệu hóa do vượt ngưỡng chống gian lận đã cấu hình.',
    });
    await connection.query(
        `UPDATE quiz_participants
         SET status = CASE
                WHEN EXISTS (
                    SELECT 1 FROM quiz_attempts submitted_attempt
                    WHERE submitted_attempt.quiz_id = ?
                      AND submitted_attempt.user_id = ?
                      AND submitted_attempt.status = 'submitted'
                ) THEN 'submitted'
                ELSE 'joined'
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE quiz_id = ? AND student_id = ?`,
        [attempt.quiz_id, attempt.user_id, attempt.quiz_id, attempt.user_id]
    );
    return invalidatedAttempt;
}

async function recordSecurityEvent({
    attemptId,
    studentId,
    quizId,
    deviceToken,
    eventType,
    metadata,
    requestUserEmail,
}) {
    return withTransaction(async (connection) => {
        const attempt = await loadSecurityAttempt(connection, attemptId, studentId);
        if (!attempt) {
            throw createSecurityError('ATTEMPT_NOT_FOUND', 'Lượt thi không hợp lệ hoặc đã nộp.', 404);
        }
        if (!attemptStateService.canSaveAnswer(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'save');
            throw createSecurityError(stateError.code, stateError.message, stateError.statusCode);
        }
        if (quizId && Number(quizId) !== Number(attempt.quiz_id)) {
            throw createSecurityError('ATTEMPT_QUIZ_MISMATCH', 'Lượt thi không thuộc bài thi này.', 403);
        }

        const device = await resolveAttemptDeviceSession(connection, attempt, deviceToken);
        if (!device.accepted) {
            return {
                statusCode: 409,
                code: 'ATTEMPT_ACTIVE_ELSEWHERE',
                message: 'Lượt thi đang hoạt động trên thiết bị khác.',
                ...device,
            };
        }

        const [nowRows] = await connection.query('SELECT NOW(3) AS server_now');
        const serverNow = nowRows[0].server_now;
        const lastEventAt = await getLastEventTime(connection, attempt.id, eventType);
        const duplicate = lastEventAt
            && new Date(serverNow).getTime() - new Date(lastEventAt).getTime() < DUPLICATE_EVENT_WINDOW_MS;
        const countField = EVENT_COUNT_FIELD[eventType];
        const counted = Boolean(countField && !duplicate);

        await appendEvent(connection, attempt.id, eventType, {
            ...metadata,
            duplicate,
        }, counted, serverNow);

        if (counted) {
            await connection.query(
                `UPDATE exam_sessions
                 SET ${countField} = ${countField} + 1
                 WHERE attempt_id = ?`,
                [attempt.id]
            );
        }

        let session = await loadSession(connection, attempt.id);
        let summary = await refreshViolationLevel(connection, session, attempt);
        let enforcement = null;
        const thresholdReached = counted
            && eventType === 'tab_switch'
            && summary.counts.tab_switch_count >= Number(attempt.max_tab_switches || 5)
            && !!attempt.anti_cheat_enabled;
        const action = normalizeViolationAction(attempt.violation_action);

        if (thresholdReached && action === 'auto_submit') {
            const finalizedAttempt = await finalizeLockedAttempt(connection, attempt, {
                answers: [],
                submissionReason: 'anticheat_auto_submit',
                autoSubmitted: true,
            });
            await notifyAttemptSubmitted(
                { user: { email: requestUserEmail } },
                finalizedAttempt,
                connection
            );
            enforcement = { action: 'auto_submit', attempt: finalizedAttempt };
        } else if (thresholdReached && action === 'lock') {
            const invalidatedAttempt = await lockAttemptForReview(connection, attempt);
            enforcement = { action: 'lock', attempt: invalidatedAttempt };
        }

        session = await loadSession(connection, attempt.id);
        summary = await refreshViolationLevel(connection, session, attempt);
        return {
            success: true,
            duplicateSkipped: !!duplicate,
            serverNow,
            deviceToken: device.deviceToken,
            deviceWarning: device.mismatch,
            enforcement,
            ...summary,
        };
    }, db);
}

async function recordHeartbeat({
    attemptId,
    studentId,
    deviceToken,
    visibilityState,
    fullscreen,
}) {
    return withTransaction(async (connection) => {
        const attempt = await loadSecurityAttempt(connection, attemptId, studentId);
        if (!attempt) {
            throw createSecurityError('ATTEMPT_NOT_FOUND', 'Lượt thi không hợp lệ.', 404);
        }
        if (!attemptStateService.canSaveAnswer(attempt)) {
            const stateError = attemptStateService.getActionError(attempt, 'save');
            throw createSecurityError(stateError.code, stateError.message, stateError.statusCode);
        }

        const device = await resolveAttemptDeviceSession(connection, attempt, deviceToken);
        if (!device.accepted) {
            return {
                statusCode: 409,
                code: 'ATTEMPT_ACTIVE_ELSEWHERE',
                message: 'Lượt thi đang hoạt động trên thiết bị khác.',
                ...device,
            };
        }

        const [clockRows] = await connection.query(
            `SELECT NOW(3) AS server_now,
                    GREATEST(TIMESTAMPDIFF(SECOND, last_heartbeat_at, NOW(3)), 0) AS gap_seconds
             FROM exam_sessions
             WHERE attempt_id = ?
             LIMIT 1`,
            [attempt.id]
        );
        const serverNow = clockRows[0].server_now;
        const gapSeconds = Number(clockRows[0].gap_seconds || 0);
        const presenceGapSeconds = gapSeconds > PRESENCE_GAP_THRESHOLD_SECONDS ? gapSeconds : 0;

        if (presenceGapSeconds > 0) {
            await appendEvent(connection, attempt.id, 'presence_gap', {
                gapSeconds: presenceGapSeconds,
                visibilityState,
                fullscreen: !!fullscreen,
            }, true, serverNow);
        }

        await connection.query(
            `UPDATE exam_sessions
             SET last_heartbeat_at = ?,
                 presence_gap_seconds = presence_gap_seconds + ?
             WHERE attempt_id = ?`,
            [serverNow, presenceGapSeconds, attempt.id]
        );

        const session = await loadSession(connection, attempt.id);
        const summary = await refreshViolationLevel(connection, session, attempt);
        return {
            success: true,
            serverNow,
            gapRecordedSeconds: presenceGapSeconds,
            deviceToken: device.deviceToken,
            deviceWarning: device.mismatch,
            ...summary,
        };
    }, db);
}

module.exports = {
    PRESENCE_GAP_THRESHOLD_SECONDS,
    normalizeDeviceToken,
    resolveAttemptDeviceSession,
    recordSecurityEvent,
    recordHeartbeat,
};
