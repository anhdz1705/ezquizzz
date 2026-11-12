const db = require('../../infrastructure/database/pool');

async function ensureTeacherQuiz(teacherId, quizId) {
    const [rows] = await db.query(
        `SELECT q.id, q.title, q.course_id, q.class_id, q.scope,
                co.code AS "courseCode", co.name AS "courseName",
                cc.class_code AS "classCode", cc.class_name AS "className"
         FROM quizzes q
         LEFT JOIN courses co ON co.id = q.course_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         WHERE q.id = ?
           AND (
               q.created_by = ?
               OR q.class_id IN (SELECT cc2.id FROM course_classes cc2 WHERE cc2.teacher_id = ?)
               OR (q.scope = 'common' AND (
                   EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                   OR EXISTS (SELECT 1 FROM courses c2 WHERE c2.id = q.course_id AND c2.created_by = ?)
                   OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               ))
           )
         LIMIT 1`,
        [quizId, teacherId, teacherId, teacherId, teacherId, teacherId]
    );
    return rows[0] || null;
}

async function getItemAnalysis(teacherId, quizId) {
    const quiz = await ensureTeacherQuiz(teacherId, quizId);
    if (!quiz) return null;
    const [attempts] = await db.query(
        `SELECT id, score
         FROM quiz_attempts
         WHERE quiz_id = ? AND status = 'submitted'
         ORDER BY score DESC, id ASC`,
        [quizId]
    );
    const [answers] = await db.query(
        `SELECT qa.id AS "attemptId", aqs.original_question_id AS "questionId",
                aqs.question_text AS content, aqs.difficulty,
                aa.is_correct AS "isCorrect",
                CASE
                    WHEN aa.selected_option_snapshot_id IS NOT NULL
                      OR JSON_LENGTH(aa.selected_option_snapshot_ids) > 0
                      OR NULLIF(TRIM(aa.text_answer), '') IS NOT NULL
                    THEN 1 ELSE 0
                END AS answered
         FROM quiz_attempts qa
         JOIN attempt_question_snapshots aqs ON aqs.attempt_id = qa.id
         LEFT JOIN attempt_answers aa
           ON aa.attempt_id = qa.id
          AND aa.attempt_question_snapshot_id = aqs.id
         WHERE qa.quiz_id = ? AND qa.status = 'submitted'
         ORDER BY aqs.display_order ASC`,
        [quizId]
    );

    const cohortSize = attempts.length ? Math.max(1, Math.ceil(attempts.length * 0.27)) : 0;
    const upperIds = new Set(attempts.slice(0, cohortSize).map((attempt) => Number(attempt.id)));
    const lowerIds = new Set(attempts.slice(-cohortSize).map((attempt) => Number(attempt.id)));
    const byQuestion = new Map();
    answers.forEach((answer) => {
        const questionId = Number(answer.questionId);
        if (!byQuestion.has(questionId)) {
            byQuestion.set(questionId, {
                id: questionId,
                content: answer.content,
                difficulty: answer.difficulty,
                answered_count: 0,
                correct_count: 0,
                wrong_count: 0,
                upperAnswered: 0,
                upperCorrect: 0,
                lowerAnswered: 0,
                lowerCorrect: 0,
            });
        }
        const item = byQuestion.get(questionId);
        if (!answer.answered) return;
        const correct = Boolean(answer.isCorrect);
        item.answered_count += 1;
        item.correct_count += correct ? 1 : 0;
        item.wrong_count += correct ? 0 : 1;
        if (upperIds.has(Number(answer.attemptId))) {
            item.upperAnswered += 1;
            item.upperCorrect += correct ? 1 : 0;
        }
        if (lowerIds.has(Number(answer.attemptId))) {
            item.lowerAnswered += 1;
            item.lowerCorrect += correct ? 1 : 0;
        }
    });

    const items = [...byQuestion.values()].map((item) => {
        const difficultyIndex = item.answered_count
            ? item.correct_count / item.answered_count
            : 0;
        const upperRate = item.upperAnswered ? item.upperCorrect / item.upperAnswered : 0;
        const lowerRate = item.lowerAnswered ? item.lowerCorrect / item.lowerAnswered : 0;
        return {
            id: item.id,
            content: item.content,
            difficulty: item.difficulty,
            answered_count: item.answered_count,
            correct_count: item.correct_count,
            wrong_count: item.wrong_count,
            wrong_rate: Math.round((1 - difficultyIndex) * 100),
            difficultyIndex: Math.round(difficultyIndex * 1000) / 1000,
            discriminationIndex: Math.round((upperRate - lowerRate) * 1000) / 1000,
        };
    }).sort((left, right) => right.wrong_rate - left.wrong_rate);

    const scoreDistribution = Array.from({ length: 10 }, (_, index) => ({
        label: index === 9 ? '9.0 - 10' : `${index}.0 - ${index}.9`,
        percentLabel: index === 9 ? '90-100' : `${index * 10}-${index * 10 + 9}`,
        min: index * 10,
        max: index === 9 ? 100 : index * 10 + 9,
        count: 0,
    }));
    attempts.forEach((attempt) => {
        const score = Math.max(0, Math.min(100, Number(attempt.score || 0)));
        scoreDistribution[Math.min(Math.floor(score / 10), 9)].count += 1;
    });
    return {
        quiz,
        attemptsCount: attempts.length,
        cohortSize,
        items,
        scoreDistribution,
    };
}

