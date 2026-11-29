const {
    buildSecuritySummary,
    calculateViolationLevel,
    getMostCommonViolation,
} = require('../../shared/antiCheatUtils');

function mapSecurityAttempt(row) {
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

    return {
        attemptId: row.attempt_id,
        studentId: row.student_id,
        studentCode: row.student_code || null,
        cohortClass: row.cohort_class || null,
        classCode: row.class_code || null,
        examSetCode: row.exam_set_code || null,
        studentName: row.student_name,
        studentEmail: row.student_email,
        score: row.score === null || row.score === undefined ? null : Number(row.score),
        correctAnswers: Number(row.correct_answers || 0),
        totalQuestions: Number(row.total_questions || 0),
        result: row.result,
        status: row.status,
        submittedAt: row.submitted_at,
        timeSpent: Number(row.time_taken_seconds || 0),
        tabSwitchCount: Number(row.tab_switch_count || 0),
        copyCount: Number(row.copy_count || 0),
        rightClickCount: Number(row.right_click_count || 0),
        fullscreenExits: Number(row.fullscreen_exits || 0),
        presenceGapSeconds: Number(row.presence_gap_seconds || 0),
        currentPresenceGapSeconds: Number(row.current_presence_gap_seconds || 0),
        concurrentSessionCount: Number(row.concurrent_session_count || 0),
        lastHeartbeatAt: row.last_heartbeat_at || null,
        violationLevel,
        storedViolationLevel: row.violation_level || 'none',
        isAutoSubmitted: Boolean(row.is_auto_submitted),
        securitySummary: buildSecuritySummary(counts, violationLevel, {
            violationAction: row.violation_action,
            maxTabSwitches: row.max_tab_switches,
        }),
    };
}

function buildSecurityReportSummary(attempts) {
    const totals = attempts.reduce((acc, attempt) => {
        acc.tab_switch_count += attempt.tabSwitchCount;
        acc.copy_count += attempt.copyCount;
        acc.right_click_count += attempt.rightClickCount;
        acc.fullscreen_exits += attempt.fullscreenExits;
        acc.presence_gap_seconds += attempt.presenceGapSeconds + attempt.currentPresenceGapSeconds;
        acc.concurrent_session_count += attempt.concurrentSessionCount;
        acc[`${attempt.violationLevel}Count`] = (acc[`${attempt.violationLevel}Count`] || 0) + 1;
        if (attempt.violationLevel !== 'none') acc.attemptsWithViolations += 1;
        if (attempt.isAutoSubmitted) acc.autoSubmittedCount += 1;
        return acc;
    }, {
        tab_switch_count: 0,
        copy_count: 0,
        right_click_count: 0,
        fullscreen_exits: 0,
        presence_gap_seconds: 0,
        concurrent_session_count: 0,
        noneCount: 0,
        lowCount: 0,
        mediumCount: 0,
        highCount: 0,
        attemptsWithViolations: 0,
        autoSubmittedCount: 0,
    });

    return {
        totalAttempts: attempts.length,
        attemptsWithViolations: totals.attemptsWithViolations,
        noneCount: totals.noneCount,
        lowCount: totals.lowCount,
        mediumCount: totals.mediumCount,
        highCount: totals.highCount,
        autoSubmittedCount: totals.autoSubmittedCount,
        averageTabSwitches: attempts.length ? Math.round((totals.tab_switch_count / attempts.length) * 10) / 10 : 0,
        averageCopyEvents: attempts.length ? Math.round((totals.copy_count / attempts.length) * 10) / 10 : 0,
        mostCommonViolation: getMostCommonViolation(totals),
        totals: {
            tabSwitchCount: totals.tab_switch_count,
            copyCount: totals.copy_count,
            rightClickCount: totals.right_click_count,
            fullscreenExits: totals.fullscreen_exits,
            presenceGapSeconds: totals.presence_gap_seconds,
            concurrentSessionCount: totals.concurrent_session_count,
        },
    };
}

module.exports = {
    mapSecurityAttempt,
    buildSecurityReportSummary,
};
