const crypto = require('node:crypto');
const {
    buildSecuritySummary,
    calculateViolationLevel,
    sanitizeSecurityMetadata,
} = require('../../shared/antiCheatUtils');

function getSessionCounts(session = {}) {
    return {
        tab_switch_count: Number(session.tab_switch_count || 0),
        copy_count: Number(session.copy_count || 0),
        right_click_count: Number(session.right_click_count || 0),
        fullscreen_exits: Number(session.fullscreen_exits || 0),
        presence_gap_seconds: Number(session.presence_gap_seconds || 0),
        concurrent_session_count: Number(session.concurrent_session_count || 0),
    };
}

async function appendEvent(
    connection,
    attemptId,
    eventType,
    metadata = {},
    counted = true,
    eventTime = null
) {
    await connection.query(
        `INSERT INTO exam_session_events (attempt_id, event_type, event_time, metadata, counted)
         VALUES (?, ?, COALESCE(?, NOW(3)), ?, ?)`,
        [
            attemptId,
            eventType,
            eventTime,
            JSON.stringify(sanitizeSecurityMetadata(metadata)),
            counted ? 1 : 0,
        ]
    );
}

async function getLastEventTime(connection, attemptId, eventType) {
    const [rows] = await connection.query(
        `SELECT event_time
         FROM exam_session_events
         WHERE attempt_id = ? AND event_type = ?
         ORDER BY id DESC
         LIMIT 1`,
        [attemptId, eventType]
    );
    return rows[0]?.event_time || null;
}

async function loadSession(connection, attemptId) {
    const [rows] = await connection.query(
        `SELECT *
         FROM exam_sessions
         WHERE attempt_id = ?
         LIMIT 1
         FOR UPDATE`,
        [attemptId]
    );
    return rows[0] || null;
}

async function ensureSession(connection, attempt) {
    let session = await loadSession(connection, attempt.id);
    if (!session) {
        const deviceToken = crypto.randomUUID();
        await connection.query(
            `INSERT INTO exam_sessions (
                attempt_id, quiz_id, student_id, last_heartbeat_at, device_token, log_data
             ) VALUES (?, ?, ?, NOW(3), ?, ?)`,
            [attempt.id, attempt.quiz_id, attempt.user_id, deviceToken, JSON.stringify([])]
        );
        session = await loadSession(connection, attempt.id);
    } else if (!session.device_token) {
        const deviceToken = crypto.randomUUID();
        await connection.query(
            `UPDATE exam_sessions
             SET quiz_id = COALESCE(quiz_id, ?),
                 student_id = COALESCE(student_id, ?),
                 last_heartbeat_at = COALESCE(last_heartbeat_at, NOW(3)),
                 device_token = ?
             WHERE attempt_id = ?`,
            [attempt.quiz_id, attempt.user_id, deviceToken, attempt.id]
        );
        session = await loadSession(connection, attempt.id);
    }
    return session;
}

async function loadSecurityAttempt(connection, attemptId, studentId) {
    const [rows] = await connection.query(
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
                COALESCE(acs.max_tab_switches, 5) AS max_tab_switches,
                COALESCE(acs.violation_action, 'warn') AS violation_action,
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
        [attemptId, studentId]
    );
    return rows[0] || null;
}

async function refreshViolationLevel(connection, session, attempt) {
    const counts = getSessionCounts(session);
    const violationLevel = calculateViolationLevel(counts);
    await connection.query(
        `UPDATE exam_sessions
         SET violation_level = ?
         WHERE attempt_id = ?`,
        [violationLevel, attempt.id]
    );
    return {
        counts,
        violationLevel,
        securitySummary: buildSecuritySummary(counts, violationLevel, {
            violationAction: attempt.violation_action,
            maxTabSwitches: attempt.max_tab_switches,
        }),
    };
}

module.exports = {
    appendEvent,
    ensureSession,
    getLastEventTime,
    loadSecurityAttempt,
    loadSession,
    refreshViolationLevel,
};
