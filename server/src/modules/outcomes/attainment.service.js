const db = require('../../infrastructure/database/pool');
const { ensureTeacherOwnsCourse } = require('./courses.service');
const {
    normalizeRubricLevels,
    evaluateRubricLevel,
    computeRubricDistribution,
    buildDefaultRubricCriteriaFromClos,
    normalizeRubricCriteria,
    evaluateMultiCriteriaRubric,
} = require('./clos.service');
const {
    ensureFixedExamSetsSchema,
    normalizeQuizRubricLevels,
} = require('../quizzes/quizzes.service');
const {
    getLetterGrade,
    isCoursePassed,
    createEmptyGradeDistribution,
} = require('./gradingPolicy');

function roundOne(val) {
    return Math.round((Number(val) || 0) * 10) / 10;
}

function roundTwo(val) {
    return Math.round((Number(val) || 0) * 100) / 100;
}

function computeLinearQuantile(sortedAsc, p) {
    if (!sortedAsc.length) return 0;
    if (sortedAsc.length === 1) return sortedAsc[0];
    const pos = (sortedAsc.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    const next = sortedAsc[Math.min(base + 1, sortedAsc.length - 1)];
    return sortedAsc[base] + (rest * (next - sortedAsc[base]));
}

function buildScoreAnalytics(scorePercents = []) {
    const histogram = Array.from({ length: 10 }, (_, idx) => ({
        bucketIndex: idx,
        label: idx === 9 ? '9.0–10' : `${idx}.0–${idx}.9`,
        rangeLabel: idx === 9 ? '9.0 – 10.0đ' : `${idx}.0 – ${idx}.9đ`,
        count: 0,
        percent: 0,
    }));

    const scores10 = scorePercents
        .map((pct) => Math.max(0, Math.min(10, Number(pct || 0) / 10)))
        .sort((a, b) => a - b);

    if (!scores10.length) {
        return {
            scoreStats: {
                mean10: 0,
                median10: 0,
                sd10: 0,
                min10: 0,
                max10: 0,
                q1_10: 0,
                q3_10: 0,
            },
            scoreHistogram: histogram,
        };
    }

    const total = scores10.length;
    scores10.forEach((s10) => {
        const idx = Math.min(9, Math.max(0, Math.floor(s10)));
        histogram[idx].count += 1;
    });
    histogram.forEach((b) => {
        b.percent = roundOne((b.count / total) * 100);
    });

    const mean10 = scores10.reduce((sum, v) => sum + v, 0) / total;
    const median10 = computeLinearQuantile(scores10, 0.5);
    const q1_10 = computeLinearQuantile(scores10, 0.25);
    const q3_10 = computeLinearQuantile(scores10, 0.75);
    const sd10 = total >= 2
        ? Math.sqrt(scores10.reduce((sum, v) => sum + ((v - mean10) ** 2), 0) / (total - 1))
        : 0;

    return {
        scoreStats: {
            mean10: roundTwo(mean10),
            median10: roundTwo(median10),
            sd10: roundTwo(sd10),
            min10: roundTwo(scores10[0]),
            max10: roundTwo(scores10[total - 1]),
            q1_10: roundTwo(q1_10),
            q3_10: roundTwo(q3_10),
        },
        scoreHistogram: histogram,
    };
}

/**
 * Tính mức độ đạt CLO cho một bài thi cụ thể (Quiz Level).
 * Được sử dụng trong tab "Chuẩn đầu ra (CLO)" của màn hình Báo cáo bài thi (ReportPanel).
 */
async function calculateQuizCloAttainment(quizId, teacherId) {
    await ensureFixedExamSetsSchema();
    // 1. Kiểm tra quyền sở hữu bài thi và lấy thông tin bài thi + học phần
    const [quizRows] = await db.query(
        `SELECT q.id, q.title, q.course_id, q.assessment_component_id, q.passing_score,
                q.rubric_levels, q.rubric_criteria, q.parent_quiz_id,
                (SELECT pq.rubric_levels FROM quizzes pq WHERE pq.id = q.parent_quiz_id LIMIT 1) AS parent_rubric_levels,
                (SELECT pq.rubric_criteria FROM quizzes pq WHERE pq.id = q.parent_quiz_id LIMIT 1) AS parent_rubric_criteria,
                c.code AS course_code, c.name AS course_name,
                c.student_threshold, c.class_target, c.attempt_policy,
                ac.name AS component_name, ac.weight AS component_weight, ac.group_type,
                ac.rubric_criteria AS component_rubric_criteria
         FROM quizzes q
         LEFT JOIN courses c ON c.id = q.course_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.id = ?
           AND (
               q.created_by = ?
               OR cc.teacher_id = ?
               OR EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta
                   WHERE cta.course_id = q.course_id
                     AND cta.teacher_id = ?
               )
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
           )
         LIMIT 1`,
        [quizId, teacherId, teacherId, teacherId, teacherId]
    );

    if (!quizRows.length) {
        const error = new Error('Không tìm thấy bài thi hoặc bạn không có quyền truy cập.');
        error.statusCode = 404;
        throw error;
    }

    const quiz = quizRows[0];
    const threshold = Number(quiz.student_threshold || 50);
    const target = Number(quiz.class_target || 70);
    const attemptPolicy = quiz.attempt_policy || 'latest';
    const quizRubricLevels = normalizeQuizRubricLevels(quiz.rubric_levels || quiz.parent_rubric_levels);
    let quizRubricCriteria = normalizeRubricCriteria(
        quiz.component_rubric_criteria || quiz.rubric_criteria || quiz.parent_rubric_criteria,
        quizRubricLevels
    );

    // 2. Lấy danh sách CLO của học phần (nếu có liên kết học phần)
    let courseClos = [];
    if (quiz.course_id) {
        const [clos] = await db.query(
            `SELECT id, code, description, domain, bloom_level, threshold, target, is_core, sort_order, rubric_levels
             FROM course_clos
             WHERE course_id = ? AND is_active = TRUE
             ORDER BY sort_order ASC, code ASC`,
            [quiz.course_id]
        );
        courseClos = clos;
    }

    if (!quizRubricCriteria && quiz.assessment_component_id && courseClos.length > 0) {
        const [compAllocs] = await db.query(
            `SELECT clo_id, percent FROM component_clo_allocations WHERE component_id = ? ORDER BY clo_id ASC`,
            [quiz.assessment_component_id]
        );
        quizRubricCriteria = buildDefaultRubricCriteriaFromClos(compAllocs, courseClos);
    }

    // 3. Lấy tất cả lượt thi đã nộp ('submitted') của bài thi
    const [allAttempts] = await db.query(
        `SELECT a.id, a.user_id, a.score, a.total_questions, a.correct_answers, a.submitted_at,
                u.name AS student_name, u.email AS student_email,
                acs.exam_set_code
         FROM quiz_attempts a
         JOIN users u ON u.id = a.user_id
         LEFT JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         WHERE a.quiz_id = ? AND a.status = 'submitted'
         ORDER BY a.user_id ASC,
                  ${attemptPolicy === 'best' ? 'a.score DESC, a.submitted_at DESC' : 'a.submitted_at DESC'}`,
        [quizId]
    );

    // Lọc theo attempt_policy: mỗi sinh viên 1 lượt hợp lệ
    const validAttemptsMap = new Map();
    for (const att of allAttempts) {
        if (!validAttemptsMap.has(att.user_id)) {
            validAttemptsMap.set(att.user_id, att);
        }
    }
    const validAttempts = Array.from(validAttemptsMap.values());
    const validAttemptsById = new Map(validAttempts.map((a) => [Number(a.id), a]));
    const validAttemptIds = validAttempts.map((a) => a.id);

    if (validAttemptIds.length === 0) {
        const [linkedCloRows] = await db.query(
            `SELECT qc.clo_id, COUNT(DISTINCT qq.question_id) AS question_count
             FROM quiz_questions qq
             JOIN question_clos qc ON qc.question_id = qq.question_id
             WHERE qq.quiz_id = ?
             GROUP BY qc.clo_id`,
            [quizId]
        );
        const linkedCountByCloId = new Map(
            linkedCloRows.map((r) => [Number(r.clo_id), Number(r.question_count || 0)])
        );
        const attachedCourseClos = courseClos.filter((c) => linkedCountByCloId.has(Number(c.id)));
        return {
            quiz: {
                id: quiz.id,
                title: quiz.title,
                courseId: quiz.course_id,
                courseCode: quiz.course_code,
                courseName: quiz.course_name,
                componentName: quiz.component_name,
            },
            totalStudents: 0,
            threshold,
            target,
            rubricLevels: quizRubricLevels,
            rubricDistribution: computeRubricDistribution([], quizRubricLevels),
            rubricCriteria: quizRubricCriteria || [],
            criteriaSummary: [],
            examSetDistribution: [],
            examSetEquivalence: {
                setCount: 0,
                maxCountDiff: 0,
                maxScoreDiff10: 0,
                hasDifficultyGap: false,
            },
            ...buildScoreAnalytics([]),
            clos: attachedCourseClos.map((c) => ({
                id: c.id,
                code: c.code,
                description: c.description,
                bloomLevel: c.bloom_level,
                maxPointsInQuiz: 0,
                questionCount: linkedCountByCloId.get(Number(c.id)) || 0,
                averageAttainment: 0,
                passCount: 0,
                passRate: 0,
                isMet: false,
            })),
            studentResults: [],
            warnings: ['Chưa có sinh viên nào hoàn thành bài thi này.'],
        };
    }

    // 4. Lấy snapshot câu hỏi và câu trả lời của các lượt thi hợp lệ
    const [questionRows] = await db.query(
        `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                aa.is_correct
         FROM attempt_question_snapshots aqs
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE aqs.attempt_id IN (?)`,
        [validAttemptIds]
    );

    // Fallback: nếu câu hỏi chưa có clo_snapshot, kiểm tra bảng question_clos
    const missingSnapshotQuestionIds = new Set();
    for (const q of questionRows) {
        if (!q.clo_snapshot || (Array.isArray(q.clo_snapshot) && q.clo_snapshot.length === 0)) {
            missingSnapshotQuestionIds.add(q.original_question_id);
        }
    }

    const fallbackClosByQuestion = new Map();
    if (missingSnapshotQuestionIds.size > 0 && quiz.course_id) {
        const [fallbackRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight,
                    cc.code, cc.description, cc.bloom_level
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.course_id = ?`,
            [Array.from(missingSnapshotQuestionIds), quiz.course_id]
        );
        for (const row of fallbackRows) {
            const qId = Number(row.question_id);
            if (!fallbackClosByQuestion.has(qId)) fallbackClosByQuestion.set(qId, []);
            fallbackClosByQuestion.get(qId).push({
                cloId: Number(row.clo_id),
                code: row.code,
                description: row.description,
                weight: Number(row.weight || 100),
                bloomLevel: row.bloom_level,
            });
        }
    }

    // 5. Tính điểm đạt cho từng sinh viên theo từng CLO
    // Structure: studentResults = Map(userId => { student, clos: Map(cloId => { earned, max }) })
    const studentMap = new Map();
    const cloMetaMap = new Map(); // cloId => { id, code, description, bloomLevel, questions: Set(), maxPoints }

    // Khởi tạo cloMetaMap từ courseClos
    for (const clo of courseClos) {
        cloMetaMap.set(clo.id, {
            id: clo.id,
            code: clo.code,
            description: clo.description,
            bloomLevel: clo.bloom_level,
            isCore: Boolean(clo.is_core),
            threshold: Number(clo.threshold || threshold),
            target: Number(clo.target || target),
            questions: new Set(),
            maxPoints: 0,
        });
    }

    for (const att of validAttempts) {
        studentMap.set(att.user_id, {
            userId: att.user_id,
            studentName: att.student_name,
            studentEmail: att.student_email,
            attemptId: att.id,
            score: Number(att.score || 0),
            percentage: Number(att.score || 0),
            submittedAt: att.submitted_at,
            cloScores: new Map(), // cloId => { earnedPoints, maxPoints }
        });
    }

    for (const row of questionRows) {
        const att = validAttemptsById.get(Number(row.attempt_id));
        if (!att) continue;

        let clos = row.clo_snapshot;
        if (typeof clos === 'string') {
            try { clos = JSON.parse(clos); } catch { clos = []; }
        }
        if (!clos || !Array.isArray(clos) || clos.length === 0) {
            clos = fallbackClosByQuestion.get(Number(row.original_question_id)) || [];
        }

        const questionPoints = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        for (const cloItem of clos) {
            const cloId = Number(cloItem.cloId || cloItem.clo_id || cloItem.id);
            if (!cloId) continue;

            const weightFraction = Number(cloItem.weight || 100) / 100;
            const cloMaxPoints = questionPoints * weightFraction;
            const cloEarnedPoints = isCorrect ? cloMaxPoints : 0;

            if (!cloMetaMap.has(cloId)) {
                cloMetaMap.set(cloId, {
                    id: cloId,
                    code: cloItem.code || `CLO${cloId}`,
                    description: cloItem.description || '',
                    bloomLevel: cloItem.bloomLevel || cloItem.bloom_level || '',
                    threshold,
                    target,
                    questions: new Set(),
                    maxPoints: 0,
                });
            }

            const meta = cloMetaMap.get(cloId);
            meta.questions.add(row.original_question_id);

            const studentEntry = studentMap.get(att.user_id);
            if (studentEntry) {
                if (!studentEntry.cloScores.has(cloId)) {
                    studentEntry.cloScores.set(cloId, { earned: 0, max: 0 });
                }
                const scoreObj = studentEntry.cloScores.get(cloId);
                scoreObj.earned += cloEarnedPoints;
                scoreObj.max += cloMaxPoints;
            }
        }
    }

    // 6. Tổng hợp thống kê CLO cấp bài thi (chỉ giữ các CLO thực sự gắn câu hỏi trong bài thi)
    const evaluatedClos = Array.from(cloMetaMap.values())
        .filter((meta) => meta.questions.size > 0)
        .map((meta) => {
        let totalAttainmentSum = 0;
        let passCount = 0;
        let validStudentCountForClo = 0;

        for (const student of studentMap.values()) {
            const cloScore = student.cloScores.get(meta.id);
            if (cloScore && cloScore.max > 0) {
                validStudentCountForClo += 1;
                const attainment = (cloScore.earned / cloScore.max) * 100;
                totalAttainmentSum += attainment;
                if (attainment >= meta.threshold) {
                    passCount += 1;
                }
            }
        }

        const averageAttainment = validStudentCountForClo > 0
            ? roundOne(totalAttainmentSum / validStudentCountForClo)
            : 0;
        const passRate = validStudentCountForClo > 0
            ? roundOne((passCount / validStudentCountForClo) * 100)
            : 0;

        return {
            id: meta.id,
            code: meta.code,
            description: meta.description,
            bloomLevel: meta.bloomLevel,
            isCore: Boolean(meta.isCore),
            questionCount: meta.questions.size,
            threshold: meta.threshold,
            target: meta.target,
            averageAttainment,
            passCount,
            totalStudents: validStudentCountForClo,
            passRate,
            isMet: passRate >= meta.target,
        };
    });

    // 7. Định dạng kết quả sinh viên theo từng CLO
    const studentResults = Array.from(studentMap.values()).map((s) => {
        const cloDetails = {};
        for (const meta of evaluatedClos) {
            const scoreObj = s.cloScores.get(meta.id);
            if (scoreObj && scoreObj.max > 0) {
                const percent = roundOne((scoreObj.earned / scoreObj.max) * 100);
                cloDetails[meta.code] = {
                    cloId: meta.id,
                    earned: roundOne(scoreObj.earned),
                    max: roundOne(scoreObj.max),
                    percent,
                    isPassed: percent >= meta.threshold,
                };
            } else {
                cloDetails[meta.code] = {
                    cloId: meta.id,
                    earned: 0,
                    max: 0,
                    percent: 0,
                    isPassed: false,
                    unassessed: true,
                };
            }
        }

        return {
            userId: s.userId,
            studentName: s.studentName,
            studentEmail: s.studentEmail,
            attemptId: s.attemptId,
            quizScore: s.score,
            quizPercentage: s.percentage,
            rubricEvaluation: evaluateRubricLevel(s.score, quizRubricLevels),
            rubricCriteriaEvaluation: quizRubricCriteria
                ? evaluateMultiCriteriaRubric(quizRubricCriteria, { overallPercent: s.score, cloScores: cloDetails }, quizRubricLevels)
                : null,
            submittedAt: s.submittedAt,
            clos: cloDetails,
        };
    });

    const quizRubricDistribution = computeRubricDistribution(
        validAttempts.map((a) => Number(a.score || 0)),
        quizRubricLevels
    );

    const criteriaSummary = Array.isArray(quizRubricCriteria)
        ? quizRubricCriteria.map((crit) => {
            const percents = [];
            for (const sr of studentResults) {
                const matched = sr.rubricCriteriaEvaluation?.criteria?.find((c) => c.id === crit.id || c.code === crit.code);
                if (matched && matched.isAssessed && matched.scorePercent !== null) {
                    percents.push(Number(matched.scorePercent));
                }
            }
            const avgPercent = percents.length > 0
                ? roundOne(percents.reduce((acc, v) => acc + v, 0) / percents.length)
                : null;
            return {
                id: crit.id,
                code: crit.code,
                title: crit.title,
                cloId: crit.clo_id,
                cloCode: crit.clo_code,
                weight: crit.weight,
                assessedCount: percents.length,
                averagePercent: avgPercent,
                averageLevel: avgPercent !== null ? evaluateRubricLevel(avgPercent, crit.levels) : null,
                distribution: computeRubricDistribution(percents, crit.levels),
            };
        })
        : [];

    // Thống kê phân bổ mã đề cân bằng + đối sánh độ đồng đều điểm số giữa các mã đề
    const quizPassingScore = Number(quiz.passing_score ?? threshold ?? 50);
    const examSetGroupMap = new Map();
    for (const att of validAttempts) {
        const code = att.exam_set_code || null;
        if (!code) continue;
        if (!examSetGroupMap.has(code)) {
            examSetGroupMap.set(code, []);
        }
        examSetGroupMap.get(code).push(Number(att.score || 0));
    }
    const examSetDistribution = Array.from(examSetGroupMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([setCode, rawScores]) => {
            const count = rawScores.length;
            const scores10 = rawScores.map((s) => Math.max(0, Math.min(10, s / 10)));
            const mean10 = count > 0 ? scores10.reduce((acc, v) => acc + v, 0) / count : 0;
            const sd10 = count >= 2
                ? Math.sqrt(scores10.reduce((acc, v) => acc + ((v - mean10) ** 2), 0) / (count - 1))
                : 0;
            const passCount = rawScores.filter((s) => s >= quizPassingScore).length;
            return {
                setCode,
                count,
                percent: validAttempts.length > 0 ? roundOne((count / validAttempts.length) * 100) : 0,
                averageScore10: roundTwo(mean10),
                sd10: roundTwo(sd10),
                passCount,
                passRate: count > 0 ? roundOne((passCount / count) * 100) : 0,
            };
        });

    const examSetCounts = examSetDistribution.map((s) => s.count);
    const examSetMeans10 = examSetDistribution.map((s) => s.averageScore10);
    const maxCountDiff = examSetCounts.length >= 2
        ? Math.max(...examSetCounts) - Math.min(...examSetCounts)
        : 0;
    const maxScoreDiff10 = examSetMeans10.length >= 2
        ? roundTwo(Math.max(...examSetMeans10) - Math.min(...examSetMeans10))
        : 0;
    const examSetEquivalence = {
        setCount: examSetDistribution.length,
        maxCountDiff,
        maxScoreDiff10,
        hasDifficultyGap: examSetDistribution.length >= 2 && validAttempts.length >= 6 && maxScoreDiff10 > 1.0,
    };

    const { scoreStats, scoreHistogram } = buildScoreAnalytics(validAttempts.map((a) => Number(a.score || 0)));

    // 8. Cảnh báo phương pháp luận & phát hiện bất thường phân bố (UC94)
    const warnings = [];
    const anomalies = [];
    const quizPassedCount = validAttempts.filter((a) => Number(a.score || 0) >= quizPassingScore).length;
    const quizPassRate = validAttempts.length > 0
        ? roundOne((quizPassedCount / validAttempts.length) * 100)
        : 0;

    if (validAttempts.length > 0 && validAttempts.length < 30) {
        warnings.push(`Cỡ mẫu làm bài (${validAttempts.length} SV) nhỏ hơn 30. Kết luận thống kê chỉ mang tính tham khảo.`);
    }
    for (const clo of evaluatedClos) {
        if (clo.questionCount > 0 && clo.questionCount < 3) {
            warnings.push(`Chuẩn đầu ra ${clo.code} chỉ có ${clo.questionCount} câu hỏi trong đề (khuyến nghị ≥ 3 câu để đo tin cậy).`);
        }
        if (clo.questionCount > 0 && !clo.isMet) {
            warnings.push(`Chuẩn đầu ra ${clo.code} chưa đạt chỉ tiêu lớp (Đạt ${clo.passRate}% / Chỉ tiêu ${clo.target}%).`);
            if (validAttempts.length > 0 && quizPassRate >= 70 && (clo.isCore || clo.passRate < 50)) {
                anomalies.push(
                    `Điểm bài thi đạt cao (${quizPassRate}% qua bài) nhưng ${clo.code}${clo.isCore ? ' (cốt lõi)' : ''} chỉ đạt ${clo.passRate}% — cần rà soát lại nội dung giảng dạy hoặc độ khó câu hỏi của CLO này.`
                );
            }
        }
    }

    return {
        quiz: {
            id: quiz.id,
            title: quiz.title,
            courseId: quiz.course_id,
            courseCode: quiz.course_code,
            courseName: quiz.course_name,
            componentName: quiz.component_name,
            componentWeight: quiz.component_weight,
        },
        totalStudents: validAttempts.length,
        quizPassRate,
        threshold,
        target,
        rubricLevels: quizRubricLevels,
        rubricDistribution: quizRubricDistribution,
        rubricCriteria: quizRubricCriteria,
        criteriaSummary,
        examSetDistribution,
        examSetEquivalence,
        scoreStats,
        scoreHistogram,
        clos: evaluatedClos,
        studentResults,
        warnings,
        anomalies,
    };
}

/**
 * Tính mức độ đạt chuẩn đầu ra gộp toàn học phần (Course Level Attainment).
 * Áp dụng công thức trọng số hiệu dụng (effective weights) giữa các thành phần đánh giá.
 */
async function calculateCourseCloAttainment(courseId, teacherId, options = {}) {
    if (options && options.classId) {
        return calculateClassCloAttainment(options.classId, teacherId);
    }
    const course = await ensureTeacherOwnsCourse(teacherId, courseId);
    const threshold = Number(course.student_threshold || 50);
    const target = Number(course.class_target || 70);
    const attemptPolicy = course.attempt_policy || 'latest';

    // 1. Lấy danh sách CLO của học phần
    const [clos] = await db.query(
        `SELECT id, code, description, domain, bloom_level, threshold, target, rubric_levels, is_core, sort_order
         FROM course_clos
         WHERE course_id = ? AND is_active = TRUE
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    // 2. Lấy danh sách thành phần đánh giá kèm phân bổ CLO
    const [components] = await db.query(
        `SELECT ac.id, ac.name, ac.group_type, ac.weight, ac.sort_order
         FROM assessment_components ac
         WHERE ac.course_id = ?
         ORDER BY ac.sort_order ASC, ac.id ASC`,
        [courseId]
    );

    const [allocations] = await db.query(
        `SELECT cca.component_id, cca.clo_id, cca.percent
         FROM component_clo_allocations cca
         JOIN assessment_components ac ON ac.id = cca.component_id
         WHERE ac.course_id = ?`,
        [courseId]
    );

    const allocationsByComponent = new Map();
    for (const alloc of allocations) {
        const cId = Number(alloc.component_id);
        if (!allocationsByComponent.has(cId)) allocationsByComponent.set(cId, new Map());
        allocationsByComponent.get(cId).set(Number(alloc.clo_id), Number(alloc.percent || 0));
    }

    // 3. Lấy tất cả bài thi thuộc học phần này (Chủ nhiệm học phần / Admin xem toàn bộ ca thi của môn)
    const isLeadOrAdmin = course.can_manage_syllabus || course.user_system_role === 'admin';
    const [quizzes] = await db.query(
        isLeadOrAdmin
            ? `SELECT q.id, q.title, q.assessment_component_id, q.status,
                      ac.name AS component_name, ac.weight AS component_weight
               FROM quizzes q
               LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
               WHERE q.course_id = ?`
            : `SELECT q.id, q.title, q.assessment_component_id, q.status,
                      ac.name AS component_name, ac.weight AS component_weight
               FROM quizzes q
               LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
               WHERE q.course_id = ?
                 AND (
                     q.created_by = ?
                     OR q.class_id IN (SELECT id FROM course_classes WHERE teacher_id = ?)
                 )`,
        isLeadOrAdmin ? [courseId] : [courseId, teacherId, teacherId]
    );

    const quizIds = quizzes.map((q) => q.id);

    if (quizIds.length === 0) {
        return {
            course: {
                id: course.id,
                code: course.code,
                name: course.name,
                credits: course.credits,
                studentThreshold: threshold,
                classTarget: target,
                attemptPolicy,
            },
            totalStudents: 0,
            components: components.map((c) => ({
                id: c.id,
                name: c.name,
                weight: Number(c.weight),
                quizCount: 0,
            })),
            clos: clos.map((c) => ({
                id: c.id,
                code: c.code,
                description: c.description,
                bloomLevel: c.bloom_level,
                isCore: c.is_core,
                threshold: Number(c.threshold || threshold),
                target: Number(c.target || target),
                effectiveWeight: 0,
                averageAttainment: 0,
                passCount: 0,
                passRate: 0,
                isMet: false,
                status: 'unassessed',
            })),
            students: [],
            radarData: clos.map((c) => ({
                subject: c.code,
                attainment: 0,
                target,
                threshold,
                fullMark: 100,
            })),
            warnings: ['Học phần chưa có bài thi nào được tạo.'],
        };
    }

    // 4. Lấy tất cả các lượt nộp của các bài thi trong học phần
    const [allAttempts] = await db.query(
        `SELECT a.id, a.quiz_id, a.user_id, a.score, a.total_questions, a.correct_answers, a.submitted_at,
                u.name AS student_name, u.email AS student_email,
                q.assessment_component_id
         FROM quiz_attempts a
         JOIN users u ON u.id = a.user_id
         JOIN quizzes q ON q.id = a.quiz_id
         WHERE a.quiz_id IN (?) AND a.status = 'submitted'
         ORDER BY a.user_id ASC, a.quiz_id ASC,
                  ${attemptPolicy === 'best' ? 'a.score DESC, a.submitted_at DESC' : 'a.submitted_at DESC'}`,
        [quizIds]
    );

    // Lọc: mỗi sinh viên chỉ lấy 1 lượt hợp lệ cho mỗi quiz_id
    const validAttemptsMap = new Map(); // key: `${userId}_${quizId}` => attempt
    const allStudentIds = new Set();
    const studentsInfo = new Map(); // userId => { name, email }

    for (const att of allAttempts) {
        const key = `${att.user_id}_${att.quiz_id}`;
        if (!validAttemptsMap.has(key)) {
            validAttemptsMap.set(key, att);
        }
        allStudentIds.add(att.user_id);
        if (!studentsInfo.has(att.user_id)) {
            studentsInfo.set(att.user_id, {
                id: att.user_id,
                name: att.student_name,
                email: att.student_email,
            });
        }
    }

    const validAttempts = Array.from(validAttemptsMap.values());
    const validAttemptIds = validAttempts.map((a) => a.id);

    if (validAttemptIds.length === 0) {
        return {
            course: {
                id: course.id,
                code: course.code,
                name: course.name,
                credits: course.credits,
                studentThreshold: threshold,
                classTarget: target,
                attemptPolicy,
            },
            totalStudents: 0,
            components: components.map((c) => ({
                id: c.id,
                name: c.name,
                weight: Number(c.weight),
                quizCount: quizzes.filter((q) => q.assessment_component_id === c.id).length,
            })),
            clos: clos.map((c) => ({
                id: c.id,
                code: c.code,
                description: c.description,
                bloomLevel: c.bloom_level,
                isCore: c.is_core,
                threshold: Number(c.threshold || threshold),
                target: Number(c.target || target),
                effectiveWeight: 0,
                averageAttainment: 0,
                passCount: 0,
                passRate: 0,
                isMet: false,
                status: 'unassessed',
            })),
            students: [],
            radarData: clos.map((c) => ({
                subject: c.code,
                attainment: 0,
                target,
                threshold,
                fullMark: 100,
            })),
            warnings: ['Chưa có sinh viên nào nộp bài thi trong học phần này.'],
        };
    }

    // 5. Lấy snapshot câu hỏi & câu trả lời
    const [questionRows] = await db.query(
        `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                aa.is_correct
         FROM attempt_question_snapshots aqs
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE aqs.attempt_id IN (?)`,
        [validAttemptIds]
    );

    // Fallback nếu thiếu snapshot
    const missingQuestionIds = new Set();
    for (const q of questionRows) {
        if (!q.clo_snapshot || (Array.isArray(q.clo_snapshot) && q.clo_snapshot.length === 0)) {
            missingQuestionIds.add(q.original_question_id);
        }
    }
    const fallbackClosByQuestion = new Map();
    if (missingQuestionIds.size > 0) {
        const [fallbackRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight,
                    cc.code, cc.description, cc.bloom_level
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.course_id = ?`,
            [Array.from(missingQuestionIds), courseId]
        );
        for (const row of fallbackRows) {
            const qId = Number(row.question_id);
            if (!fallbackClosByQuestion.has(qId)) fallbackClosByQuestion.set(qId, []);
            fallbackClosByQuestion.get(qId).push({
                cloId: Number(row.clo_id),
                code: row.code,
                description: row.description,
                weight: Number(row.weight || 100),
                bloomLevel: row.bloom_level,
            });
        }
    }

    // 6. Xây dựng cấu trúc dữ liệu theo từng Bài thi (Quiz) -> CLO & tổng điểm bài thi T_k:
    // studentQuizCloScores: Map(userId => Map(quizId => Map(cloId => { earned, max })))
    // studentQuizTotals: Map(userId => Map(quizId => totalMaxPoints))
    const studentQuizCloScores = new Map();
    const studentQuizTotals = new Map();
    const attemptLookup = new Map(validAttempts.map((a) => [a.id, a]));
    const componentById = new Map(components.map((c) => [Number(c.id), c]));

    for (const row of questionRows) {
        const att = attemptLookup.get(row.attempt_id);
        if (!att) continue;

        const qId = Number(att.quiz_id);
        const questionPoints = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        if (!studentQuizTotals.has(att.user_id)) {
            studentQuizTotals.set(att.user_id, new Map());
        }
        const sTotalMap = studentQuizTotals.get(att.user_id);
        sTotalMap.set(qId, (sTotalMap.get(qId) || 0) + questionPoints);

        let cloList = row.clo_snapshot;
        if (typeof cloList === 'string') {
            try { cloList = JSON.parse(cloList); } catch { cloList = []; }
        }
        if (!cloList || !Array.isArray(cloList) || cloList.length === 0) {
            cloList = fallbackClosByQuestion.get(Number(row.original_question_id)) || [];
        }

        for (const item of cloList) {
            const cloId = Number(item.cloId || item.clo_id || item.id);
            if (!cloId) continue;

            const weightFraction = Number(item.weight || 100) / 100;
            const cloMaxPoints = questionPoints * weightFraction;
            const cloEarnedPoints = isCorrect ? cloMaxPoints : 0;

            if (!studentQuizCloScores.has(att.user_id)) {
                studentQuizCloScores.set(att.user_id, new Map());
            }
            const sQuizMap = studentQuizCloScores.get(att.user_id);
            if (!sQuizMap.has(qId)) sQuizMap.set(qId, new Map());
            const sCloMap = sQuizMap.get(qId);

            if (!sCloMap.has(cloId)) sCloMap.set(cloId, { earned: 0, max: 0 });
            const sScore = sCloMap.get(cloId);
            sScore.earned += cloEarnedPoints;
            sScore.max += cloMaxPoints;
        }
    }

    // Tổng trọng số hiệu dụng đề cương của từng CLO trên các thành phần đánh giá
    const syllabusCloEffectiveWeight = new Map();
    for (const clo of clos) {
        let sumW = 0;
        for (const cmp of components) {
            const alpha = allocationsByComponent.get(Number(cmp.id))?.get(Number(clo.id)) || 0;
            if (alpha > 0) {
                sumW += (Number(cmp.weight || 0) * alpha) / 100;
            }
        }
        syllabusCloEffectiveWeight.set(Number(clo.id), roundOne(sumW));
    }

    // 7. Tính điểm đạt CLO A_{s,c} cho từng sinh viên theo trọng số hiệu dụng w_{c,k} = W_k * alpha_{c,k} / 100
    // (tự động fallback về tổng hợp trực tiếp điểm câu hỏi nếu bài thi chưa gắn thành phần đánh giá)
    const studentsReport = [];

    for (const userId of allStudentIds) {
        const studentInfo = studentsInfo.get(userId);
        const sQuizMap = studentQuizCloScores.get(userId) || new Map();
        const sTotalMap = studentQuizTotals.get(userId) || new Map();

        const closAttainment = {};
        let totalWeightedAttainment = 0;
        let totalCloWeights = 0;

        for (const clo of clos) {
            let sumEarned = 0;
            let sumMax = 0;
            const componentBuckets = new Map(); // compId => { comp, earned, max, totalQuizPts }
            const quizBreakdown = [];

            for (const q of quizzes) {
                const qId = Number(q.id);
                const sScore = sQuizMap.get(qId)?.get(clo.id);

                let quizCloPercent = 0;
                let hasAttempt = false;

                if (sScore && sScore.max > 0) {
                    quizCloPercent = (sScore.earned / sScore.max) * 100;
                    hasAttempt = true;
                    sumEarned += sScore.earned;
                    sumMax += sScore.max;

                    const cmpId = q.assessment_component_id ? Number(q.assessment_component_id) : null;
                    const cmpObj = cmpId ? componentById.get(cmpId) : null;
                    if (cmpObj && Number(cmpObj.weight || 0) > 0) {
                        if (!componentBuckets.has(cmpId)) {
                            componentBuckets.set(cmpId, {
                                comp: cmpObj,
                                earned: 0,
                                max: 0,
                                totalQuizPts: 0,
                            });
                        }
                        const bucket = componentBuckets.get(cmpId);
                        bucket.earned += sScore.earned;
                        bucket.max += sScore.max;
                        bucket.totalQuizPts += Number(sTotalMap.get(qId) || sScore.max);
                    }
                }

                if (hasAttempt) {
                    const cmpId = q.assessment_component_id ? Number(q.assessment_component_id) : null;
                    const cmpObj = cmpId ? componentById.get(cmpId) : null;
                    const alphaPct = cmpId ? (allocationsByComponent.get(cmpId)?.get(Number(clo.id)) || 0) : 0;
                    const qEffectiveWeight = cmpObj
                        ? roundOne(
                            alphaPct > 0
                                ? (Number(cmpObj.weight || 0) * alphaPct) / 100
                                : (Number(cmpObj.weight || 0) * (sScore.max / Math.max(1, Number(sTotalMap.get(qId) || sScore.max))))
                        )
                        : roundOne(sScore.max);
                    quizBreakdown.push({
                        quizId: qId,
                        componentId: cmpId || qId,
                        quizTitle: q.title,
                        componentName: cmpObj?.name || q.title,
                        componentWeight: cmpObj ? Number(cmpObj.weight) : null,
                        effectiveWeight: qEffectiveWeight,
                        earnedPoints: roundOne(sScore.earned),
                        maxPoints: roundOne(sScore.max),
                        attainment: roundOne(quizCloPercent),
                        evaluated: true,
                    });
                }
            }

            const cloThreshold = Number(clo.threshold || threshold);
            const hasAssessment = sumMax > 0;
            let finalPercent = 0;
            if (hasAssessment) {
                if (componentBuckets.size > 0) {
                    let weightedNum = 0;
                    let weightedDen = 0;
                    for (const [cmpId, bucket] of componentBuckets.entries()) {
                        if (bucket.max <= 0) continue;
                        const compAtt = (bucket.earned / bucket.max) * 100;
                        const Wk = Number(bucket.comp.weight || 0);
                        const alphaPct = allocationsByComponent.get(cmpId)?.get(Number(clo.id)) || 0;
                        const wck = alphaPct > 0
                            ? (Wk * alphaPct) / 100
                            : (Wk * (bucket.max / Math.max(1, bucket.totalQuizPts)));
                        if (wck > 0) {
                            weightedNum += wck * compAtt;
                            weightedDen += wck;
                        }
                    }
                    finalPercent = weightedDen > 0
                        ? Math.min(100, roundOne(weightedNum / weightedDen))
                        : Math.min(100, roundOne((sumEarned / sumMax) * 100));
                } else {
                    finalPercent = Math.min(100, roundOne((sumEarned / sumMax) * 100));
                }
            }
            const isPassed = hasAssessment && finalPercent >= cloThreshold;

            closAttainment[clo.code] = {
                cloId: clo.id,
                code: clo.code,
                percent: finalPercent,
                isPassed,
                threshold: cloThreshold,
                assessed: hasAssessment,
                components: quizBreakdown,
            };

            if (hasAssessment) {
                totalWeightedAttainment += finalPercent;
                totalCloWeights += 1;
            }
        }

        const averageAllClos = totalCloWeights > 0 ? roundOne(totalWeightedAttainment / totalCloWeights) : 0;

        studentsReport.push({
            userId,
            name: studentInfo.name,
            email: studentInfo.email,
            averageAttainment: averageAllClos,
            clos: closAttainment,
        });
    }

    // 9. Tính tỷ lệ đạt cấp lớp R_c và kết luận ĐẠT / CHƯA ĐẠT
    const closSummary = clos.map((clo) => {
        const cloThreshold = Number(clo.threshold || threshold);
        const cloTarget = Number(clo.target || target);

        let passCount = 0;
        let assessedStudentsCount = 0;
        let sumAttainment = 0;
        const assessedStudentPercents = [];

        for (const s of studentsReport) {
            const data = s.clos[clo.code];
            if (data && data.assessed) {
                assessedStudentsCount += 1;
                sumAttainment += data.percent;
                assessedStudentPercents.push(data.percent);
                if (data.isPassed) {
                    passCount += 1;
                }
            }
        }

        const averageAttainment = assessedStudentsCount > 0
            ? roundOne(sumAttainment / assessedStudentsCount)
            : 0;
        const passRate = assessedStudentsCount > 0
            ? roundOne((passCount / assessedStudentsCount) * 100)
            : 0;
        const isMet = assessedStudentsCount > 0 && passRate >= cloTarget;
        const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
        const rubricDistribution = computeRubricDistribution(assessedStudentPercents, rubricLevels);
        const averageRubricEvaluation = assessedStudentsCount > 0
            ? evaluateRubricLevel(averageAttainment, rubricLevels)
            : null;

        let status = 'met';
        if (assessedStudentsCount === 0) status = 'unassessed';
        else if (!isMet) status = 'not_met';

        return {
            id: clo.id,
            code: clo.code,
            description: clo.description,
            bloomLevel: clo.bloom_level,
            domain: clo.domain,
            isCore: clo.is_core,
            threshold: cloThreshold,
            target: cloTarget,
            rubricLevels,
            rubricDistribution,
            averageRubricEvaluation,
            totalStudents: assessedStudentsCount,
            passCount,
            passRate,
            averageAttainment,
            effectiveWeight: syllabusCloEffectiveWeight.get(Number(clo.id)) || 0,
            isMet,
            status,
        };
    });

    // 10. Radar chart data phục vụ trực quan hóa đa giác năng lực
    const radarData = closSummary.map((c) => ({
        subject: c.code,
        attainment: c.averageAttainment,
        passRate: c.passRate,
        target: c.target,
        threshold: c.threshold,
        fullMark: 100,
    }));

    // 11. Cảnh báo phương pháp luận & thống kê
    const warnings = [];
    if (allStudentIds.size < 30 && allStudentIds.size > 0) {
        warnings.push(`Cỡ mẫu (${allStudentIds.size} sinh viên) nhỏ hơn 30. Kết luận kiểm định mức đạt chỉ mang tính định hướng sơ bộ.`);
    }

    const unassessedClos = closSummary.filter((c) => c.status === 'unassessed');
    if (unassessedClos.length > 0) {
        warnings.push(`Có ${unassessedClos.length} CLO (${unassessedClos.map((c) => c.code).join(', ')}) chưa có dữ liệu bài thi nào đo lường.`);
    }

    const unmetClos = closSummary.filter((c) => c.status === 'not_met');
    if (unmetClos.length > 0) {
        warnings.push(`Có ${unmetClos.length} CLO chưa đạt chỉ tiêu lớp: ${unmetClos.map((c) => `${c.code} (${c.passRate}% / τ ${c.target}%)`).join(', ')}.`);
    }

    return {
        course: {
            id: course.id,
            code: course.code,
            name: course.name,
            credits: course.credits,
            studentThreshold: threshold,
            classTarget: target,
            attemptPolicy,
        },
        totalStudents: allStudentIds.size,
        components: components.map((c) => ({
            id: c.id,
            name: c.name,
            groupType: c.group_type,
            weight: Number(c.weight),
            quizCount: quizzes.filter((q) => q.assessment_component_id === c.id).length,
        })),
        clos: closSummary,
        students: studentsReport,
        radarData,
        warnings,
    };
}

/**
 * Tính mức đạt CLO cá nhân của sinh viên cho 1 lượt thi cụ thể (Student View).
 * Phục vụ thẻ "Bản đồ Năng lực Chuẩn đầu ra" trên ResultPage (US190).
 */
async function calculateAttemptCloAttainment(attemptId, studentId) {
    const [attemptRows] = await db.query(
        `SELECT a.id, a.quiz_id, a.user_id, a.score, a.total_questions, a.correct_answers, a.status,
                acs.course_id, COALESCE(acs.assessment_component_id, q.assessment_component_id) AS assessment_component_id,
                acs.rubric_criteria_snapshot,
                q.rubric_levels AS quiz_rubric_levels, q.rubric_criteria AS quiz_rubric_criteria,
                ac.rubric_criteria AS component_rubric_criteria,
                c.code AS course_code, c.name AS course_name,
                c.student_threshold, c.class_target, c.show_clo_to_students
         FROM quiz_attempts a
         JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         LEFT JOIN quizzes q ON q.id = a.quiz_id
         LEFT JOIN assessment_components ac ON ac.id = COALESCE(acs.assessment_component_id, q.assessment_component_id)
         LEFT JOIN courses c ON c.id = acs.course_id
         WHERE a.id = ? AND a.user_id = ?
         LIMIT 1`,
        [attemptId, studentId]
    );

    if (!attemptRows.length) return null;
    const attempt = attemptRows[0];

    // Chỉ hiển thị khi có học phần và giảng viên bật show_clo_to_students
    if (!attempt.course_id || !attempt.show_clo_to_students) {
        return null;
    }

    const threshold = Number(attempt.student_threshold || 50);

    // Lấy câu hỏi snapshot + cấu hình CLO cấp học phần (để tôn trọng ngưỡng riêng từng CLO & fallback khi snapshot rỗng)
    const [[questions], [courseCloRows]] = await Promise.all([
        db.query(
            `SELECT aqs.id, aqs.question_id, aqs.points, aqs.clo_snapshot, aqs.bloom_level, aa.is_correct
             FROM attempt_question_snapshots aqs
             LEFT JOIN attempt_answers aa
                    ON aa.attempt_question_snapshot_id = aqs.id
                   AND aa.attempt_id = aqs.attempt_id
             WHERE aqs.attempt_id = ?`,
            [attemptId]
        ),
        db.query(
            `SELECT id, code, description, bloom_level, threshold, rubric_levels
             FROM course_clos
             WHERE course_id = ? AND is_active = TRUE`,
            [attempt.course_id]
        ),
    ]);

    const courseCloMeta = new Map();
    for (const cRow of courseCloRows) {
        courseCloMeta.set(Number(cRow.id), cRow);
    }

    const questionIdsMissingSnapshot = [];
    for (const q of questions) {
        let parsed = q.clo_snapshot;
        if (typeof parsed === 'string') {
            try { parsed = JSON.parse(parsed); } catch { parsed = []; }
        }
        if ((!Array.isArray(parsed) || parsed.length === 0) && q.question_id) {
            questionIdsMissingSnapshot.push(Number(q.question_id));
        }
    }

    const fallbackClosByQuestion = new Map();
    if (questionIdsMissingSnapshot.length > 0) {
        const [qcRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight, cc.code, cc.description, cc.bloom_level
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id AND cc.is_active = TRUE
             WHERE qc.question_id IN (?)`,
            [Array.from(new Set(questionIdsMissingSnapshot))]
        );
        for (const r of qcRows) {
            const qId = Number(r.question_id);
            if (!fallbackClosByQuestion.has(qId)) fallbackClosByQuestion.set(qId, []);
            fallbackClosByQuestion.get(qId).push({
                cloId: r.clo_id,
                code: r.code,
                description: r.description,
                bloomLevel: r.bloom_level,
                weight: r.weight,
            });
        }
    }

    const cloScores = new Map(); // cloId => { code, description, bloomLevel, earned, max }

    for (const q of questions) {
        let clos = q.clo_snapshot;
        if (typeof clos === 'string') {
            try { clos = JSON.parse(clos); } catch { clos = []; }
        }
        if (!Array.isArray(clos) || clos.length === 0) {
            clos = fallbackClosByQuestion.get(Number(q.question_id)) || [];
        }
        if (!Array.isArray(clos) || clos.length === 0) continue;

        const points = Number(q.points || 1);
        const isCorrect = q.is_correct === 1 || q.is_correct === true;

        for (const item of clos) {
            const cloId = Number(item.cloId || item.clo_id || item.id);
            if (!cloId) continue;

            const weightFrac = Number(item.weight || 100) / 100;
            const maxPts = points * weightFrac;
            const earnedPts = isCorrect ? maxPts : 0;
            const metaRow = courseCloMeta.get(cloId);

            if (!cloScores.has(cloId)) {
                cloScores.set(cloId, {
                    cloId,
                    code: item.code || metaRow?.code || `CLO${cloId}`,
                    description: item.description || metaRow?.description || '',
                    bloomLevel: item.bloomLevel || item.bloom_level || metaRow?.bloom_level || '',
                    threshold: Number(metaRow?.threshold ?? threshold),
                    earned: 0,
                    max: 0,
                    correctQuestions: 0,
                    totalQuestions: 0,
                    hasWeightedVariance: false,
                });
            }

            const rec = cloScores.get(cloId);
            rec.earned += earnedPts;
            rec.max += maxPts;
            rec.totalQuestions += 1;
            if (isCorrect) rec.correctQuestions += 1;
            if (Math.abs(maxPts - 1) > 0.001) rec.hasWeightedVariance = true;
        }
    }

    // Lấy mức trung bình của lớp nếu số lượng sinh viên làm bài >= 10 (NFR13 bảo vệ quyền riêng tư)
    const [classStatRows] = await db.query(
        `SELECT COUNT(DISTINCT user_id) AS student_count
         FROM quiz_attempts
         WHERE quiz_id = ? AND status = 'submitted' AND invalidated_at IS NULL`,
        [attempt.quiz_id]
    );
    const classStudentCount = Number(classStatRows[0]?.student_count || 0);

    const resultList = Array.from(cloScores.values()).map((c) => {
        const cloThreshold = Number(c.threshold ?? threshold);
        const percent = c.max > 0 ? roundOne((c.earned / c.max) * 100) : 0;
        let proficiency = 'needs_improvement';
        let proficiencyLabel = 'Cần cải thiện';

        if (percent >= 80) {
            proficiency = 'strength';
            proficiencyLabel = 'Điểm mạnh';
        } else if (percent >= cloThreshold) {
            proficiency = 'passed';
            proficiencyLabel = 'Đạt chuẩn';
        }

        return {
            cloId: c.cloId,
            code: c.code,
            description: c.description,
            bloomLevel: c.bloomLevel,
            earnedPoints: roundOne(c.earned),
            maxPoints: roundOne(c.max),
            correctQuestions: c.correctQuestions,
            totalQuestions: c.totalQuestions,
            hasWeightedVariance: c.hasWeightedVariance,
            percent,
            threshold: cloThreshold,
            proficiency,
            proficiencyLabel,
            isPassed: percent >= cloThreshold,
        };
    });

    let effectiveAttemptCriteria = normalizeRubricCriteria(
        attempt.rubric_criteria_snapshot || attempt.component_rubric_criteria || attempt.quiz_rubric_criteria
    );
    if (!effectiveAttemptCriteria && attempt.assessment_component_id && courseCloRows.length > 0) {
        const [compAllocs] = await db.query(
            `SELECT clo_id, percent FROM component_clo_allocations WHERE component_id = ? ORDER BY clo_id ASC`,
            [attempt.assessment_component_id]
        );
        effectiveAttemptCriteria = buildDefaultRubricCriteriaFromClos(compAllocs, courseCloRows);
    }
    const cloScoreLookup = {};
    for (const item of resultList) {
        cloScoreLookup[item.cloId] = { percent: item.percent, earned: item.earnedPoints, max: item.maxPoints, assessed: true };
        if (item.code) {
            cloScoreLookup[String(item.code).toUpperCase()] = cloScoreLookup[item.cloId];
        }
    }
    const rubricCriteriaEvaluation = effectiveAttemptCriteria
        ? evaluateMultiCriteriaRubric(
            effectiveAttemptCriteria,
            { overallPercent: Number(attempt.score || 0), cloScores: cloScoreLookup },
            normalizeQuizRubricLevels(attempt.quiz_rubric_levels)
        )
        : null;

    return {
        courseCode: attempt.course_code,
        courseName: attempt.course_name,
        threshold,
        canShowClassComparison: classStudentCount >= 10,
        classStudentCount,
        clos: resultList,
        rubricCriteriaEvaluation,
    };
}

/**
 * Xuất dữ liệu phục vụ báo cáo kiểm định chất lượng đào tạo (AUN-QA / MOET).
 * Tạo cấu trúc bảng chuẩn hóa 3 phần:
 * 1. Thông tin học phần & Ngưỡng đạt
 * 2. Bảng tỷ lệ đạt từng CLO cấp lớp (R_c vs \tau)
 * 3. Bảng ma trận chi tiết từng sinh viên
 */
async function generateCourseAccreditationExport(courseId, teacherId) {
    const data = await calculateCourseCloAttainment(courseId, teacherId);

    return {
        metadata: {
            title: `BÁO CÁO ĐÁNH GIÁ MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA (CLO ATTAINMENT REPORT)`,
            standard: 'AUN-QA / MOET OBE Criteria',
            courseCode: data.course.code,
            courseName: data.course.name,
            credits: data.course.credits,
            studentThreshold: `${data.course.studentThreshold}%`,
            classTarget: `${data.course.classTarget}%`,
            totalStudents: data.totalStudents,
            generatedAt: new Date().toISOString(),
        },
        cloSummaryTable: data.clos.map((c) => ({
            code: c.code,
            description: c.description,
            domain: c.domain,
            bloomLevel: c.bloomLevel,
            target: `${c.target}%`,
            passRate: `${c.passRate}%`,
            averageScore: `${c.averageAttainment}%`,
            status: c.isMet ? 'ĐẠT CHỈ TIÊU' : 'CHƯA ĐẠT',
        })),
        studentsMatrixTable: data.students.map((s, idx) => {
            const row = {
                stt: idx + 1,
                name: s.name,
                email: s.email,
                averageAttainment: `${s.averageAttainment}%`,
            };
            for (const clo of data.clos) {
                const sClo = s.clos[clo.code];
                row[clo.code] = sClo ? `${sClo.percent}%` : 'N/A';
            }
            return row;
        }),
        warnings: data.warnings,
    };
}

function splitVietnameseName(fullName) {
    if (!fullName || typeof fullName !== 'string') {
        return { lastName: '', firstName: '' };
    }
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) {
        return { lastName: '', firstName: parts[0] };
    }
    const firstName = parts.pop();
    const lastName = parts.join(' ');
    return { lastName, firstName };
}

function buildEmptyClassAttainmentResult({
    classRecord,
    threshold,
    target,
    attemptPolicy,
    enrollments = [],
    clos = [],
    components = [],
    quizzes = [],
}) {
    const studentsGradebook = enrollments.map((en, idx) => {
        const names = (en.first_name && en.last_name)
            ? { lastName: en.last_name, firstName: en.first_name }
            : splitVietnameseName(en.full_name);

        const compScores = {};
        for (const comp of components) {
            compScores[comp.id] = {
                componentId: comp.id,
                componentName: comp.name,
                weight: Number(comp.weight),
                score10: null,
                percent: null,
                isAssessed: false,
            };
        }

        const closMap = {};
        for (const c of clos) {
            closMap[c.code] = {
                cloId: c.id,
                code: c.code,
                percent: 0,
                isPassed: false,
                threshold: Number(c.threshold || threshold),
                assessed: false,
            };
        }

        return {
            stt: idx + 1,
            enrollmentId: en.id || en.enrollment_id,
            studentCode: en.student_code,
            name: en.full_name,
            fullName: en.full_name,
            lastName: names.lastName,
            firstName: names.firstName,
            cohortClass: en.cohort_class || '—',
            email: en.email,
            isLinked: Boolean(en.student_id || en.linked_user_id),
            userId: en.student_id || en.linked_user_id || null,
            isAssessed: false,
            componentScores: compScores,
            quizScores: {},
            completedQuizzesCount: 0,
            finalGrade10: null,
            letterGrade: '—',
            averageAttainment: 0,
            averageCloAttainment: 0,
            clos: closMap,
            status: 'unassessed',
            failedClosCount: 0,
        };
    });

    return {
        course: {
            id: classRecord.course_id,
            code: classRecord.course_code,
            name: classRecord.course_name,
            credits: Number(classRecord.credits || 3),
            studentThreshold: threshold,
            classTarget: target,
            attemptPolicy,
        },
        totalStudents: 0,
        class: {
            id: classRecord.id,
            classCode: classRecord.class_code,
            className: classRecord.class_name,
            courseId: classRecord.course_id,
            courseCode: classRecord.course_code,
            courseName: classRecord.course_name,
            credits: Number(classRecord.credits || 3),
            semesterId: classRecord.semester_id,
            semesterName: classRecord.semester_name,
            academicYear: classRecord.academic_year,
            teacherId: classRecord.teacher_id,
            teacherName: classRecord.teacher_name,
            teacherEmail: classRecord.teacher_email,
            studentThreshold: threshold,
            classTarget: target,
            attemptPolicy,
        },
        summary: {
            totalEnrolled: enrollments.length,
            totalAssessed: 0,
            unassessedCount: enrollments.length,
            averageScore10: 0,
            coursePassRate: 0,
            gradeDistribution: createEmptyGradeDistribution(),
            totalClos: clos.length,
            metClosCount: 0,
            overallAttainmentRate: 0,
            totalQuizzes: quizzes.length,
        },
        quizzes: quizzes.map((q) => ({
            id: q.id,
            title: q.title,
            status: q.status,
            attemptCount: 0,
            averageScore10: 0,
            passRate: 0,
        })),
        components: components.map((c) => ({
            id: c.id,
            name: c.name,
            groupType: c.group_type,
            weight: Number(c.weight),
            quizCount: quizzes.filter((q) => q.assessment_component_id === c.id).length,
        })),
        clos: clos.map((c) => ({
            id: c.id,
            code: c.code,
            description: c.description,
            bloomLevel: c.bloom_level,
            domain: c.domain,
            isCore: c.is_core,
            threshold: Number(c.threshold || threshold),
            target: Number(c.target || target),
            totalStudents: 0,
            passCount: 0,
            passRate: 0,
            averageAttainment: 0,
            isMet: false,
            status: 'unassessed',
        })),
        students: studentsGradebook,
        radarData: clos.map((c) => ({
            subject: c.code,
            attainment: 0,
            passRate: 0,
            target: Number(c.target || target),
            threshold: Number(c.threshold || threshold),
            fullMark: 100,
        })),
        atRiskStudents: [],
        warnings: enrollments.length === 0
            ? ['Lớp học phần chưa có sinh viên nào trong danh sách.']
            : ['Chưa có sinh viên nào trong lớp nộp bài thi.'],
    };
}

/**
 * Tính mức độ đạt chuẩn đầu ra (CLO) theo Lớp Học Phần (Class Level OBE Attainment).
 * Bao gồm bảng điểm thành phần, điểm tổng kết (hệ 10 & chữ), tỷ lệ đạt từng CLO của mỗi SV,
 * và thống kê chuẩn đầu ra toàn lớp (R_c vs \tau).
 */
async function calculateClassCloAttainment(classId, teacherId, userRole = null) {
    // 1. Kiểm tra quyền truy cập và lấy thông tin lớp
    const [rows] = await db.query(
        `SELECT cc.*,
                c.name AS course_name, c.code AS course_code, c.credits,
                c.student_threshold, c.class_target, c.attempt_policy, c.aggregation_method,
                c.created_by AS course_owner_id,
                s.name AS semester_name, s.code AS semester_code, s.academic_year,
                u.name AS teacher_name, u.email AS teacher_email
         FROM course_classes cc
         JOIN courses c ON c.id = cc.course_id
         JOIN academic_semesters s ON s.id = cc.semester_id
         LEFT JOIN users u ON u.id = cc.teacher_id
         WHERE cc.id = ?`,
        [classId]
    );

    if (!rows.length) {
        const error = new Error('Lớp học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    const classRecord = rows[0];
    let isAdminUser = userRole === 'admin' || teacherId === 'admin';
    if (!isAdminUser && teacherId) {
        const [adminRows] = await db.query(
            `SELECT 1 FROM users WHERE id = ? AND role = 'admin' LIMIT 1`,
            [teacherId]
        );
        isAdminUser = adminRows.length > 0;
    }

    if (teacherId && !isAdminUser) {
        const isClassTeacher = Number(classRecord.teacher_id) === Number(teacherId);
        const isCourseOwner = Number(classRecord.course_owner_id) === Number(teacherId);
        if (!isClassTeacher && !isCourseOwner) {
            const [assignment] = await db.query(
                `SELECT 1 FROM course_teacher_assignments
                 WHERE course_id = ? AND teacher_id = ?`,
                [classRecord.course_id, teacherId]
            );
            if (!assignment.length) {
                const error = new Error('Bạn không có quyền xem báo cáo của lớp học phần này.');
                error.statusCode = 403;
                throw error;
            }
        }
    }

    const courseId = classRecord.course_id;
    const threshold = Number(classRecord.student_threshold || 50);
    const target = Number(classRecord.class_target || 70);
    const attemptPolicy = classRecord.attempt_policy || 'latest';

    // 2. Lấy danh sách sinh viên ghi danh trong lớp (bao gồm cả SV bị cấm thi để hiển thị đầy đủ trên bảng điểm lớp)
    const [enrollmentRows] = await db.query(
        `SELECT ce.id AS enrollment_id, ce.class_id, ce.student_id, ce.student_code,
                ce.full_name, ce.dob, ce.gender,
                COALESCE(NULLIF(TRIM(ce.cohort_class), ''), ?) AS cohort_class,
                ce.email, ce.status, ce.ban_reason, ce.banned_at,
                u.id AS linked_user_id, u.avatar AS user_avatar
         FROM class_enrollments ce
         LEFT JOIN LATERAL (
             SELECT u_in.id, u_in.avatar
             FROM users u_in
             WHERE u_in.id = ce.student_id
                OR LOWER(u_in.email) = LOWER(ce.email)
                OR (u_in.student_code IS NOT NULL AND TRIM(u_in.student_code) <> '' AND LOWER(u_in.student_code) = LOWER(ce.student_code))
             ORDER BY CASE WHEN u_in.id = ce.student_id THEN 0 ELSE 1 END, u_in.id ASC
             LIMIT 1
         ) u ON TRUE
         WHERE ce.class_id = ? AND ce.status IN ('enrolled', 'banned')
         ORDER BY ce.student_code ASC`,
        [classRecord.class_code || null, classId]
    );

    // 3. Lấy danh sách CLO của học phần
    const [clos] = await db.query(
        `SELECT id, code, description, domain, bloom_level, threshold, target, rubric_levels, is_core, sort_order
         FROM course_clos
         WHERE course_id = ? AND is_active = TRUE
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    // 4. Lấy danh sách thành phần đánh giá
    const [components] = await db.query(
        `SELECT ac.id, ac.name, ac.group_type, ac.weight, ac.sort_order
         FROM assessment_components ac
         WHERE ac.course_id = ?
         ORDER BY ac.sort_order ASC, ac.id ASC`,
        [courseId]
    );

    // 5. Lấy phân bổ CLO theo thành phần (nếu có khai báo)
    const [allocations] = await db.query(
        `SELECT cca.component_id, cca.clo_id, cca.percent
         FROM component_clo_allocations cca
         JOIN assessment_components ac ON ac.id = cca.component_id
         WHERE ac.course_id = ?`,
        [courseId]
    );
    const allocationsByComponent = new Map();
    for (const alloc of allocations) {
        const cId = Number(alloc.component_id);
        if (!allocationsByComponent.has(cId)) allocationsByComponent.set(cId, new Map());
        allocationsByComponent.get(cId).set(Number(alloc.clo_id), Number(alloc.percent || 0));
    }

    // 6. Lấy các bài thi của lớp học phần này
    const [quizzes] = await db.query(
        `SELECT q.id, q.title, q.assessment_component_id, q.class_id, q.status, q.passing_score,
                ac.name AS component_name, ac.weight AS component_weight
         FROM quizzes q
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.course_id = ? AND (q.class_id = ? OR q.class_id IS NULL)
         ORDER BY q.id ASC`,
        [courseId, classId]
    );

    const quizIds = quizzes.map((q) => q.id);

    // Thu thập danh sách userId hợp lệ của sinh viên lớp
    const userToEnrollmentMap = new Map();
    for (const en of enrollmentRows) {
        const effectiveUserId = en.student_id || en.linked_user_id;
        if (effectiveUserId) {
            userToEnrollmentMap.set(Number(effectiveUserId), en);
        }
    }
    const studentUserIds = Array.from(userToEnrollmentMap.keys());

    // Nếu không có sinh viên nào hoặc chưa có bài thi nào
    if (enrollmentRows.length === 0 || quizIds.length === 0 || studentUserIds.length === 0) {
        return buildEmptyClassAttainmentResult({
            classRecord,
            threshold,
            target,
            attemptPolicy,
            enrollments: enrollmentRows,
            clos,
            components,
            quizzes,
        });
    }

    // 7. Lấy bài làm đã nộp của các sinh viên trong lớp
    const [allAttempts] = await db.query(
        `SELECT a.id, a.quiz_id, a.user_id, a.score, a.total_questions, a.correct_answers, a.submitted_at,
                q.assessment_component_id
         FROM quiz_attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         WHERE a.quiz_id IN (?) AND a.user_id IN (?) AND a.status = 'submitted'
         ORDER BY a.user_id ASC, a.quiz_id ASC,
                  ${attemptPolicy === 'best' ? 'a.score DESC, a.submitted_at DESC' : 'a.submitted_at DESC'}`,
        [quizIds, studentUserIds]
    );

    // Lọc: mỗi sinh viên 1 lượt hợp lệ cho mỗi quiz
    const validAttemptsMap = new Map();
    const assessedUserIds = new Set();
    for (const att of allAttempts) {
        const key = `${att.user_id}_${att.quiz_id}`;
        if (!validAttemptsMap.has(key)) {
            validAttemptsMap.set(key, att);
        }
        assessedUserIds.add(Number(att.user_id));
    }
    const validAttempts = Array.from(validAttemptsMap.values());
    const validAttemptIds = validAttempts.map((a) => a.id);

    if (validAttemptIds.length === 0) {
        return buildEmptyClassAttainmentResult({
            classRecord,
            threshold,
            target,
            attemptPolicy,
            enrollments: enrollmentRows,
            clos,
            components,
            quizzes,
        });
    }

    // 8. Lấy snapshot câu hỏi & câu trả lời
    const [questionRows] = await db.query(
        `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                aa.is_correct
         FROM attempt_question_snapshots aqs
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE aqs.attempt_id IN (?)`,
        [validAttemptIds]
    );

    // Fallback clo nếu câu hỏi chưa snapshot
    const missingQuestionIds = new Set();
    for (const q of questionRows) {
        if (!q.clo_snapshot || (Array.isArray(q.clo_snapshot) && q.clo_snapshot.length === 0)) {
            missingQuestionIds.add(q.original_question_id);
        }
    }
    const fallbackClosByQuestion = new Map();
    if (missingQuestionIds.size > 0) {
        const [fallbackRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight,
                    cc.code, cc.description, cc.bloom_level
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.course_id = ?`,
            [Array.from(missingQuestionIds), courseId]
        );
        for (const row of fallbackRows) {
            const qId = Number(row.question_id);
            if (!fallbackClosByQuestion.has(qId)) fallbackClosByQuestion.set(qId, []);
            fallbackClosByQuestion.get(qId).push({
                cloId: Number(row.clo_id),
                code: row.code,
                description: row.description,
                weight: Number(row.weight || 100),
                bloomLevel: row.bloom_level,
            });
        }
    }

    // 9. Tính điểm đạt CLO trực tiếp theo các Bài thi (Quizzes) của lớp học phần
    const studentCloTotals = new Map(); // userId => Map(cloId => { earned, max })
    const studentQuizCloTotals = new Map(); // userId => Map(quizId => Map(cloId => { earned, max }))
    const attemptLookup = new Map(validAttempts.map((a) => [a.id, a]));

    for (const row of questionRows) {
        const att = attemptLookup.get(row.attempt_id);
        if (!att) continue;

        const qId = Number(att.quiz_id);
        const questionPoints = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        let cloList = row.clo_snapshot;
        if (typeof cloList === 'string') {
            try { cloList = JSON.parse(cloList); } catch { cloList = []; }
        }
        if (!cloList || !Array.isArray(cloList) || cloList.length === 0) {
            cloList = fallbackClosByQuestion.get(Number(row.original_question_id)) || [];
        }

        for (const item of cloList) {
            const cloId = Number(item.cloId || item.clo_id || item.id);
            if (!cloId) continue;

            const weightFraction = Number(item.weight || 100) / 100;
            const cloMaxPoints = questionPoints * weightFraction;
            const cloEarnedPoints = isCorrect ? cloMaxPoints : 0;

            const userId = Number(att.user_id);
            if (!studentCloTotals.has(userId)) {
                studentCloTotals.set(userId, new Map());
            }
            const sCloMap = studentCloTotals.get(userId);
            if (!sCloMap.has(cloId)) sCloMap.set(cloId, { earned: 0, max: 0 });
            const sScore = sCloMap.get(cloId);
            sScore.earned += cloEarnedPoints;
            sScore.max += cloMaxPoints;

            if (!studentQuizCloTotals.has(userId)) {
                studentQuizCloTotals.set(userId, new Map());
            }
            const sQuizMap = studentQuizCloTotals.get(userId);
            if (!sQuizMap.has(qId)) sQuizMap.set(qId, new Map());
            const qCloMap = sQuizMap.get(qId);
            if (!qCloMap.has(cloId)) qCloMap.set(cloId, { earned: 0, max: 0 });
            const qScore = qCloMap.get(cloId);
            qScore.earned += cloEarnedPoints;
            qScore.max += cloMaxPoints;
        }
    }

    // 10. Tính điểm từng bài thi (theo nguyên tắc "của bài nào ra bài đó") & thống kê lớp
    const userQuizScores = new Map();
    const userQuizMap = new Map();
    const quizStatsMap = new Map();
    for (const q of quizzes) {
        quizStatsMap.set(Number(q.id), {
            sumScore10: 0,
            count: 0,
            passCount: 0,
            passingScore: Number(q.passing_score || 50),
        });
    }
    for (const att of validAttempts) {
        const userId = Number(att.user_id);
        const quizId = Number(att.quiz_id);
        const scorePercent = Number(att.score || 0);
        const score10 = roundOne(scorePercent / 10);

        if (!userQuizScores.has(userId)) userQuizScores.set(userId, []);
        userQuizScores.get(userId).push(scorePercent);

        const qStat = quizStatsMap.get(quizId);
        const passingThreshold = qStat ? qStat.passingScore : 50;
        const isPassed = scorePercent >= passingThreshold;

        if (!userQuizMap.has(userId)) userQuizMap.set(userId, {});
        userQuizMap.get(userId)[quizId] = {
            quizId,
            score10,
            percent: roundOne(scorePercent),
            isPassed,
        };

        if (qStat) {
            qStat.sumScore10 += score10;
            qStat.count += 1;
            if (isPassed) qStat.passCount += 1;
        }
    }

    const quizzesSummary = quizzes.map((q) => {
        const st = quizStatsMap.get(Number(q.id)) || { sumScore10: 0, count: 0, passCount: 0 };
        return {
            id: q.id,
            title: q.title,
            status: q.status,
            attemptCount: st.count,
            averageScore10: st.count > 0 ? roundOne(st.sumScore10 / st.count) : 0,
            passRate: st.count > 0 ? roundOne((st.passCount / st.count) * 100) : 0,
        };
    });

    // 11. Tổng hợp mức đạt CLO cho từng sinh viên trong danh sách lớp
    const gradeDistribution = createEmptyGradeDistribution();
    let sumClassScore10 = 0;
    let assessedCountForScore = 0;
    let passedCourseCount = 0;

    const quizMetaById = new Map(
        quizzes.map((q) => [
            Number(q.id),
            {
                componentId: q.assessment_component_id ? Number(q.assessment_component_id) : null,
                componentWeight: Number(q.component_weight || 0),
            },
        ])
    );

    const studentsGradebook = enrollmentRows.map((enrollment, idx) => {
        const effectiveUserId = enrollment.student_id || enrollment.linked_user_id;
        const userId = effectiveUserId ? Number(effectiveUserId) : null;
        const isAssessed = userId ? assessedUserIds.has(userId) : false;

        const componentScores = {};
        const quizScores = userId ? (userQuizMap.get(userId) || {}) : {};
        let finalGrade10 = null;
        let assessedWeightPercent = 0;
        const quizPercents = userId ? (userQuizScores.get(userId) || []) : [];
        if (isAssessed && quizPercents.length > 0) {
            // Tính điểm theo trọng số Thành phần đánh giá (chuẩn hóa trên trọng số đã chấm),
            // đồng nhất 100% với Bảng điểm Sinh viên; fallback sang TB cộng nếu bài thi chưa gắn trọng số.
            const scoresByComp = new Map();
            for (const [qIdStr, qEntry] of Object.entries(quizScores)) {
                const qMeta = quizMetaById.get(Number(qIdStr));
                if (!qMeta?.componentId || !(qMeta.componentWeight > 0)) continue;
                if (!scoresByComp.has(qMeta.componentId)) {
                    scoresByComp.set(qMeta.componentId, { weight: qMeta.componentWeight, scores10: [] });
                }
                scoresByComp.get(qMeta.componentId).scores10.push(Number(qEntry.score10 || 0));
            }
            if (scoresByComp.size > 0) {
                let weightedSum = 0;
                for (const [compId, entry] of scoresByComp.entries()) {
                    const compAvg10 = entry.scores10.reduce((a, b) => a + b, 0) / entry.scores10.length;
                    componentScores[compId] = roundOne(compAvg10);
                    assessedWeightPercent += entry.weight;
                    weightedSum += compAvg10 * entry.weight;
                }
                assessedWeightPercent = roundOne(assessedWeightPercent);
                finalGrade10 = assessedWeightPercent > 0 ? roundOne(weightedSum / assessedWeightPercent) : null;
            } else {
                const avgPercent = quizPercents.reduce((a, b) => a + b, 0) / quizPercents.length;
                finalGrade10 = roundOne(avgPercent / 10);
            }
            if (finalGrade10 !== null) {
                sumClassScore10 += finalGrade10;
                assessedCountForScore += 1;
                if (isCoursePassed(finalGrade10)) {
                    passedCourseCount += 1;
                }
            }
        }

        // Tính CLO cho sinh viên này
        const closAttainment = {};
        let failedClosCount = 0;
        let passedClosCount = 0;
        let totalStudentCloAttainment = 0;
        let assessedCloCount = 0;
        const totalClosCount = clos.length;

        const sCloMap = userId ? studentCloTotals.get(userId) : null;
        const sQuizMap = userId ? studentQuizCloTotals.get(userId) : null;

        for (const clo of clos) {
            const cloThreshold = Number(clo.threshold || threshold);
            const sScore = sCloMap ? sCloMap.get(clo.id) : null;
            const hasAssessment = Boolean(sScore && sScore.max > 0);
            const attainmentPercent = hasAssessment ? roundOne((sScore.earned / sScore.max) * 100) : 0;
            const isPassed = hasAssessment && attainmentPercent >= cloThreshold;

            const quizBreakdown = [];
            if (sQuizMap) {
                for (const q of quizzes) {
                    const qId = Number(q.id);
                    const qScore = sQuizMap.get(qId)?.get(clo.id);
                    if (qScore && qScore.max > 0) {
                        quizBreakdown.push({
                            quizId: qId,
                            componentId: qId,
                            quizTitle: q.title,
                            componentName: q.title,
                            earnedPoints: roundOne(qScore.earned),
                            maxPoints: roundOne(qScore.max),
                            attainment: roundOne((qScore.earned / qScore.max) * 100),
                            evaluated: true,
                        });
                    }
                }
            }

            if (hasAssessment) {
                assessedCloCount += 1;
                totalStudentCloAttainment += attainmentPercent;
                if (isPassed) {
                    passedClosCount += 1;
                } else {
                    failedClosCount += 1;
                }
            }

            closAttainment[clo.code] = {
                cloId: clo.id,
                code: clo.code,
                percent: attainmentPercent,
                isPassed,
                threshold: cloThreshold,
                assessed: hasAssessment,
                components: quizBreakdown,
            };
        }

        const avgCloPercent = assessedCloCount > 0 ? roundOne(totalStudentCloAttainment / assessedCloCount) : 0;

        // Trạng thái đạt chuẩn của sinh viên:
        // Chỉ công nhận 'passed' (Đạt chuẩn) khi đã được đánh giá đầy đủ tất cả CLO của học phần và không trượt CLO nào.
        let status = 'unassessed';
        if (isAssessed && assessedCloCount > 0) {
            if (failedClosCount > 0) {
                status = 'needs_remediation';
            } else if (totalClosCount > 0 && assessedCloCount < totalClosCount) {
                status = 'in_progress';
            } else {
                status = 'passed';
            }
        }

        const names = (enrollment.first_name && enrollment.last_name)
            ? { lastName: enrollment.last_name, firstName: enrollment.first_name }
            : splitVietnameseName(enrollment.full_name);

        return {
            stt: idx + 1,
            enrollmentId: enrollment.enrollment_id,
            studentCode: enrollment.student_code,
            name: enrollment.full_name,
            fullName: enrollment.full_name,
            lastName: names.lastName,
            firstName: names.firstName,
            cohortClass: enrollment.cohort_class || '—',
            email: enrollment.email,
            enrollmentStatus: enrollment.status || 'enrolled',
            isBanned: enrollment.status === 'banned',
            banReason: enrollment.ban_reason || null,
            bannedAt: enrollment.banned_at || null,
            isLinked: Boolean(enrollment.linked_user_id),
            userId,
            isAssessed,
            componentScores,
            quizScores,
            completedQuizzesCount: quizPercents.length,
            finalGrade10,
            assessedWeightPercent,
            averageAttainment: avgCloPercent,
            averageCloAttainment: avgCloPercent,
            clos: closAttainment,
            status,
            failedClosCount,
            passedClosCount,
            assessedCloCount,
            totalClosCount,
        };
    });

    // 13. Thống kê CLO cấp lớp (R_c vs \tau)
    const closSummary = clos.map((clo) => {
        const cloThreshold = Number(clo.threshold || threshold);
        const cloTarget = Number(clo.target || target);
        const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);

        let passCount = 0;
        let assessedStudentsCount = 0;
        let sumAttainment = 0;
        const assessedStudentPercents = [];

        for (const s of studentsGradebook) {
            const data = s.clos[clo.code];
            if (data && data.assessed) {
                assessedStudentsCount += 1;
                sumAttainment += data.percent;
                assessedStudentPercents.push(data.percent);
                if (data.isPassed) {
                    passCount += 1;
                }
            }
        }

        const averageAttainment = assessedStudentsCount > 0
            ? roundOne(sumAttainment / assessedStudentsCount)
            : 0;
        const passRate = assessedStudentsCount > 0
            ? roundOne((passCount / assessedStudentsCount) * 100)
            : 0;
        const isMet = assessedStudentsCount > 0 && passRate >= cloTarget;
        const rubricDistribution = computeRubricDistribution(assessedStudentPercents, rubricLevels);
        const averageRubricEvaluation = assessedStudentsCount > 0
            ? evaluateRubricLevel(averageAttainment, rubricLevels)
            : null;

        let status = 'met';
        if (assessedStudentsCount === 0) status = 'unassessed';
        else if (!isMet) status = 'not_met';

        return {
            id: clo.id,
            code: clo.code,
            description: clo.description,
            bloomLevel: clo.bloom_level,
            domain: clo.domain,
            isCore: clo.is_core,
            threshold: cloThreshold,
            target: cloTarget,
            rubricLevels,
            rubricDistribution,
            averageRubricEvaluation,
            totalStudents: assessedStudentsCount,
            passCount,
            passRate,
            averageAttainment,
            isMet,
            status,
        };
    });

    // 14. Danh sách sinh viên cần can thiệp / hỗ trợ (At-risk students)
    const atRiskStudents = studentsGradebook.filter(
        (s) => s.status === 'needs_remediation' || (s.isAssessed && s.finalGrade10 !== null && s.finalGrade10 < 4.0)
    ).map((s) => ({
        studentCode: s.studentCode,
        fullName: s.fullName,
        cohortClass: s.cohortClass,
        email: s.email,
        finalGrade10: s.finalGrade10,
        failedClos: clos.filter((c) => s.clos[c.code]?.assessed && !s.clos[c.code]?.isPassed).map((c) => c.code),
    }));

    // Cảnh báo sư phạm & chất lượng
    const warnings = [];
    if (enrollmentRows.length < 30) {
        warnings.push(`Sĩ số lớp (${enrollmentRows.length} SV) nhỏ hơn 30. Kết luận kiểm định mức đạt mang tính định hướng nội bộ.`);
    }
    const unassessedCount = enrollmentRows.length - assessedCountForScore;
    if (unassessedCount > 0) {
        warnings.push(`Có ${unassessedCount} sinh viên trong danh sách lớp chưa tham gia làm bài đánh giá.`);
    }
    const unmetClos = closSummary.filter((c) => c.status === 'not_met');
    if (unmetClos.length > 0) {
        warnings.push(`Có ${unmetClos.length} CLO chưa đạt chỉ tiêu lớp: ${unmetClos.map((c) => `${c.code} (${c.passRate}% / Mục tiêu ${c.target}%)`).join(', ')}.`);
    }

    const avgScore10 = assessedCountForScore > 0 ? roundOne(sumClassScore10 / assessedCountForScore) : 0;
    const coursePassRate = assessedCountForScore > 0 ? roundOne((passedCourseCount / assessedCountForScore) * 100) : 0;

    const radarData = closSummary.map((c) => ({
        subject: c.code,
        attainment: c.averageAttainment,
        passRate: c.passRate,
        target: c.target,
        threshold: c.threshold,
        fullMark: 100,
    }));

    return {
        course: {
            id: classRecord.course_id,
            code: classRecord.course_code,
            name: classRecord.course_name,
            credits: Number(classRecord.credits || 3),
            studentThreshold: threshold,
            classTarget: target,
            attemptPolicy,
        },
        totalStudents: assessedCountForScore,
        class: {
            id: classRecord.id,
            classCode: classRecord.class_code,
            className: classRecord.class_name,
            courseId: classRecord.course_id,
            courseCode: classRecord.course_code,
            courseName: classRecord.course_name,
            credits: Number(classRecord.credits || 3),
            semesterId: classRecord.semester_id,
            semesterName: classRecord.semester_name,
            academicYear: classRecord.academic_year,
            teacherId: classRecord.teacher_id,
            teacherName: classRecord.teacher_name,
            teacherEmail: classRecord.teacher_email,
            studentThreshold: threshold,
            classTarget: target,
            attemptPolicy,
        },
        summary: {
            totalEnrolled: enrollmentRows.length,
            totalAssessed: assessedCountForScore,
            unassessedCount,
            averageScore10: avgScore10,
            coursePassRate,
            gradeDistribution,
            totalClos: clos.length,
            metClosCount: closSummary.filter((c) => c.isMet).length,
            overallAttainmentRate: clos.length > 0 ? roundOne((closSummary.filter((c) => c.isMet).length / clos.length) * 100) : 0,
            totalQuizzes: quizzesSummary.length,
        },
        quizzes: quizzesSummary,
        components: components.map((c) => ({
            id: c.id,
            name: c.name,
            groupType: c.group_type,
            weight: Number(c.weight),
            quizCount: quizzes.filter((q) => q.assessment_component_id === c.id).length,
        })),
        clos: closSummary,
        students: studentsGradebook,
        radarData,
        atRiskStudents,
        warnings,
    };
}

/**
 * So sánh mức độ đạt chuẩn đầu ra giữa các lớp học phần cùng môn học.
 * Phục vụ báo cáo đối sánh chất lượng giảng dạy.
 */
async function compareCourseClassesAttainment(courseId, teacherId, semesterId = null, userRole = null) {
    await ensureTeacherOwnsCourse(teacherId, courseId);

    let sql = `
        SELECT cc.id, cc.class_code, cc.class_name, cc.semester_id,
               s.code AS semester_code, s.name AS semester_name, s.academic_year, s.is_active AS semester_is_active,
               u.name AS teacher_name
        FROM course_classes cc
        JOIN academic_semesters s ON s.id = cc.semester_id
        JOIN users u ON u.id = cc.teacher_id
        WHERE cc.course_id = ?
    `;
    const params = [courseId];
    if (semesterId) {
        sql += ' AND cc.semester_id = ?';
        params.push(semesterId);
    }
    sql += ' ORDER BY s.academic_year DESC, s.code ASC, cc.class_code ASC';

    const [classRows] = await db.query(sql, params);

    const classResults = [];
    for (const c of classRows) {
        try {
            const report = await calculateClassCloAttainment(c.id, teacherId, userRole);
            classResults.push({
                classId: c.id,
                classCode: c.class_code,
                className: c.class_name,
                semesterName: c.semester_name,
                semesterIsActive: Boolean(c.semester_is_active),
                academicYear: c.academic_year,
                teacherName: c.teacher_name,
                totalEnrolled: report.summary.totalEnrolled,
                totalAssessed: report.summary.totalAssessed,
                averageScore10: report.summary.averageScore10,
                coursePassRate: report.summary.coursePassRate,
                gradeDistribution: report.summary.gradeDistribution,
                metClosCount: report.summary.metClosCount,
                totalClosCount: report.clos.length,
                overallAttainmentRate: report.summary.overallAttainmentRate,
                clos: report.clos.map((clo) => ({
                    code: clo.code,
                    target: clo.target,
                    passRate: clo.passRate,
                    averageAttainment: clo.averageAttainment,
                    isMet: clo.isMet,
                })),
            });
        } catch (err) {
            console.error(`Lỗi đối sánh lớp ${c.class_code}:`, err.message);
        }
    }

    return {
        courseId,
        semesterId,
        totalClasses: classResults.length,
        classes: classResults,
    };
}

module.exports = {
    calculateQuizCloAttainment,
    calculateCourseCloAttainment,
    calculateAttemptCloAttainment,
    generateCourseAccreditationExport,
    calculateClassCloAttainment,
    compareCourseClassesAttainment,
    splitVietnameseName,
    getLetterGrade,
};