async function getExamRoomSnapshot(teacherId, quizId) {
    const quiz = await ensureTeacherQuiz(teacherId, quizId);
    if (!quiz) return null;
    const [rows] = await db.query(
        `SELECT a.id AS "attemptId",
                a.status,
                a.started_at AS "startedAt",
                a.submitted_at AS "submittedAt",
                a.submission_reason AS "submissionReason",
                a.invalidation_reason AS "invalidationReason",
                a.score,
                a.total_questions AS "totalQuestions",
                COALESCE(acs.duration_minutes, q.duration, 0) AS "durationMinutes",
                COALESCE(acs.max_tab_switches, 5) AS "maxTabSwitches",
                GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS "elapsedSeconds",
                u.id AS "studentId",
                u.name AS "studentName",
                u.email AS "studentEmail",
                COALESCE(
                    u.student_code,
                    (SELECT ce.student_code
                     FROM class_enrollments ce
                     WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                       AND ce.student_code IS NOT NULL
                     ORDER BY CASE WHEN ce.class_id = q.class_id THEN 0 ELSE 1 END, ce.id DESC
                     LIMIT 1)
                ) AS "studentCode",
                COALESCE(
                    u.cohort_class,
                    (SELECT ce.cohort_class
                     FROM class_enrollments ce
                     WHERE (ce.student_id = u.id OR LOWER(ce.email) = LOWER(u.email))
                       AND ce.cohort_class IS NOT NULL
                     ORDER BY CASE WHEN ce.class_id = q.class_id THEN 0 ELSE 1 END, ce.id DESC
                     LIMIT 1)
                ) AS "cohortClass",
                COUNT(aa.id) AS "answeredCount",
                COALESCE(es.violation_level, 'none') AS "violationLevel",
                COALESCE(es.tab_switch_count, 0) AS "tabSwitchCount",
                COALESCE(es.is_auto_submitted, FALSE) AS "isAutoSubmitted",
                es.last_heartbeat_at AS "lastHeartbeatAt",
                CASE
                    WHEN es.last_heartbeat_at IS NULL THEN NULL
                    ELSE GREATEST(TIMESTAMPDIFF(SECOND, es.last_heartbeat_at, NOW()), 0)
                END AS "heartbeatGapSeconds"
         FROM quiz_attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         JOIN users u ON u.id = a.user_id
         LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         LEFT JOIN attempt_answers aa
           ON aa.attempt_id = a.id
          AND (
              aa.selected_option_snapshot_id IS NOT NULL
              OR JSON_LENGTH(aa.selected_option_snapshot_ids) > 0
              OR NULLIF(TRIM(aa.text_answer), '') IS NOT NULL
          )
         LEFT JOIN exam_sessions es ON es.attempt_id = a.id
         WHERE a.quiz_id = ?
         GROUP BY a.id, a.status, a.started_at, a.submitted_at, a.submission_reason,
                  a.invalidation_reason, a.score, a.total_questions,
                  acs.duration_minutes, acs.max_tab_switches,
                  q.duration, q.class_id, u.id, u.name, u.email, u.student_code, u.cohort_class,
                  es.violation_level, es.tab_switch_count, es.is_auto_submitted, es.last_heartbeat_at
         ORDER BY CASE a.status
                      WHEN 'in_progress' THEN 0
                      WHEN 'invalidated' THEN 1
                      WHEN 'expired' THEN 2
                      ELSE 3
                  END ASC,
                  FIELD(COALESCE(es.violation_level, 'none'), 'high', 'medium', 'low', 'none'),
                  a.started_at DESC,
                  a.id DESC`,
        [quizId]
    );

    const latestByStudent = new Map();
    for (const row of rows) {
        const sId = Number(row.studentId);
        if (!latestByStudent.has(sId)) {
            latestByStudent.set(sId, row);
        }
    }

    const students = [...latestByStudent.values()].map((row) => {
        const durationMinutes = Number(row.durationMinutes || 0);
        const elapsedSeconds = Number(row.elapsedSeconds || 0);
        const isInProgress = row.status === 'in_progress';
        const remainingSeconds = isInProgress && durationMinutes > 0
            ? Math.max(0, (durationMinutes * 60) - elapsedSeconds)
            : null;
        const isLockedOrAutoSubmitted = row.status === 'invalidated'
            || row.status === 'expired'
            || (row.status === 'submitted' && ['anticheat_auto_submit', 'duration_elapsed'].includes(row.submissionReason));

        return {
            ...row,
            attemptId: Number(row.attemptId),
            studentId: Number(row.studentId),
            studentCode: row.studentCode || null,
            cohortClass: row.cohortClass || null,
            classCode: quiz.classCode || null,
            totalQuestions: Number(row.totalQuestions || 0),
            answeredCount: Number(row.answeredCount || 0),
            progress: Number(row.totalQuestions || 0)
                ? Math.round((Number(row.answeredCount || 0) / Number(row.totalQuestions)) * 100)
                : 0,
            durationMinutes,
            elapsedSeconds,
            remainingSeconds,
            maxTabSwitches: Number(row.maxTabSwitches || 5),
            tabSwitchCount: Number(row.tabSwitchCount || 0),
            isAutoSubmitted: Boolean(row.isAutoSubmitted),
            isLockedOrAutoSubmitted,
            score: row.score === null || row.score === undefined ? null : Number(row.score),
            heartbeatGapSeconds: row.heartbeatGapSeconds === null
                ? null
                : Number(row.heartbeatGapSeconds),
        };
    });

    const activeCount = students.filter((s) => s.status === 'in_progress').length;
    const lockedCount = students.filter((s) => s.isLockedOrAutoSubmitted).length;
    const submittedCount = students.filter((s) => s.status === 'submitted').length;

    return {
        quiz,
        serverNow: new Date().toISOString(),
        activeCount,
        lockedCount,
        submittedCount,
        students,
    };
}

module.exports = {
    ensureTeacherQuiz,
    getExamRoomSnapshot,
    getItemAnalysis,
};
