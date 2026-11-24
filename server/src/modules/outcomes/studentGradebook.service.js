const db = require('../../infrastructure/database/pool');
const {
    normalizeRubricLevels,
    evaluateRubricLevel,
} = require('./clos.service');
const {
    calculateLetterGrade,
    isCoursePassed,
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
    components,
    attemptPolicy = 'latest',
    aggregationMethod = 'effective_weight',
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
                qs.show_result_after, qs.show_explanation,
                COALESCE(q.close_time, qs.close_at) AS close_at
         FROM quiz_attempts qa
         JOIN quizzes q ON q.id = qa.quiz_id
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         WHERE q.course_id = ? AND qa.user_id = ? AND qa.status = 'submitted'
         ORDER BY qa.submitted_at DESC, qa.id DESC`,
        [courseId, studentId]
    );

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

    const [allocations] = components.length ? await db.query(
        `SELECT cca.component_id, cca.clo_id, cca.percent
         FROM component_clo_allocations cca
         JOIN assessment_components ac ON ac.id = cca.component_id
         WHERE ac.course_id = ?`,
        [courseId]
    ) : [[]];
    const allocationsByComponent = new Map();
    for (const alloc of allocations) {
        const cId = Number(alloc.component_id);
        if (!allocationsByComponent.has(cId)) allocationsByComponent.set(cId, new Map());
        allocationsByComponent.get(cId).set(Number(alloc.clo_id), Number(alloc.percent || 0));
    }

    // Tổng hợp điểm theo thành phần đánh giá (và fallback cho quiz không gắn thành phần)
    const componentTotalPoints = new Map();
    const componentCloMaxPoints = new Map();
    const studentComponentCloScores = new Map(); // compId => Map(cloId => { earned, max })
    const directCloScores = new Map(); // cloId => { earned, max } (fallback khi không gắn component)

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

        const compId = att.assessment_component_id ? Number(att.assessment_component_id) : null;
        if (compId) {
            componentTotalPoints.set(compId, (componentTotalPoints.get(compId) || 0) + points);
        }

        for (const item of cloItems) {
            const weightFraction = Number(item.weight || 100) / 100;
            const cloMax = points * weightFraction;
            const cloEarned = isCorrect ? cloMax : 0;

            if (compId) {
                if (!componentCloMaxPoints.has(compId)) componentCloMaxPoints.set(compId, new Map());
                const cMap = componentCloMaxPoints.get(compId);
                cMap.set(item.cloId, (cMap.get(item.cloId) || 0) + cloMax);

                if (!studentComponentCloScores.has(compId)) studentComponentCloScores.set(compId, new Map());
                const sMap = studentComponentCloScores.get(compId);
                if (!sMap.has(item.cloId)) sMap.set(item.cloId, { earned: 0, max: 0 });
                const scoreObj = sMap.get(item.cloId);
                scoreObj.earned += cloEarned;
                scoreObj.max += cloMax;
            } else {
                if (!directCloScores.has(item.cloId)) directCloScores.set(item.cloId, { earned: 0, max: 0 });
                const dObj = directCloScores.get(item.cloId);
                dObj.earned += cloEarned;
                dObj.max += cloMax;
            }
        }
    }

    // Điểm trung bình (%) theo từng thành phần đánh giá từ các lượt thi đã chọn (dùng khi đối chiếu qua Ma trận Thành phần x CLO)
    const componentAvgPercentMap = new Map();
    for (const att of selectedAttempts) {
        const compId = att.assessment_component_id ? Number(att.assessment_component_id) : null;
        if (!compId || att.score === null || att.score === undefined) continue;
        if (!componentAvgPercentMap.has(compId)) componentAvgPercentMap.set(compId, []);
        componentAvgPercentMap.get(compId).push(Number(att.score));
    }

    const useEqualComponents = String(aggregationMethod || 'effective_weight').toLowerCase() === 'equal_components';
    const closMap = new Map();

    for (const clo of clos) {
        const cloId = Number(clo.id);
        const cloThreshold = Number(clo.threshold ?? threshold);
        const cloTarget = Number(clo.target ?? target);

        let sumNumerator = 0;
        let sumDenominator = 0;

        for (const comp of components) {
            const compId = Number(comp.id);
            const W_k = Number(comp.weight || 0);
            const M_ck = componentCloMaxPoints.get(compId)?.get(cloId) || 0;
            const T_k = componentTotalPoints.get(compId) || 0;
            const sScore = studentComponentCloScores.get(compId)?.get(cloId);

            if (sScore && sScore.max > 0) {
                let w_ck = 0;
                if (useEqualComponents) {
                    w_ck = 1;
                } else if (T_k > 0 && M_ck > 0) {
                    w_ck = W_k * (M_ck / T_k);
                } else {
                    const declaredPercent = allocationsByComponent.get(compId)?.get(cloId) || 0;
                    if (declaredPercent > 0) {
                        w_ck = (W_k * declaredPercent) / 100;
                    }
                }

                if (w_ck > 0) {
                    const A_sck = (sScore.earned / sScore.max) * 100;
                    sumNumerator += w_ck * A_sck;
                    sumDenominator += w_ck;
                }
            } else {
                // Nếu câu hỏi trong đề chưa gắn tag CLO riêng lẻ nhưng Học phần đã thiết lập Ma trận đóng góp Thành phần x CLO
                const declaredPercent = allocationsByComponent.get(compId)?.get(cloId) || 0;
                const compPercents = componentAvgPercentMap.get(compId);
                if (declaredPercent > 0 && compPercents && compPercents.length > 0) {
                    const w_ck = useEqualComponents ? 1 : (W_k * declaredPercent) / 100;
                    const A_sck = compPercents.reduce((a, b) => a + b, 0) / compPercents.length;
                    if (w_ck > 0) {
                        sumNumerator += w_ck * A_sck;
                        sumDenominator += w_ck;
                    }
                }
            }
        }

        let cloScorePercent = null;
        if (sumDenominator > 0) {
            cloScorePercent = Math.min(100, roundOne(sumNumerator / sumDenominator));
        } else {
            const directObj = directCloScores.get(cloId);
            if (directObj && directObj.max > 0) {
                cloScorePercent = Math.min(100, roundOne((directObj.earned / directObj.max) * 100));
            }
        }

        const isMet = cloScorePercent !== null && cloScorePercent >= cloThreshold;
        const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
        const rubricEvaluation = cloScorePercent !== null ? evaluateRubricLevel(cloScorePercent, rubricLevels) : null;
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
            rubricLevels,
            rubricEvaluation,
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
    // 0. Lấy thông tin định danh học vụ của sinh viên để phục vụ trích xuất Phiếu kết quả học phần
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

    // 1. Tìm các lớp học phần và môn học sinh viên tham gia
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
            c.aggregation_method,
            COALESCE(cc.id, 0) AS class_id,
            COALESCE(cc.class_code, 'Lớp học phần') AS class_code,
            COALESCE(cc.class_name, c.name) AS class_name,
            COALESCE(s.code, '2026-2027_HK1') AS semester_code,
            COALESCE(s.name, 'Học kỳ 1 (2026-2027)') AS semester_name,
            COALESCE(u.name, 'Giảng viên phụ trách') AS teacher_name,
            u.email AS teacher_email
         FROM courses c
         LEFT JOIN course_classes cc ON cc.course_id = c.id
         LEFT JOIN class_enrollments ce ON (ce.class_id = cc.id AND (ce.student_id = ? OR LOWER(ce.email) = LOWER((SELECT email FROM users WHERE id = ?))))
         LEFT JOIN academic_semesters s ON s.id = cc.semester_id
         LEFT JOIN users u ON u.id = cc.teacher_id
         WHERE ce.id IS NOT NULL
            OR EXISTS (
                SELECT 1 FROM quiz_participants qp
                JOIN quizzes q ON q.id = qp.quiz_id
                WHERE q.course_id = c.id AND qp.student_id = ?
            )
            OR c.id IN (SELECT DISTINCT q.course_id FROM quizzes q JOIN quiz_attempts qa ON qa.quiz_id = q.id WHERE qa.user_id = ?)
         ORDER BY c.code ASC`,
        [studentId, studentId, studentId, studentId]
    );

    // Khử trùng lặp môn học nếu sinh viên được liên kết qua nhiều lớp/tham chiếu
    const courseMap = new Map();
    for (const row of courses) {
        const courseId = Number(row.course_id);
        if (!courseMap.has(courseId)) {
            courseMap.set(courseId, row);
        }
    }
    const courseList = Array.from(courseMap.values());

    const courseGradeDetails = [];
    let totalAccumulatedCredits = 0;
    let totalWeightedScore10 = 0;
    let totalWeightedScore4 = 0;
    let totalGradedCredits = 0;
    let totalClosAssessed = 0;
    let totalClosMet = 0;

    for (const c of courseList) {
        const courseId = Number(c.course_id);
        const credits = Number(c.credits || 3);
        const threshold = Number(c.student_threshold || 50);
        const target = Number(c.class_target || 70);
        const showCloToStudents = Boolean(c.show_clo_to_students);
        const attemptPolicy = String(c.attempt_policy || 'latest').toLowerCase();
        const aggregationMethod = String(c.aggregation_method || 'effective_weight').toLowerCase();

        // 2. Lấy thành phần đánh giá của học phần
        const [components] = await db.query(
            `SELECT id, name, weight, group_type, sort_order
             FROM assessment_components
             WHERE course_id = ?
             ORDER BY sort_order ASC, id ASC`,
            [courseId]
        );

        // 3. Lấy tất cả bài thi và điểm làm bài của sinh viên trong môn này
        const [quizzes] = await db.query(
            `SELECT q.id, q.title, q.assessment_component_id, q.question_count,
                    qs.show_result_after, qs.show_explanation,
                    COALESCE(q.close_time, qs.close_at) AS close_at,
                    qa.id AS attempt_id, qa.score, qa.total_questions, qa.status AS attempt_status,
                    qa.submitted_at
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted'
             WHERE q.course_id = ?
             ORDER BY qa.submitted_at DESC`,
            [studentId, courseId]
        );

        // Map điểm theo từng component: gom theo từng quiz_id -> chọn theo attemptPolicy -> tính trung bình giữa các bài khác nhau trong cùng thành phần (khớp 100% với attainment.service.js)
        const componentResults = components.map((cmp) => {
            const cmpId = Number(cmp.id);
            const cmpWeight = Number(cmp.weight || 0);
            const cmpQuizzes = quizzes.filter((q) => Number(q.assessment_component_id) === cmpId);

            const attemptsByQuiz = new Map();
            let latestSubmittedAt = null;
            let quizTitle = null;

            for (const q of cmpQuizzes) {
                if (q.score !== null && q.score !== undefined && q.attempt_status === 'submitted') {
                    if (isQuizResultReleased(q)) {
                        const qId = Number(q.id);
                        if (!attemptsByQuiz.has(qId)) attemptsByQuiz.set(qId, []);
                        attemptsByQuiz.get(qId).push(q);
                    }
                    if (!latestSubmittedAt || (q.submitted_at && new Date(q.submitted_at) > new Date(latestSubmittedAt))) {
                        latestSubmittedAt = q.submitted_at;
                        quizTitle = q.title;
                    }
                }
            }

            const quizRepresentativePercents = [];
            for (const quizAttemptList of attemptsByQuiz.values()) {
                const selected = selectQuizAttemptForPolicy(quizAttemptList, attemptPolicy);
                if (selected && selected.score !== null && selected.score !== undefined) {
                    quizRepresentativePercents.push(Number(selected.score));
                }
            }

            let componentScore10 = null;
            if (quizRepresentativePercents.length > 0) {
                const avgPercent = quizRepresentativePercents.reduce((acc, p) => acc + p, 0) / quizRepresentativePercents.length;
                componentScore10 = convertTo10Scale(avgPercent);
            }

            return {
                componentId: cmpId,
                name: cmp.name,
                weight: cmpWeight,
                groupType: cmp.group_type,
                score10: componentScore10,
                isAssessed: componentScore10 !== null,
                isPassed: componentScore10 !== null ? isCoursePassed(componentScore10) : false,
                quizTitle: quizTitle || (cmpQuizzes[0]?.title || null),
                submittedAt: latestSubmittedAt,
            };
        });

        // Tính điểm tổng kết học phần có trọng số
        let weightedSum = 0;
        let totalAssessedWeight = 0;

        componentResults.forEach((cr) => {
            if (cr.score10 !== null) {
                weightedSum += cr.score10 * cr.weight;
                totalAssessedWeight += cr.weight;
            }
        });

        const finalScore10 = totalAssessedWeight > 0 ? Math.round((weightedSum / totalAssessedWeight) * 10) / 10 : null;
        const letterInfo = finalScore10 !== null
            ? calculateLetterGrade(finalScore10)
            : { letter: '—', gpa4: null, label: 'Chưa có điểm', isPassed: false };
        const isPassed = finalScore10 !== null && isCoursePassed(finalScore10);

        // Tính điểm trung bình lớp học phần (thang 10) từ các bài thi đã công bố kết quả của học phần này
        const releasedQuizIds = Array.from(
            new Set(
                quizzes
                    .filter((q) => isQuizResultReleased(q))
                    .map((q) => Number(q.id))
                    .filter((id) => Number.isFinite(id) && id > 0)
            )
        );
        let classAverageScore10 = null;
        if (releasedQuizIds.length > 0) {
            const placeholders = releasedQuizIds.map(() => '?').join(', ');
            const [classAvgRows] = await db.query(
                `SELECT AVG(qa.score) AS avg_percent
                 FROM quiz_attempts qa
                 WHERE qa.quiz_id IN (${placeholders})
                   AND qa.status = 'submitted'
                   AND qa.score IS NOT NULL`,
                releasedQuizIds
            );
            const rawAvgPercent = classAvgRows?.[0]?.avg_percent;
            if (rawAvgPercent !== null && rawAvgPercent !== undefined) {
                classAverageScore10 = convertTo10Scale(Number(rawAvgPercent));
            }
        }
        if (classAverageScore10 === null && finalScore10 !== null) {
            classAverageScore10 = finalScore10;
        }

        if (finalScore10 !== null) {
            totalGradedCredits += credits;
            totalWeightedScore10 += finalScore10 * credits;
            if (letterInfo.gpa4 !== null) {
                totalWeightedScore4 += letterInfo.gpa4 * credits;
            }
            if (isPassed) {
                totalAccumulatedCredits += credits;
            }
        }

        // 4. Lấy mức độ đạt CLO của học phần này cho sinh viên (dùng chung công thức OBE chuẩn)
        const [clos] = await db.query(
            `SELECT id, code, description, domain, bloom_level, threshold, target, rubric_levels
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
                components,
                attemptPolicy,
                aggregationMethod,
                threshold,
                target,
            });

            cloDetails = clos.map((clo) => {
                const computed = closMap.get(Number(clo.id));
                const rubricLevels = computed?.rubricLevels || normalizeRubricLevels(clo.rubric_levels, clo);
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
                    rubricLevels,
                    rubricEvaluation: computed?.rubricEvaluation || null,
                    status: computed?.status || 'pending',
                };
            });

            totalClosAssessed += clos.length;
            totalClosMet += courseMetClos;
        }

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
            teacherName: c.teacher_name,
            teacherEmail: c.teacher_email,
            studentThreshold: threshold,
            classTarget: target,
            showCloToStudents,
            components: componentResults,
            finalScore10,
            classAverageScore10,
            letterGrade: letterInfo.letter,
            gpa4: letterInfo.gpa4,
            gradeLabel: letterInfo.label,
            isPassed,
            status: finalScore10 === null ? 'in_progress' : isPassed ? 'passed' : 'failed',
            clos: cloDetails,
            cloSummary: showCloToStudents && clos.length > 0 ? {
                totalClos: clos.length,
                metClos: courseMetClos,
                attainmentRate: clos.length > 0 ? Math.round((courseMetClos / clos.length) * 100) : 0,
            } : null,
        });
    }

    const overallGpa10 = totalGradedCredits > 0 ? Math.round((totalWeightedScore10 / totalGradedCredits) * 100) / 100 : null;
    const overallGpa4 = totalGradedCredits > 0 ? Math.round((totalWeightedScore4 / totalGradedCredits) * 100) / 100 : null;
    const overallAttainmentRate = totalClosAssessed > 0 ? Math.round((totalClosMet / totalClosAssessed) * 100) : 0;

    return {
        student: studentInfo,
        summary: {
            totalCourses: courseList.length,
            totalCredits: courseList.reduce((sum, c) => sum + Number(c.credits || 3), 0),
            accumulatedCredits: totalAccumulatedCredits,
            gradedCredits: totalGradedCredits,
            gpa10: overallGpa10,
            gpa4: overallGpa4,
            overallLetterGrade: overallGpa10 !== null ? calculateLetterGrade(overallGpa10).letter : '—',
            totalClosAssessed,
            totalClosMet,
            overallAttainmentRate,
        },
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
    const aggregationMethod = String(course.aggregation_method || 'effective_weight').toLowerCase();

    const [[clos], [components]] = await Promise.all([
        db.query(
            `SELECT id, code, description, domain, bloom_level, level_text, threshold, target, rubric_levels
             FROM course_clos
             WHERE course_id = ? AND is_active = TRUE
             ORDER BY sort_order ASC, code ASC`,
            [courseId]
        ),
        db.query(
            `SELECT id, name, weight, group_type, sort_order
             FROM assessment_components
             WHERE course_id = ?
             ORDER BY sort_order ASC, id ASC`,
            [courseId]
        ),
    ]);

    const { closMap } = await computeStudentCourseClos({
        courseId,
        studentId,
        clos,
        components,
        attemptPolicy,
        aggregationMethod,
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
        const rubricLevels = computed?.rubricLevels || normalizeRubricLevels(clo.rubric_levels, clo);
        const rubricEvaluation = computed?.rubricEvaluation || null;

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
            rubricLevels,
            rubricEvaluation,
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
            metCount,
            exceededCount,
            unmetCount,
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
