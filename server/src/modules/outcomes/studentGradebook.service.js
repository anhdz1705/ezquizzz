const db = require('../../infrastructure/database/pool');
const {
    evaluateRubricLevel,
    normalizeRubricCriteria,
    evaluateMultiCriteriaRubric,
} = require('./clos.service');
const {
    ensureFixedExamSetsSchema,
    normalizeQuizRubricLevels,
} = require('../quizzes/quizzes.service');
const {
    DEFAULT_PASSING_SCORE_PERCENT,
    calculateLetterGrade,
    isQuizResultReleased,
    selectQuizAttemptForPolicy,
} = require('./gradingPolicy');

function roundOne(val) {
    return Math.round((Number(val) || 0) * 10) / 10;
}

function convertTo10Scale(rawScore) {
    if (rawScore === null || rawScore === undefined) return null;
    const num = Number(rawScore);
    if (Number.isNaN(num)) return null;
    const clamped = Math.max(0, Math.min(100, num));
    return Math.round((clamped / 10) * 10) / 10;
}

function parseCloSnapshot(rawSnapshot) {
    if (!rawSnapshot) return [];
    let parsed = rawSnapshot;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return [];
        }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed
        .map((item) => {
            if (typeof item === 'object' && item !== null) {
                const cloId = Number(item.cloId || item.clo_id || item.id);
                if (!cloId) return null;
                return { cloId, weight: Number(item.weight || 100) };
            }
            const cloId = Number(item);
            return cloId ? { cloId, weight: 100 } : null;
        })
        .filter(Boolean);
}

/**
 * Tính mức đạt CLO thống nhất theo đúng chuẩn toán học của Báo cáo Khảo thí (`attainment.service.js`):
 * - Chỉ tính trên các bài thi ĐÃ CÔNG BỐ KẾT QUẢ (`isQuizResultReleased`).
 * - Áp dụng chính sách lượt thi `attempt_policy` (`latest` | `best` | `average`) theo từng bài thi.
 * - Tôn trọng trọng số `clo.weight` trên câu hỏi, trọng số hiệu dụng $w_{c,k} = W_k \cdot (M_{c,k}/T_k)$
 *   hoặc `equal_components` theo cấu hình `courses.aggregation_method`.
 */
