const db = require('../../infrastructure/database/pool');
const { calculateViolationLevel } = require('../../shared/antiCheatUtils');

async function ensureTeacherQuiz(teacherId, quizId) {
    const [rows] = await db.query(
        `SELECT q.id, q.title, q.course_id, q.class_id, q.scope, q.duration,
                co.code AS "courseCode", co.name AS "courseName",
                cc.class_code AS "classCode", cc.class_name AS "className"
         FROM quizzes q
         LEFT JOIN courses co ON co.id = q.course_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         WHERE q.id = ?
           AND (
               q.created_by = ?
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               OR q.class_id IN (SELECT cc2.id FROM course_classes cc2 WHERE cc2.teacher_id = ?)
               OR (q.scope = 'common' AND (
                   EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                   OR EXISTS (SELECT 1 FROM courses c2 WHERE c2.id = q.course_id AND c2.created_by = ?)
               ))
           )
         LIMIT 1`,
        [quizId, teacherId, teacherId, teacherId, teacherId, teacherId]
    );
    return rows[0] || null;
}

function roundDecimal(value, digits = 2) {
    const factor = 10 ** digits;
    return Math.round((Number(value) || 0) * factor) / factor;
}

function parseJsonSafe(raw, fallback = []) {
    if (Array.isArray(raw)) return raw;
    if (!raw || typeof raw !== 'string') return fallback;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : fallback;
    } catch {
        return fallback;
    }
}

function classifyActualDifficulty(p) {
    if (p > 0.75) return 'easy';
    if (p >= 0.35) return 'medium';
    return 'hard';
}

function detectDifficultyMismatch(designed, p, answeredCount) {
    if (!answeredCount || !designed) return null;
    const norm = String(designed).toLowerCase();
    if (norm === 'easy' && p < 0.5) return 'harder_than_designed';
    if (norm === 'hard' && p > 0.75) return 'easier_than_designed';
    return null;
}

function evaluateKr20Status(kr20) {
    if (kr20 === null || kr20 === undefined || Number.isNaN(kr20)) {
        return { tone: 'neutral', label: 'Chưa đủ dữ liệu' };
    }
    if (kr20 >= 0.8) return { tone: 'good', label: 'Rất tốt' };
    if (kr20 >= 0.7) return { tone: 'good', label: 'Tốt' };
    if (kr20 >= 0.6) return { tone: 'warning', label: 'Chấp nhận được' };
    return { tone: 'danger', label: 'Cần cải thiện đề' };
}