async function computeStudentCourseClos({
    courseId,
    studentId,
    clos,
    attemptPolicy = 'latest',
    threshold = 50,
    target = 70,
}) {
    if (!clos.length) {
        return {
            closMap: new Map(),
            evaluatedAttemptIds: [],
        };
    }

    const [attemptRows] = await db.query(
        `SELECT qa.id AS attempt_id, qa.quiz_id, qa.score, qa.submitted_at,
                q.assessment_component_id,
                ac.weight AS component_weight,
                qs.show_result_after, qs.show_explanation,
                COALESCE(q.close_time, qs.close_at) AS close_at
         FROM quiz_attempts qa
         JOIN quizzes q ON q.id = qa.quiz_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         WHERE q.course_id = ? AND qa.user_id = ? AND qa.status = 'submitted'
         ORDER BY qa.submitted_at DESC, qa.id DESC`,
        [courseId, studentId]
    );

    const [allocRows] = await db.query(
        `SELECT cca.component_id, cca.clo_id, cca.percent
         FROM component_clo_allocations cca
         JOIN assessment_components ac ON ac.id = cca.component_id
         WHERE ac.course_id = ?`,
        [courseId]
    );
    const allocMap = new Map();
    for (const alloc of allocRows) {
        const cmpId = Number(alloc.component_id);
        if (!allocMap.has(cmpId)) allocMap.set(cmpId, new Map());
        allocMap.get(cmpId).set(Number(alloc.clo_id), Number(alloc.percent || 0));
    }

    const releasedAttempts = attemptRows.filter((row) => isQuizResultReleased(row));
    if (!releasedAttempts.length) {
        return {
            closMap: new Map(),
            evaluatedAttemptIds: [],
        };
    }

    // Gom theo từng bài thi để áp dụng attempt_policy đồng bộ với attainment.service.js
    const attemptsByQuiz = new Map();
    for (const att of releasedAttempts) {
        const qId = Number(att.quiz_id);
        if (!attemptsByQuiz.has(qId)) attemptsByQuiz.set(qId, []);
        attemptsByQuiz.get(qId).push(att);
    }

    const selectedAttempts = [];
    const policy = String(attemptPolicy || 'latest').toLowerCase();
    for (const quizAttempts of attemptsByQuiz.values()) {
        if (policy === 'average') {
            selectedAttempts.push(...quizAttempts);
        } else {
            const chosen = selectQuizAttemptForPolicy(quizAttempts, policy);
            if (chosen) selectedAttempts.push(chosen);
        }
    }

    const attemptLookup = new Map(selectedAttempts.map((a) => [Number(a.attempt_id), a]));
    const selectedAttemptIds = Array.from(attemptLookup.keys());

    if (!selectedAttemptIds.length) {
        return {
            closMap: new Map(),
            evaluatedAttemptIds: [],
        };
    }

    const [questionRows] = await db.query(
        `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                aa.is_correct
         FROM attempt_question_snapshots aqs
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE aqs.attempt_id IN (?)`,
        [selectedAttemptIds]
    );

    // Fallback mapping CLO nếu snapshot rỗng
    const missingQIds = new Set();
    for (const row of questionRows) {
        if (parseCloSnapshot(row.clo_snapshot).length === 0 && row.original_question_id) {
            missingQIds.add(Number(row.original_question_id));
        }
    }

    const fallbackClosByQ = new Map();
    if (missingQIds.size > 0) {
        const missingArr = Array.from(missingQIds);
        const [fallbackRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.course_id = ?
             UNION
             SELECT qbr.question_id, qbr.clo_id, 100 AS weight
             FROM question_bank_reviews qbr
             JOIN course_clos cc ON cc.id = qbr.clo_id
             WHERE qbr.question_id IN (?) AND cc.course_id = ? AND qbr.clo_id IS NOT NULL`,
            [missingArr, courseId, missingArr, courseId]
        );
        for (const fb of fallbackRows) {
            const qId = Number(fb.question_id);
            if (!fallbackClosByQ.has(qId)) fallbackClosByQ.set(qId, []);
            const list = fallbackClosByQ.get(qId);
            if (!list.some((item) => item.cloId === Number(fb.clo_id))) {
                list.push({
                    cloId: Number(fb.clo_id),
                    weight: Number(fb.weight || 100),
                });
            }
        }
    }

    // Tổng hợp điểm theo Thành phần đánh giá (trọng số hiệu dụng w_{c,k} = W_k * alpha_{c,k} / 100)
    // hoặc fallback trực tiếp theo câu hỏi nếu bài thi chưa gắn thành phần đánh giá
    const directCloScores = new Map(); // cloId => { earned, max }
    const componentCloBuckets = new Map(); // `${cloId}_${compId}` => { weight, alphaPct, earned, max, totalQuizPts }
    const quizTotalPtsByAttempt = new Map(); // attemptId => totalPoints

    for (const row of questionRows) {
        const attId = Number(row.attempt_id);
        quizTotalPtsByAttempt.set(attId, (quizTotalPtsByAttempt.get(attId) || 0) + Number(row.points || 1));
    }

    for (const row of questionRows) {
        const att = attemptLookup.get(Number(row.attempt_id));
        if (!att) continue;
        const points = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        let cloItems = parseCloSnapshot(row.clo_snapshot);
        if (cloItems.length === 0) {
            cloItems = fallbackClosByQ.get(Number(row.original_question_id)) || [];
        }
        if (cloItems.length === 0) continue;

        const cmpId = att.assessment_component_id ? Number(att.assessment_component_id) : null;
        const cmpWeight = Number(att.component_weight || 0);

        for (const item of cloItems) {
            const weightFraction = Number(item.weight || 100) / 100;
            const cloMax = points * weightFraction;
            const cloEarned = isCorrect ? cloMax : 0;

            if (!directCloScores.has(item.cloId)) directCloScores.set(item.cloId, { earned: 0, max: 0 });
            const dObj = directCloScores.get(item.cloId);
            dObj.earned += cloEarned;
            dObj.max += cloMax;

            if (cmpId && cmpWeight > 0) {
                const key = `${item.cloId}_${cmpId}`;
                if (!componentCloBuckets.has(key)) {
                    componentCloBuckets.set(key, {
                        cloId: item.cloId,
                        compId: cmpId,
                        weight: cmpWeight,
                        alphaPct: allocMap.get(cmpId)?.get(item.cloId) || 0,
                        earned: 0,
                        max: 0,
                        totalQuizPts: 0,
                        seenAttempts: new Set(),
                    });
                }
                const bucket = componentCloBuckets.get(key);
                bucket.earned += cloEarned;
                bucket.max += cloMax;
                if (!bucket.seenAttempts.has(Number(row.attempt_id))) {
                    bucket.seenAttempts.add(Number(row.attempt_id));
                    bucket.totalQuizPts += Number(quizTotalPtsByAttempt.get(Number(row.attempt_id)) || 0);
                }
            }
        }
    }

    const closMap = new Map();

    for (const clo of clos) {
        const cloId = Number(clo.id);
        const cloThreshold = Number(clo.threshold ?? threshold);
        const cloTarget = Number(clo.target ?? target);

        let cloScorePercent = null;
        const directObj = directCloScores.get(cloId);
        if (directObj && directObj.max > 0) {
            let weightedNum = 0;
            let weightedDen = 0;
            for (const bucket of componentCloBuckets.values()) {
                if (bucket.cloId !== cloId || bucket.max <= 0) continue;
                const compAtt = (bucket.earned / bucket.max) * 100;
                const wck = bucket.alphaPct > 0
                    ? (bucket.weight * bucket.alphaPct) / 100
                    : (bucket.weight * (bucket.max / Math.max(1, bucket.totalQuizPts)));
                if (wck > 0) {
                    weightedNum += wck * compAtt;
                    weightedDen += wck;
                }
            }
            cloScorePercent = weightedDen > 0
                ? Math.min(100, roundOne(weightedNum / weightedDen))
                : Math.min(100, roundOne((directObj.earned / directObj.max) * 100));
        }

        const isMet = cloScorePercent !== null && cloScorePercent >= cloThreshold;
        const status = cloScorePercent === null
            ? 'pending'
            : cloScorePercent >= cloTarget
                ? 'exceeded'
                : cloScorePercent >= cloThreshold
                    ? 'met'
                    : 'unmet';

        closMap.set(cloId, {
            scorePercent: cloScorePercent,
            isMet,
            threshold: cloThreshold,
            target: cloTarget,
            status,
        });
    }

    return {
        closMap,
        evaluatedAttemptIds: selectedAttemptIds,
    };
}

/**
 * Lấy toàn bộ bảng điểm theo từng học phần của sinh viên
 */
async function getStudentGradebook(studentId) {
    await ensureFixedExamSetsSchema();
    // 0. Lấy thông tin định danh học vụ của sinh viên để phục vụ trích xuất Phiếu kết quả bài thi
    const [studentRows] = await db.query(
        `SELECT id, name, email, student_code, cohort_class
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [studentId]
    );
    const studentRow = studentRows[0] || {};
    const studentInfo = {
        id: Number(studentRow.id || studentId),
        name: studentRow.name || 'Sinh viên',
        email: studentRow.email || '',
        studentCode: studentRow.student_code || '',
        cohortClass: studentRow.cohort_class || '',
    };

    // 1. Tìm các lớp học phần và môn học sinh viên tham gia (ưu tiên lớp có ghi danh hợp lệ status = 'enrolled')
    const [courses] = await db.query(
        `SELECT DISTINCT
            c.id AS course_id,
            c.code AS course_code,
            c.name AS course_name,
            c.name_en AS course_name_en,
            c.credits,
            c.student_threshold,
            c.class_target,
            c.show_clo_to_students,
            c.attempt_policy,
            COALESCE(cc.id, 0) AS class_id,
            COALESCE(cc.class_code, 'Lớp học phần') AS class_code,
            COALESCE(cc.class_name, c.name) AS class_name,
            COALESCE(s.code, '2026-2027_HK1') AS semester_code,
            COALESCE(s.name, 'Học kỳ 1 (2026-2027)') AS semester_name,
            COALESCE(s.is_active, TRUE) AS semester_is_active,
            COALESCE(u.name, 'Giảng viên phụ trách') AS teacher_name,
            u.email AS teacher_email,
            ce.status AS enrollment_status,
            ce.ban_reason,
            CASE WHEN ce.id IS NOT NULL THEN 0 ELSE 1 END AS is_enrolled_rank
         FROM courses c
         LEFT JOIN course_classes cc ON cc.course_id = c.id
         LEFT JOIN class_enrollments ce
                ON ce.class_id = cc.id
               AND ce.status IN ('enrolled', 'banned')
               AND (ce.student_id = ? OR LOWER(ce.email) = LOWER((SELECT email FROM users WHERE id = ?)))
         LEFT JOIN academic_semesters s ON s.id = cc.semester_id
         LEFT JOIN users u ON u.id = cc.teacher_id
         WHERE ce.id IS NOT NULL
            OR EXISTS (
                SELECT 1 FROM quiz_participants qp
                JOIN quizzes q ON q.id = qp.quiz_id
                WHERE q.course_id = c.id AND qp.student_id = ?
            )
            OR c.id IN (SELECT DISTINCT q.course_id FROM quizzes q JOIN quiz_attempts qa ON qa.quiz_id = q.id WHERE qa.user_id = ?)
         ORDER BY c.code ASC, is_enrolled_rank ASC, class_id DESC`,
        [studentId, studentId, studentId, studentId]
    );

    const courseMap = new Map();
    for (const row of courses) {
        const courseId = Number(row.course_id);
        if (!courseMap.has(courseId)) {
            courseMap.set(courseId, row);
        }
    }
    const courseList = Array.from(courseMap.values());

    const courseGradeDetails = [];
    const allExams = [];
    let totalExamsCount = 0;
    let completedExamsCount = 0;
    let passedExamsCount = 0;
    let highestExamScore10 = null;
    let totalClosAssessed = 0;
    let totalClosMet = 0;

    for (const c of courseList) {
        const courseId = Number(c.course_id);
        const credits = Number(c.credits || 3);
        const threshold = Number(c.student_threshold || 50);
        const target = Number(c.class_target || 70);
        const showCloToStudents = Boolean(c.show_clo_to_students);
        const attemptPolicy = String(c.attempt_policy || 'latest').toLowerCase();

        // 2. Lấy danh sách thành phần đánh giá và tất cả bài thi của học phần/lớp học phần
        const [courseComponentsRows] = await db.query(
            `SELECT id, group_type, name, weight, is_final_exam, sort_order
             FROM assessment_components
             WHERE course_id = ?
             ORDER BY sort_order ASC, id ASC`,
            [courseId]
        );
        const managedWeightPercent = roundOne(
            courseComponentsRows.reduce((sum, cmp) => sum + Number(cmp.weight || 0), 0)
        );

        const [quizRows] = await db.query(
            `SELECT q.id, q.title, q.question_count, q.duration, q.passing_score, q.scope, q.class_id,
                    q.assessment_component_id,
                    ac.name AS component_name, ac.group_type AS component_group,
                    ac.weight AS component_weight, ac.is_final_exam AS component_is_final_exam,
                    ac.rubric_criteria AS component_rubric_criteria,
                    q.status AS quiz_status, q.rubric_levels, q.rubric_criteria, q.parent_quiz_id,
                    (SELECT pq.rubric_levels FROM quizzes pq WHERE pq.id = q.parent_quiz_id LIMIT 1) AS parent_rubric_levels,
                    (SELECT pq.rubric_criteria FROM quizzes pq WHERE pq.id = q.parent_quiz_id LIMIT 1) AS parent_rubric_criteria,
                    (SELECT COUNT(DISTINCT qa_all.user_id) FROM quiz_attempts qa_all WHERE qa_all.quiz_id = q.id AND qa_all.status = 'submitted' AND qa_all.invalidated_at IS NULL) AS class_participant_count,
                    (SELECT ROUND(AVG(qa_all.score), 1) FROM quiz_attempts qa_all WHERE qa_all.quiz_id = q.id AND qa_all.status = 'submitted' AND qa_all.invalidated_at IS NULL) AS class_avg_score_percent,
                    qs.show_result_after, qs.show_explanation,
                    COALESCE(q.close_time, qs.close_at) AS close_at,
                    qa.id AS attempt_id, qa.score, qa.correct_answers, qa.total_questions,
                    qa.started_at, qa.time_taken_seconds,
                    qa.status AS attempt_status, qa.result AS attempt_result, qa.submitted_at,
                    acs.exam_set_code, acs.passing_score AS snapshot_passing_score,
                    acs.rubric_criteria_snapshot
             FROM quizzes q
             LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted'
             LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = qa.id
             WHERE q.course_id = ?
               AND (
                   (q.scope = 'class' AND (q.class_id = ? OR ? = 0))
                   OR qa.id IS NOT NULL
                   OR (q.scope = 'common' AND NOT EXISTS (
                       SELECT 1 FROM quizzes child_q
                       WHERE child_q.parent_quiz_id = q.id
                         AND (child_q.class_id = ? OR ? = 0)
                   ))
               )
               AND (q.status IN ('published', 'archived') OR qa.id IS NOT NULL)
             ORDER BY q.id ASC, qa.submitted_at DESC`,
            [studentId, courseId, c.class_id || 0, c.class_id || 0, c.class_id || 0, c.class_id || 0]
        );

        // Gom các lượt làm theo từng bài thi (quiz_id) — "Của bài nào ra bài đó"
        const quizGroupMap = new Map();
        for (const row of quizRows) {
            const qId = Number(row.id);
            if (!quizGroupMap.has(qId)) {
                quizGroupMap.set(qId, {
                    meta: row,
                    submittedAttempts: [],
                    releasedAttempts: [],
                });
            }
            const entry = quizGroupMap.get(qId);
            if (row.attempt_id && row.attempt_status === 'submitted') {
                entry.submittedAttempts.push(row);
                if (isQuizResultReleased(row)) {
                    entry.releasedAttempts.push(row);
                }
            }
        }

        const courseExams = [];
        for (const [qId, entry] of quizGroupMap.entries()) {
            const qMeta = entry.meta;
            const rubricLevels = normalizeQuizRubricLevels(qMeta.rubric_levels || qMeta.parent_rubric_levels);
            const hasSubmitted = entry.submittedAttempts.length > 0;
            const hasReleased = entry.releasedAttempts.length > 0;

            let chosenAttempt = null;
            let scorePercent = null;
            if (hasReleased) {
                if (attemptPolicy === 'average') {
                    chosenAttempt = entry.releasedAttempts[0];
                    const sum = entry.releasedAttempts.reduce((acc, a) => acc + Number(a.score || 0), 0);
                    scorePercent = roundOne(sum / entry.releasedAttempts.length);
                } else {
                    chosenAttempt = selectQuizAttemptForPolicy(entry.releasedAttempts, attemptPolicy) || entry.releasedAttempts[0];
                    scorePercent = chosenAttempt?.score != null ? roundOne(chosenAttempt.score) : null;
                }
            } else if (hasSubmitted) {
                chosenAttempt = entry.submittedAttempts[0];
            }

            const score10 = scorePercent !== null ? convertTo10Scale(scorePercent) : null;
            const classParticipantCount = Number(qMeta.class_participant_count || 0);
            const canShowClassComparison = classParticipantCount >= 10 && isQuizResultReleased(qMeta);
            const classAverageScore10 = canShowClassComparison
                && qMeta.class_avg_score_percent !== null
                && qMeta.class_avg_score_percent !== undefined
                ? convertTo10Scale(qMeta.class_avg_score_percent)
                : null;
            const passingPercent = Number(
                chosenAttempt?.snapshot_passing_score
                ?? qMeta.passing_score
                ?? DEFAULT_PASSING_SCORE_PERCENT
            );
            const isPassed = scorePercent !== null
                ? (attemptPolicy !== 'average' && chosenAttempt?.attempt_result
                    ? chosenAttempt.attempt_result === 'passed'
                    : scorePercent >= passingPercent)
                : false;
            const rubricEvaluation = scorePercent !== null ? evaluateRubricLevel(scorePercent, rubricLevels) : null;
            const questionCount = Number(chosenAttempt?.total_questions || qMeta.question_count || 0);
            const correctAnswers = hasReleased && chosenAttempt?.correct_answers != null
                ? Number(chosenAttempt.correct_answers)
                : null;
            let timeTakenSeconds = null;
            if (chosenAttempt) {
                if (chosenAttempt.time_taken_seconds != null && Number.isFinite(Number(chosenAttempt.time_taken_seconds))) {
                    timeTakenSeconds = Math.max(0, Math.floor(Number(chosenAttempt.time_taken_seconds)));
                } else if (chosenAttempt.started_at && chosenAttempt.submitted_at) {
                    const diffSec = Math.floor(
                        (new Date(chosenAttempt.submitted_at).getTime() - new Date(chosenAttempt.started_at).getTime()) / 1000
                    );
                    if (Number.isFinite(diffSec) && diffSec >= 0) {
                        const maxSec = Number(qMeta.duration || 0) > 0 ? Number(qMeta.duration) * 60 : diffSec;
                        timeTakenSeconds = Math.min(diffSec, maxSec);
                    }
                }
            }
            const canReviewAnswers = Boolean(hasReleased && chosenAttempt?.attempt_id);

            totalExamsCount += 1;
            if (score10 !== null) {
                completedExamsCount += 1;
                if (isPassed) passedExamsCount += 1;
                if (highestExamScore10 === null || score10 > highestExamScore10) {
                    highestExamScore10 = score10;
                }
            }

            const examItem = {
                quizId: qId,
                componentId: qMeta.assessment_component_id ? Number(qMeta.assessment_component_id) : qId,
                assessmentComponentId: qMeta.assessment_component_id ? Number(qMeta.assessment_component_id) : null,
                componentName: qMeta.component_name || null,
                componentGroup: qMeta.component_group || null,
                componentWeight: qMeta.component_weight != null ? Number(qMeta.component_weight) : null,
                isFinalExam: Boolean(qMeta.component_is_final_exam),
                quizTitle: qMeta.title,
                name: qMeta.title,
                courseId,
                courseCode: c.course_code,
                courseName: c.course_name,
                credits,
                classId: c.class_id,
                classCode: c.class_code,
                className: c.class_name,
                semesterCode: c.semester_code,
                semesterName: c.semester_name,
                teacherName: c.teacher_name,
                attemptId: chosenAttempt?.attempt_id || null,
                attemptsCount: entry.submittedAttempts.length,
                examSetCode: chosenAttempt?.exam_set_code || null,
                duration: Number(qMeta.duration || 0),
                timeTakenSeconds,
                questionCount,
                correctAnswers,
                canReviewAnswers,
                scorePercent,
                score10,
                classAverageScore10,
                passingScore10: convertTo10Scale(passingPercent),
                isAssessed: score10 !== null,
                isPendingRelease: hasSubmitted && !hasReleased,
                isPassed,
                status: score10 !== null ? (isPassed ? 'passed' : 'failed') : (hasSubmitted ? 'pending_release' : 'not_taken'),
                rubricEvaluation,
                rubricLevels,
                _rawRubricCriteria: chosenAttempt?.rubric_criteria_snapshot
                    || qMeta.component_rubric_criteria
                    || qMeta.rubric_criteria
                    || qMeta.parent_rubric_criteria
                    || null,
                submittedAt: chosenAttempt?.submitted_at || null,
            };

            courseExams.push(examItem);
            allExams.push(examItem);
        }

        // Tính chi tiết đánh giá Rubric nhiều tiêu chí theo CLO cho các bài thi đã công bố điểm
        const attemptIdsForRubric = courseExams
            .filter((ex) => ex.isAssessed && ex.attemptId && ex._rawRubricCriteria)
            .map((ex) => Number(ex.attemptId));
        const cloScoresByAttemptId = new Map();
        if (attemptIdsForRubric.length > 0) {
            const [snapRows] = await db.query(
                `SELECT aqs.attempt_id, aqs.points, aqs.clo_snapshot, aa.is_correct
                 FROM attempt_question_snapshots aqs
                 LEFT JOIN attempt_answers aa
                   ON aa.attempt_id = aqs.attempt_id
                  AND aa.attempt_question_snapshot_id = aqs.id
                 WHERE aqs.attempt_id IN (?)`,
                [attemptIdsForRubric]
            );
            for (const row of snapRows) {
                const aId = Number(row.attempt_id);
                if (!cloScoresByAttemptId.has(aId)) cloScoresByAttemptId.set(aId, new Map());
                const aMap = cloScoresByAttemptId.get(aId);
                const parsedClos = parseCloSnapshot(row.clo_snapshot);
                const pts = Number(row.points || 1);
                const isRight = row.is_correct === 1 || row.is_correct === true;
                for (const item of parsedClos) {
                    const cId = Number(item.cloId || item.clo_id || item.id);
                    const cCode = item.code ? String(item.code).toUpperCase() : null;
                    if (!cId && !cCode) continue;
                    const weightFrac = Number(item.weight || 100) / 100;
                    const maxP = pts * weightFrac;
                    const earnedP = isRight ? maxP : 0;
                    const key = cId || cCode;
                    if (!aMap.has(key)) aMap.set(key, { cloId: cId, code: cCode, earned: 0, max: 0 });
                    const rec = aMap.get(key);
                    rec.earned += earnedP;
                    rec.max += maxP;
                }
            }
        }
        for (const ex of courseExams) {
            const criteria = normalizeRubricCriteria(ex._rawRubricCriteria, ex.rubricLevels);
            delete ex._rawRubricCriteria;
            if (ex.isAssessed && criteria) {
                const aMap = ex.attemptId ? cloScoresByAttemptId.get(Number(ex.attemptId)) : null;
                const cloLookup = {};
                if (aMap) {
                    for (const rec of aMap.values()) {
                        const pct = rec.max > 0 ? roundOne((rec.earned / rec.max) * 100) : 0;
                        const entry = { percent: pct, earned: roundOne(rec.earned), max: roundOne(rec.max), assessed: true };
                        if (rec.cloId) cloLookup[rec.cloId] = entry;
                        if (rec.code) cloLookup[rec.code] = entry;
                    }
                }
                ex.rubricCriteriaEvaluation = evaluateMultiCriteriaRubric(
                    criteria,
                    { overallPercent: ex.scorePercent, cloScores: cloLookup },
                    ex.rubricLevels
                );
            } else {
                ex.rubricCriteriaEvaluation = null;
            }
        }

        // 3. Lấy mức độ đạt CLO của học phần này cho sinh viên từ các bài thi đã công bố
        const [clos] = await db.query(
            `SELECT id, code, description, domain, bloom_level, threshold, target
             FROM course_clos
             WHERE course_id = ? AND is_active = TRUE
             ORDER BY sort_order ASC, code ASC`,
            [courseId]
        );

        let courseMetClos = 0;
        let cloDetails = [];

        if (showCloToStudents && clos.length > 0) {
            const { closMap } = await computeStudentCourseClos({
                courseId,
                studentId,
                clos,
                attemptPolicy,
                threshold,
                target,
            });

            cloDetails = clos.map((clo) => {
                const computed = closMap.get(Number(clo.id));
                const scorePercent = computed?.scorePercent ?? null;
                const isMet = Boolean(computed?.isMet);
                if (isMet) courseMetClos++;

                return {
                    id: clo.id,
                    code: clo.code,
                    description: clo.description,
                    bloomLevel: clo.bloom_level,
                    threshold: computed?.threshold ?? Number(clo.threshold ?? threshold),
                    target: computed?.target ?? Number(clo.target ?? target),
                    scorePercent,
                    isMet,
                    status: computed?.status || 'pending',
                };
            });

            const evaluatedClosCount = cloDetails.filter((item) => item.status !== 'pending').length;
            totalClosAssessed += evaluatedClosCount;
            totalClosMet += courseMetClos;
        }

        const evaluatedClosInCourse = cloDetails.filter((item) => item.status !== 'pending').length;
        const assessedExamsInCourse = courseExams.filter((e) => e.score10 !== null);
        const passedExamsInCourse = assessedExamsInCourse.filter((e) => e.isPassed);

        // Tính điểm tổng hợp theo trọng số Thành phần đánh giá (chuẩn hóa trên trọng số đã có điểm)
        const scoresByComponentId = new Map();
        for (const exam of assessedExamsInCourse) {
            if (!exam.assessmentComponentId || !exam.componentWeight) continue;
            const cId = Number(exam.assessmentComponentId);
            if (!scoresByComponentId.has(cId)) {
                scoresByComponentId.set(cId, {
                    weight: Number(exam.componentWeight),
                    scores: [],
                });
            }
            scoresByComponentId.get(cId).scores.push(Number(exam.score10));
        }

        let assessedWeightPercent = 0;
        let weightedScoreSum = 0;
        for (const entry of scoresByComponentId.values()) {
            if (!entry.scores.length) continue;
            const compAvg10 = entry.scores.reduce((s, v) => s + v, 0) / entry.scores.length;
            assessedWeightPercent += entry.weight;
            weightedScoreSum += compAvg10 * entry.weight;
        }
        assessedWeightPercent = roundOne(assessedWeightPercent);
        const weightedCourseScore10 = assessedWeightPercent > 0
            ? roundOne(weightedScoreSum / assessedWeightPercent)
            : null;

        courseGradeDetails.push({
            courseId,
            courseCode: c.course_code,
            courseName: c.course_name,
            courseNameEn: c.course_name_en,
            credits,
            classId: c.class_id,
            classCode: c.class_code,
            className: c.class_name,
            semesterCode: c.semester_code,
            semesterName: c.semester_name,
            semesterIsActive: c.semester_is_active !== false && c.semester_is_active !== 0,
            teacherName: c.teacher_name,
            teacherEmail: c.teacher_email,
            enrollmentStatus: c.enrollment_status || 'enrolled',
            isBanned: c.enrollment_status === 'banned',
            banReason: c.ban_reason || null,
            studentThreshold: threshold,
            classTarget: target,
            showCloToStudents,
            assessmentComponents: courseComponentsRows.map((cmp) => ({
                id: Number(cmp.id),
                name: cmp.name,
                groupType: cmp.group_type,
                weight: Number(cmp.weight),
                isFinalExam: Boolean(cmp.is_final_exam),
            })),
            managedWeightPercent,
            assessedWeightPercent,
            isPartialCourseWeight: assessedWeightPercent > 0 && assessedWeightPercent < 99.99,
            weightedCourseScore10,
            weightedPassed: weightedCourseScore10 !== null ? weightedCourseScore10 >= 4.0 : null,
            exams: courseExams,
            components: courseExams,
            totalExamsCount: courseExams.length,
            assessedExamsCount: assessedExamsInCourse.length,
            passedExamsCount: passedExamsInCourse.length,
            clos: cloDetails,
            cloSummary: showCloToStudents && clos.length > 0 ? {
                totalClos: clos.length,
                evaluatedClos: evaluatedClosInCourse,
                metClos: courseMetClos,
                attainmentRate: evaluatedClosInCourse > 0 ? Math.round((courseMetClos / evaluatedClosInCourse) * 100) : 0,
            } : null,
        });
    }

    const overallAttainmentRate = totalClosAssessed > 0 ? Math.round((totalClosMet / totalClosAssessed) * 100) : 0;

    return {
        student: studentInfo,
        summary: {
            totalCourses: courseList.length,
            totalExams: totalExamsCount,
            completedExamsCount,
            passedExamsCount,
            highestExamScore10,
            totalClosAssessed,
            totalClosMet,
            overallAttainmentRate,
        },
        exams: allExams,
        courses: courseGradeDetails,
    };
}

/**
 * Lấy dữ liệu biểu đồ Radar năng lực CLO chi tiết của một môn học (chặn IDOR + tôn trọng show_clo_to_students & công bố điểm)
 */
async function getStudentCourseCloRadar(studentId, courseId) {
    const [courses] = await db.query(
        `SELECT id, code, name, credits, student_threshold, class_target,
                show_clo_to_students, attempt_policy, aggregation_method
         FROM courses
         WHERE id = ?`,
        [courseId]
    );

    if (!courses.length) {
        const error = new Error('Không tìm thấy học phần.');
        error.statusCode = 404;
        throw error;
    }

    // Kiểm tra quyền truy cập: sinh viên phải ghi danh lớp thuộc học phần hoặc đã tham gia bài thi của học phần
    const [accessRows] = await db.query(
        `SELECT 1
         FROM courses c
         WHERE c.id = ?
           AND (
               EXISTS (
                   SELECT 1 FROM course_classes cc
                   JOIN class_enrollments ce ON ce.class_id = cc.id
                   WHERE cc.course_id = c.id
                     AND ce.status = 'enrolled'
                     AND (ce.student_id = ? OR LOWER(ce.email) = LOWER((SELECT email FROM users WHERE id = ?)))
               )
               OR EXISTS (
                   SELECT 1 FROM quiz_participants qp
                   JOIN quizzes q ON q.id = qp.quiz_id
                   WHERE q.course_id = c.id AND qp.student_id = ?
               )
               OR EXISTS (
                   SELECT 1 FROM quiz_attempts qa
                   JOIN quizzes q ON q.id = qa.quiz_id
                   WHERE q.course_id = c.id AND qa.user_id = ?
               )
           )
         LIMIT 1`,
        [courseId, studentId, studentId, studentId, studentId]
    );
    if (!accessRows.length) {
        const error = new Error('Bạn chưa ghi danh hoặc không có quyền xem dữ liệu học phần này.');
        error.statusCode = 403;
        throw error;
    }

    const course = courses[0];
    if (!course.show_clo_to_students) {
        const error = new Error('Học phần này hiện chưa công bố phân tích chuẩn đầu ra CLO cho sinh viên.');
        error.statusCode = 403;
        error.code = 'CLO_VISIBILITY_DISABLED';
        throw error;
    }

    const threshold = Number(course.student_threshold || 50);
    const target = Number(course.class_target || 70);
    const attemptPolicy = String(course.attempt_policy || 'latest').toLowerCase();

    const [clos] = await db.query(
        `SELECT id, code, description, domain, bloom_level, level_text, threshold, target
         FROM course_clos
         WHERE course_id = ? AND is_active = TRUE
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    const { closMap } = await computeStudentCourseClos({
        courseId,
        studentId,
        clos,
        attemptPolicy,
        threshold,
        target,
    });

    let metCount = 0;
    let exceededCount = 0;
    let unmetCount = 0;
    let evaluatedCount = 0;
    let totalScoreSum = 0;

    const radarData = clos.map((clo) => {
        const computed = closMap.get(Number(clo.id));
        const cloThreshold = computed?.threshold ?? Number(clo.threshold ?? threshold);
        const cloTarget = computed?.target ?? Number(clo.target ?? target);
        const scorePercent = computed?.scorePercent ?? null;
        const status = computed?.status || 'pending';

        if (scorePercent !== null) {
            evaluatedCount++;
            totalScoreSum += scorePercent;
            if (status === 'exceeded') {
                exceededCount++;
                metCount++;
            } else if (status === 'met') {
                metCount++;
            } else {
                unmetCount++;
            }
        }

        return {
            cloId: clo.id,
            code: clo.code,
            name: clo.code,
            fullDescription: clo.description,
            domain: clo.domain || 'Cognitive',
            bloomLevel: clo.bloom_level || 'Hiểu (Understand)',
            levelText: clo.level_text || '',
            studentScore: scorePercent ?? 0,
            threshold: cloThreshold,
            target: cloTarget,
            status,
        };
    });

    return {
        course: {
            id: course.id,
            code: course.code,
            name: course.name,
            credits: Number(course.credits || 3),
            studentThreshold: threshold,
            classTarget: target,
            showCloToStudents: Boolean(course.show_clo_to_students),
        },
        radarData,
        summary: {
            totalClos: clos.length,
            evaluatedClos: evaluatedCount,
            metCount,
            exceededCount,
            unmetCount,
            pendingCount: Math.max(0, clos.length - evaluatedCount),
            attainmentRate: evaluatedCount > 0 ? Math.round((metCount / evaluatedCount) * 100) : 0,
            averageScore: evaluatedCount > 0 ? Math.round(totalScoreSum / evaluatedCount) : 0,
        },
    };
}

module.exports = {
    getStudentGradebook,
    getStudentCourseCloRadar,
    calculateLetterGrade,
};