async function getItemAnalysis(teacherId, quizId) {
    const quiz = await ensureTeacherQuiz(teacherId, quizId);
    if (!quiz) return null;
    const [attempts] = await db.query(
        `SELECT qa.id, qa.score, qa.correct_answers AS "correctAnswers", qa.total_questions AS "totalQuestions",
                qa.time_taken_seconds AS "timeTakenSeconds",
                COALESCE(acs.duration_minutes, 0) AS "snapshotDurationMinutes"
         FROM quiz_attempts qa
         LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = qa.id
         WHERE qa.quiz_id = ? AND qa.status = 'submitted'
         ORDER BY qa.score DESC, qa.id ASC`,
        [quizId]
    );
    const [answers] = await db.query(
        `SELECT qa.id AS "attemptId",
                aqs.id AS "snapshotQuestionId",
                aqs.original_question_id AS "questionId",
                aqs.question_text AS content,
                aqs.question_type AS "questionType",
                aqs.difficulty,
                aqs.clo_snapshot AS "cloSnapshot",
                aa.is_correct AS "isCorrect",
                aa.selected_option_snapshot_id AS "selectedOptionSnapshotId",
                aa.selected_option_snapshot_ids AS "selectedOptionSnapshotIds",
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

    const attemptIds = attempts.map((a) => Number(a.id));
    let optionSnapshotRows = [];
    if (attemptIds.length > 0) {
        const [optRows] = await db.query(
            `SELECT aos.id AS "snapshotOptionId",
                    aos.attempt_id AS "attemptId",
                    aos.attempt_question_snapshot_id AS "snapshotQuestionId",
                    aos.original_question_id AS "questionId",
                    aos.original_option_id AS "optionId",
                    aos.option_text AS "optionText",
                    aos.is_correct AS "isCorrect",
                    aos.display_order AS "displayOrder"
             FROM attempt_option_snapshots aos
             WHERE aos.attempt_id IN (?)
             ORDER BY aos.original_question_id ASC, aos.original_option_id ASC, aos.display_order ASC`,
            [attemptIds]
        );
        optionSnapshotRows = optRows || [];
    }

    // Fallback CLO codes from question_clos if clo_snapshot missing
    const missingCloQuestionIds = new Set();
    answers.forEach((ans) => {
        const parsedClos = parseJsonSafe(ans.cloSnapshot, []);
        if (parsedClos.length === 0 && ans.questionId) {
            missingCloQuestionIds.add(Number(ans.questionId));
        }
    });
    const fallbackClosByQuestion = new Map();
    if (missingCloQuestionIds.size > 0) {
        const [cloRows] = await db.query(
            `SELECT qc.question_id AS "questionId", cc.code
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.is_active = TRUE
             ORDER BY cc.sort_order ASC, cc.code ASC`,
            [Array.from(missingCloQuestionIds)]
        );
        (cloRows || []).forEach((r) => {
            const qId = Number(r.questionId);
            if (!fallbackClosByQuestion.has(qId)) fallbackClosByQuestion.set(qId, []);
            if (r.code && !fallbackClosByQuestion.get(qId).includes(r.code)) {
                fallbackClosByQuestion.get(qId).push(r.code);
            }
        });
    }

    const totalAttempts = attempts.length;
    const cohortSize = totalAttempts ? Math.max(1, Math.ceil(totalAttempts * 0.27)) : 0;
    const upperIds = new Set(attempts.slice(0, cohortSize).map((attempt) => Number(attempt.id)));
    const lowerIds = new Set(attempts.slice(-cohortSize).map((attempt) => Number(attempt.id)));

    // Map snapshotOptionId -> { questionId, optionId, optionText, isCorrect }
    const snapshotOptionMap = new Map();
    const optionsCatalogByQuestion = new Map(); // questionId => Map(optionId => { optionId, text, isCorrect, firstOrder, totalSelected, upperSelected, lowerSelected })
    optionSnapshotRows.forEach((row) => {
        const snapOptId = Number(row.snapshotOptionId);
        const qId = Number(row.questionId);
        const optId = Number(row.optionId || snapOptId);
        snapshotOptionMap.set(snapOptId, { questionId: qId, optionId: optId });

        if (!optionsCatalogByQuestion.has(qId)) optionsCatalogByQuestion.set(qId, new Map());
        const qOpts = optionsCatalogByQuestion.get(qId);
        if (!qOpts.has(optId)) {
            qOpts.set(optId, {
                optionId: optId,
                text: row.optionText || '',
                isCorrect: row.isCorrect === 1 || row.isCorrect === true,
                firstOrder: Number(row.displayOrder || 0),
                totalSelected: 0,
                upperSelected: 0,
                lowerSelected: 0,
            });
        }
    });

    const byQuestion = new Map();
    const answeredCountByAttempt = new Map();
    answers.forEach((answer) => {
        const questionId = Number(answer.questionId);
        const attemptId = Number(answer.attemptId);
        if (!byQuestion.has(questionId)) {
            const parsedClos = parseJsonSafe(answer.cloSnapshot, [])
                .map((c) => c.code || c.cloCode)
                .filter(Boolean);
            const cloCodes = parsedClos.length > 0
                ? Array.from(new Set(parsedClos))
                : (fallbackClosByQuestion.get(questionId) || []);
            byQuestion.set(questionId, {
                id: questionId,
                content: answer.content,
                questionType: answer.questionType || 'single_choice',
                difficulty: answer.difficulty || 'medium',
                cloCodes,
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
        answeredCountByAttempt.set(attemptId, (answeredCountByAttempt.get(attemptId) || 0) + 1);
        const correct = Boolean(answer.isCorrect);
        const inUpper = upperIds.has(attemptId);
        const inLower = lowerIds.has(attemptId);
        item.answered_count += 1;
        item.correct_count += correct ? 1 : 0;
        item.wrong_count += correct ? 0 : 1;
        if (inUpper) {
            item.upperAnswered += 1;
            item.upperCorrect += correct ? 1 : 0;
        }
        if (inLower) {
            item.lowerAnswered += 1;
            item.lowerCorrect += correct ? 1 : 0;
        }

        // Count selected option(s) for distractor analysis
        const selectedSnapIds = [];
        if (answer.selectedOptionSnapshotId != null) {
            selectedSnapIds.push(Number(answer.selectedOptionSnapshotId));
        }
        const multiSnapIds = parseJsonSafe(answer.selectedOptionSnapshotIds, []);
        multiSnapIds.forEach((sid) => {
            const num = Number(sid);
            if (num && !selectedSnapIds.includes(num)) selectedSnapIds.push(num);
        });

        const qOpts = optionsCatalogByQuestion.get(questionId);
        if (qOpts && selectedSnapIds.length > 0) {
            selectedSnapIds.forEach((snapOptId) => {
                const mapped = snapshotOptionMap.get(snapOptId);
                if (!mapped) return;
                const optRec = qOpts.get(mapped.optionId);
                if (!optRec) return;
                optRec.totalSelected += 1;
                if (inUpper) optRec.upperSelected += 1;
                if (inLower) optRec.lowerSelected += 1;
            });
        }
    });

    const hideDiscrimination = totalAttempts < 10;
    const items = [...byQuestion.values()].map((item) => {
        const difficultyIndex = item.answered_count
            ? item.correct_count / item.answered_count
            : 0;
        const upperRate = item.upperAnswered ? item.upperCorrect / item.upperAnswered : 0;
        const lowerRate = item.lowerAnswered ? item.lowerCorrect / item.lowerAnswered : 0;
        const discriminationIndex = roundDecimal(upperRate - lowerRate, 3);
        const actualDifficulty = classifyActualDifficulty(difficultyIndex);
        const difficultyMismatch = detectDifficultyMismatch(item.difficulty, difficultyIndex, item.answered_count);

        // Build distractor list A, B, C, D...
        const qOptsMap = optionsCatalogByQuestion.get(item.id);
        const rawOptions = qOptsMap
            ? Array.from(qOptsMap.values()).sort((a, b) => (a.optionId - b.optionId) || (a.firstOrder - b.firstOrder))
            : [];
        const distractors = rawOptions.map((opt, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const selectRate = item.answered_count > 0
                ? roundDecimal((opt.totalSelected / item.answered_count) * 100, 1)
                : 0;
            const optUpperRate = item.upperAnswered > 0
                ? roundDecimal((opt.upperSelected / item.upperAnswered) * 100, 1)
                : 0;
            const optLowerRate = item.lowerAnswered > 0
                ? roundDecimal((opt.lowerSelected / item.lowerAnswered) * 100, 1)
                : 0;
            const flags = [];
            if (!opt.isCorrect && item.answered_count >= 5 && selectRate < 5) {
                flags.push('non_functioning');
            }
            if (!opt.isCorrect && totalAttempts >= 10 && optUpperRate > optLowerRate + 10) {
                flags.push('attracts_upper');
            }
            return {
                optionId: opt.optionId,
                letter,
                text: opt.text,
                isCorrect: opt.isCorrect,
                selectedCount: opt.totalSelected,
                selectRate,
                upperRate: optUpperRate,
                lowerRate: optLowerRate,
                flags,
            };
        });
        const distractorAlertsCount = distractors.reduce((sum, d) => sum + d.flags.length, 0);

        return {
            id: item.id,
            content: item.content,
            questionType: item.questionType,
            difficulty: item.difficulty,
            actualDifficulty,
            difficultyMismatch,
            cloCodes: item.cloCodes,
            answered_count: item.answered_count,
            correct_count: item.correct_count,
            wrong_count: item.wrong_count,
            wrong_rate: Math.round((1 - difficultyIndex) * 100),
            difficultyIndex: roundDecimal(difficultyIndex, 3),
            discriminationIndex,
            distractors,
            distractorAlertsCount,
        };
    }).sort((left, right) => right.wrong_rate - left.wrong_rate);

    // Descriptive Statistics (scale 10) & KR-20 Reliability
    const scores10 = attempts
        .map((a) => Math.max(0, Math.min(10, Number(a.score || 0) / 10)))
        .sort((a, b) => a - b);
    let mean10 = 0;
    let median10 = 0;
    let sd10 = 0;
    let min10 = 0;
    let max10 = 0;
    let q1_10 = 0;
    let q3_10 = 0;
    const quantileAt = (arr, q) => {
        if (!arr.length) return 0;
        if (arr.length === 1) return arr[0];
        const pos = (arr.length - 1) * q;
        const base = Math.floor(pos);
        const rest = pos - base;
        const next = arr[Math.min(base + 1, arr.length - 1)];
        return arr[base] + (rest * (next - arr[base]));
    };
    if (scores10.length > 0) {
        mean10 = scores10.reduce((sum, v) => sum + v, 0) / scores10.length;
        median10 = quantileAt(scores10, 0.5);
        q1_10 = quantileAt(scores10, 0.25);
        q3_10 = quantileAt(scores10, 0.75);
        min10 = scores10[0];
        max10 = scores10[scores10.length - 1];
        if (scores10.length >= 2) {
            const variance10 = scores10.reduce((sum, v) => sum + ((v - mean10) ** 2), 0) / (scores10.length - 1);
            sd10 = Math.sqrt(variance10);
        }
    }

    // KR-20 calculation: K / (K - 1) * (1 - sum(p_i * q_i) / S_X^2)
    // Chỉ công bố KR-20 khi cỡ mẫu N >= 10 để tránh ảo giác độ tin cậy trên mẫu quá nhỏ
    let kr20 = null;
    const evaluatedItems = items.filter((it) => it.answered_count > 0);
    const K = evaluatedItems.length;
    if (totalAttempts >= 10 && K >= 2) {
        const sumPQ = evaluatedItems.reduce((sum, it) => {
            const p = it.difficultyIndex;
            return sum + (p * (1 - p));
        }, 0);
        const totalPointsSeries = attempts.map((a) => {
            const totalQ = Number(a.totalQuestions || 0);
            if (totalQ > 0 && a.correctAnswers !== null && a.correctAnswers !== undefined) {
                return (Number(a.correctAnswers) / totalQ) * K;
            }
            return (Number(a.score || 0) / 100) * K;
        });
        const meanTotal = totalPointsSeries.reduce((s, v) => s + v, 0) / totalPointsSeries.length;
        const varianceTotal = totalPointsSeries.reduce((s, v) => s + ((v - meanTotal) ** 2), 0)
            / (totalPointsSeries.length - 1);
        if (varianceTotal > 0) {
            const rawKr20 = (K / (K - 1)) * (1 - (sumPQ / varianceTotal));
            kr20 = roundDecimal(Math.max(-1, Math.min(1, rawKr20)), 2);
        }
    }
    const kr20Meta = totalAttempts < 10
        ? { tone: 'neutral', label: 'Cần ≥ 10 bài' }
        : evaluateKr20Status(kr20);

    let sampleStatus = 'adequate';
    let sampleWarning = null;
    if (totalAttempts === 0) {
        sampleStatus = 'empty';
    } else if (totalAttempts < 10) {
        sampleStatus = 'too_small';
        sampleWarning = `Cỡ mẫu quá nhỏ (${totalAttempts} SV < 10): hệ thống ẩn kết luận Độ phân biệt (D) để tránh đánh giá sai lệch chất lượng câu hỏi.`;
    } else if (totalAttempts < 30) {
        sampleStatus = 'small';
        sampleWarning = `Cỡ mẫu nhỏ (${totalAttempts} SV < 30): các chỉ số Độ khó (p), Độ phân biệt (D) và độ tin cậy KR-20 chỉ mang tính tham khảo định hướng.`;
    }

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

    const quizDurationMinutes = Number(quiz.duration || 0);
    let fastHighCount = 0;
    let timePressureCount = 0;
    let minutesSum = 0;
    const correlationPoints = attempts.map((a) => {
        const sec = Math.max(0, Number(a.timeTakenSeconds || 0));
        const minutes = roundDecimal(sec / 60, 1);
        minutesSum += minutes;
        const score10 = roundDecimal(Math.max(0, Math.min(10, Number(a.score || 0) / 10)), 2);
        const effDuration = Number(a.snapshotDurationMinutes || quizDurationMinutes || 0);
        const totalQ = Number(a.totalQuestions || K || 0);
        const answeredCount = answeredCountByAttempt.get(Number(a.id)) ?? totalQ;
        const blankCount = Math.max(0, totalQ - answeredCount);

        let anomaly = 'normal';
        if (effDuration >= 5 && sec > 0 && minutes < effDuration * 0.2 && score10 >= 8.5) {
            anomaly = 'fast_high';
            fastHighCount += 1;
        } else if (effDuration >= 5 && minutes >= effDuration * 0.9 && blankCount >= 2) {
            anomaly = 'time_pressure';
            timePressureCount += 1;
        }
        return {
            attemptId: Number(a.id),
            minutes,
            score10,
            answeredCount,
            totalQuestions: totalQ,
            blankCount,
            anomaly,
        };
    });

    return {
        quiz,
        attemptsCount: totalAttempts,
        cohortSize,
        examStats: {
            questionCount: K,
            mean10: roundDecimal(mean10, 2),
            median10: roundDecimal(median10, 2),
            sd10: roundDecimal(sd10, 2),
            min10: roundDecimal(min10, 2),
            max10: roundDecimal(max10, 2),
            q1_10: roundDecimal(q1_10, 2),
            q3_10: roundDecimal(q3_10, 2),
            kr20,
            kr20Label: kr20Meta.label,
            kr20Tone: kr20Meta.tone,
        },
        sampleInfo: {
            status: sampleStatus,
            hideDiscrimination,
            warning: sampleWarning,
        },
        timeScoreCorrelation: {
            durationMinutes: quizDurationMinutes,
            avgMinutes: totalAttempts > 0 ? roundDecimal(minutesSum / totalAttempts, 1) : 0,
            fastHighCount,
            timePressureCount,
            points: correlationPoints,
        },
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
                COALESCE(es.copy_count, 0) AS "copyCount",
                COALESCE(es.right_click_count, 0) AS "rightClickCount",
                COALESCE(es.fullscreen_exits, 0) AS "fullscreenExits",
                COALESCE(es.presence_gap_seconds, 0) AS "presenceGapSeconds",
                COALESCE(es.concurrent_session_count, 0) AS "concurrentSessionCount",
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
                  es.violation_level, es.tab_switch_count, es.copy_count, es.right_click_count,
                  es.fullscreen_exits, es.presence_gap_seconds, es.concurrent_session_count,
                  es.is_auto_submitted, es.last_heartbeat_at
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

        const currentGap = isInProgress && row.heartbeatGapSeconds != null && Number(row.heartbeatGapSeconds) > 60
            ? Number(row.heartbeatGapSeconds)
            : 0;
        const normalizedViolationLevel = calculateViolationLevel({
            tab_switch_count: row.tabSwitchCount,
            copy_count: row.copyCount,
            right_click_count: row.rightClickCount,
            fullscreen_exits: row.fullscreenExits,
            presence_gap_seconds: Number(row.presenceGapSeconds || 0) + currentGap,
            concurrent_session_count: row.concurrentSessionCount,
        });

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
            copyCount: Number(row.copyCount || 0),
            fullscreenExits: Number(row.fullscreenExits || 0),
            presenceGapSeconds: Number(row.presenceGapSeconds || 0),
            currentPresenceGapSeconds: currentGap,
            concurrentSessionCount: Number(row.concurrentSessionCount || 0),
            violationLevel: normalizedViolationLevel,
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
