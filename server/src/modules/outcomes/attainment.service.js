const db = require('../../infrastructure/database/pool');
const { ensureTeacherOwnsCourse } = require('./courses.service');
const {
    normalizeRubricLevels,
    evaluateRubricLevel,
    computeRubricDistribution,
} = require('./clos.service');
const {
    getLetterGrade,
    isCoursePassed,
    createEmptyGradeDistribution,
} = require('./gradingPolicy');

function roundOne(val) {
    return Math.round((Number(val) || 0) * 10) / 10;
}

/**
 * Tính mức độ đạt CLO cho một bài thi cụ thể (Quiz Level).
 * Được sử dụng trong tab "Chuẩn đầu ra (CLO)" của màn hình Báo cáo bài thi (ReportPanel).
 */
async function calculateQuizCloAttainment(quizId, teacherId) {
    // 1. Kiểm tra quyền sở hữu bài thi và lấy thông tin bài thi + học phần
    const [quizRows] = await db.query(
        `SELECT q.id, q.title, q.course_id, q.assessment_component_id, q.passing_score,
                c.code AS course_code, c.name AS course_name,
                c.student_threshold, c.class_target, c.attempt_policy,
                ac.name AS component_name, ac.weight AS component_weight, ac.group_type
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

    // 2. Lấy danh sách CLO của học phần (nếu có liên kết học phần)
    let courseClos = [];
    if (quiz.course_id) {
        const [clos] = await db.query(
            `SELECT id, code, description, domain, bloom_level, threshold, target, is_core, sort_order
             FROM course_clos
             WHERE course_id = ? AND is_active = TRUE
             ORDER BY sort_order ASC, code ASC`,
            [quiz.course_id]
        );
        courseClos = clos;
    }

    // 3. Lấy tất cả lượt thi đã nộp ('submitted') của bài thi
    const [allAttempts] = await db.query(
        `SELECT a.id, a.user_id, a.score, a.total_questions, a.correct_answers, a.submitted_at,
                u.name AS student_name, u.email AS student_email
         FROM quiz_attempts a
         JOIN users u ON u.id = a.user_id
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
    const validAttemptIds = validAttempts.map((a) => a.id);

    if (validAttemptIds.length === 0) {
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
            clos: courseClos.map((c) => ({
                id: c.id,
                code: c.code,
                description: c.description,
                bloomLevel: c.bloom_level,
                maxPointsInQuiz: 0,
                questionCount: 0,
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
        const att = validAttemptsMap.get(row.attempt_id) || validAttempts.find((a) => a.id === row.attempt_id);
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

    // 6. Tổng hợp thống kê CLO cấp bài thi
    const evaluatedClos = Array.from(cloMetaMap.values()).map((meta) => {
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
            submittedAt: s.submittedAt,
            clos: cloDetails,
        };
    });

    // 8. Cảnh báo phương pháp luận
    const warnings = [];
    if (validAttempts.length < 30) {
        warnings.push(`Cỡ mẫu làm bài (${validAttempts.length} SV) nhỏ hơn 30. Kết luận thống kê chỉ mang tính tham khảo.`);
    }
    for (const clo of evaluatedClos) {
        if (clo.questionCount < 3) {
            warnings.push(`Chuẩn đầu ra ${clo.code} chỉ có ${clo.questionCount} câu hỏi trong đề (khuyến nghị ≥ 3 câu để đo tin cậy).`);
        }
        if (!clo.isMet) {
            warnings.push(`Chuẩn đầu ra ${clo.code} chưa đạt chỉ tiêu lớp (Đạt ${clo.passRate}% / Chỉ tiêu ${clo.target}%).`);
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
        threshold,
        target,
        clos: evaluatedClos,
        studentResults,
        warnings,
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

    // 6. Xây dựng cấu trúc dữ liệu theo:
    // Sinh viên -> Thành phần đánh giá -> CLO:
    // studentComponentCloScores: Map(userId => Map(componentId => Map(cloId => { earned, max })))
    // componentCloMaxPoints: Map(componentId => Map(cloId => maxPoints))
    // componentTotalPoints: Map(componentId => totalMaxPoints)
    const studentComponentCloScores = new Map();
    const componentCloMaxPoints = new Map();
    const componentTotalPoints = new Map();

    const attemptLookup = new Map(validAttempts.map((a) => [a.id, a]));

    for (const row of questionRows) {
        const att = attemptLookup.get(row.attempt_id);
        if (!att || !att.assessment_component_id) continue;

        const compId = Number(att.assessment_component_id);
        const questionPoints = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        if (!componentTotalPoints.has(compId)) componentTotalPoints.set(compId, 0);
        componentTotalPoints.set(compId, componentTotalPoints.get(compId) + questionPoints);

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

            // Cập nhật max points của thành phần
            if (!componentCloMaxPoints.has(compId)) componentCloMaxPoints.set(compId, new Map());
            const compCloMap = componentCloMaxPoints.get(compId);
            compCloMap.set(cloId, (compCloMap.get(cloId) || 0) + cloMaxPoints);

            // Cập nhật điểm của sinh viên
            if (!studentComponentCloScores.has(att.user_id)) {
                studentComponentCloScores.set(att.user_id, new Map());
            }
            const sCompMap = studentComponentCloScores.get(att.user_id);
            if (!sCompMap.has(compId)) sCompMap.set(compId, new Map());
            const sCloMap = sCompMap.get(compId);

            if (!sCloMap.has(cloId)) sCloMap.set(cloId, { earned: 0, max: 0 });
            const sScore = sCloMap.get(cloId);
            sScore.earned += cloEarnedPoints;
            sScore.max += cloMaxPoints;
        }
    }

    // 7. Tính trọng số hiệu dụng (Effective Weights) w_{c,k} cho từng (CLO c, Thành phần k)
    // Tôn trọng courses.aggregation_method ('equal_components' vs 'effective_weight').
    const useEqualComponents = String(course.aggregation_method || 'effective_weight').toLowerCase() === 'equal_components';
    const effectiveWeights = new Map(); // key: `${cloId}_${compId}` => weight
    const cloComponentWeights = new Map(); // cloId => Map(compId => w_{c,k})

    for (const clo of clos) {
        cloComponentWeights.set(clo.id, new Map());

        for (const comp of components) {
            const W_k = Number(comp.weight || 0); // e.g. 30 (30%)
            const compId = comp.id;
            const M_ck = componentCloMaxPoints.get(compId)?.get(clo.id) || 0;
            const T_k = componentTotalPoints.get(compId) || 0;

            let w_ck = 0;
            if (T_k > 0 && M_ck > 0) {
                w_ck = useEqualComponents ? 1 : W_k * (M_ck / T_k);
            } else {
                // Fallback nếu không có câu hỏi thực tế trong component: dùng tỷ lệ phân bổ khai báo
                const declaredPercent = allocationsByComponent.get(compId)?.get(clo.id) || 0;
                if (declaredPercent > 0) {
                    w_ck = useEqualComponents ? 1 : (W_k * declaredPercent) / 100;
                }
            }

            effectiveWeights.set(`${clo.id}_${compId}`, w_ck);
            cloComponentWeights.get(clo.id).set(compId, w_ck);
        }
    }

    // 8. Tính điểm gộp CLO A_{s,c} cho từng sinh viên:
    // A_{s,c} = sum_k(w_{c,k} * A_{s,c,k}) / sum_k(w_{c,k})
    const studentsReport = [];

    for (const userId of allStudentIds) {
        const studentInfo = studentsInfo.get(userId);
        const sCompMap = studentComponentCloScores.get(userId) || new Map();

        const closAttainment = {};
        let totalWeightedAttainment = 0;
        let totalCloWeights = 0;

        for (const clo of clos) {
            let sumNumerator = 0;
            let sumDenominator = 0;
            const compBreakdown = [];

            for (const comp of components) {
                const compId = comp.id;
                const w_ck = cloComponentWeights.get(clo.id)?.get(compId) || 0;
                const sScore = sCompMap.get(compId)?.get(clo.id);

                let A_sck = 0;
                let hasAttempt = false;

                if (sScore && sScore.max > 0) {
                    A_sck = (sScore.earned / sScore.max) * 100;
                    hasAttempt = true;
                }

                if (w_ck > 0 && hasAttempt) {
                    sumNumerator += w_ck * A_sck;
                    sumDenominator += w_ck;
                }

                compBreakdown.push({
                    componentId: compId,
                    componentName: comp.name,
                    componentWeight: comp.weight,
                    effectiveWeight: roundOne(w_ck),
                    earnedPoints: sScore ? roundOne(sScore.earned) : 0,
                    maxPoints: sScore ? roundOne(sScore.max) : 0,
                    attainment: roundOne(A_sck),
                    evaluated: hasAttempt,
                });
            }

            const cloThreshold = Number(clo.threshold || threshold);
            const overallA = sumDenominator > 0 ? sumNumerator / sumDenominator : 0;
            const finalPercent = roundOne(overallA);
            const isPassed = sumDenominator > 0 && finalPercent >= cloThreshold;
            const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
            const rubricEvaluation = sumDenominator > 0 ? evaluateRubricLevel(finalPercent, rubricLevels) : null;

            closAttainment[clo.code] = {
                cloId: clo.id,
                code: clo.code,
                percent: finalPercent,
                isPassed,
                threshold: cloThreshold,
                assessed: sumDenominator > 0,
                rubricEvaluation,
                components: compBreakdown,
            };

            if (sumDenominator > 0) {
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

        // Tổng trọng số hiệu dụng của CLO trên học phần
        let totalEffectiveWeight = 0;
        for (const comp of components) {
            totalEffectiveWeight += cloComponentWeights.get(clo.id)?.get(comp.id) || 0;
        }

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
            effectiveWeight: roundOne(totalEffectiveWeight),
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
                acs.course_id, acs.assessment_component_id,
                c.code AS course_code, c.name AS course_name,
                c.student_threshold, c.class_target, c.show_clo_to_students
         FROM quiz_attempts a
         JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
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

    // Lấy câu hỏi snapshot
    const [questions] = await db.query(
        `SELECT aqs.id, aqs.points, aqs.clo_snapshot, aqs.bloom_level, aa.is_correct
         FROM attempt_question_snapshots aqs
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE aqs.attempt_id = ?`,
        [attemptId]
    );

    const cloScores = new Map(); // cloId => { code, description, bloomLevel, earned, max }

    for (const q of questions) {
        let clos = q.clo_snapshot;
        if (typeof clos === 'string') {
            try { clos = JSON.parse(clos); } catch { clos = []; }
        }
        if (!Array.isArray(clos)) continue;

        const points = Number(q.points || 1);
        const isCorrect = q.is_correct === 1 || q.is_correct === true;

        for (const item of clos) {
            const cloId = Number(item.cloId || item.clo_id || item.id);
            if (!cloId) continue;

            const weightFrac = Number(item.weight || 100) / 100;
            const maxPts = points * weightFrac;
            const earnedPts = isCorrect ? maxPts : 0;

            if (!cloScores.has(cloId)) {
                cloScores.set(cloId, {
                    cloId,
                    code: item.code || `CLO${cloId}`,
                    description: item.description || '',
                    bloomLevel: item.bloomLevel || item.bloom_level || '',
                    earned: 0,
                    max: 0,
                });
            }

            const rec = cloScores.get(cloId);
            rec.earned += earnedPts;
            rec.max += maxPts;
        }
    }

    // Lấy mức trung bình của lớp nếu số lượng sinh viên làm bài >= 10 (NFR13 bảo vệ quyền riêng tư)
    const [classStatRows] = await db.query(
        `SELECT COUNT(DISTINCT user_id) AS student_count
         FROM quiz_attempts
         WHERE quiz_id = ? AND status = 'submitted'`,
        [attempt.quiz_id]
    );
    const classStudentCount = Number(classStatRows[0]?.student_count || 0);

    const resultList = Array.from(cloScores.values()).map((c) => {
        const percent = c.max > 0 ? roundOne((c.earned / c.max) * 100) : 0;
        let proficiency = 'needs_improvement';
        let proficiencyLabel = 'Cần cải thiện';

        if (percent >= 70) {
            proficiency = 'strength';
            proficiencyLabel = 'Điểm mạnh';
        } else if (percent >= threshold) {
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
            percent,
            threshold,
            proficiency,
            proficiencyLabel,
            isPassed: percent >= threshold,
        };
    });

    return {
        courseCode: attempt.course_code,
        courseName: attempt.course_name,
        threshold,
        canShowClassComparison: classStudentCount >= 10,
        classStudentCount,
        clos: resultList,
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
            fullName: en.full_name,
            lastName: names.lastName,
            firstName: names.firstName,
            cohortClass: en.cohort_class || '—',
            email: en.email,
            isLinked: Boolean(en.student_id || en.linked_user_id),
            userId: en.student_id || en.linked_user_id || null,
            isAssessed: false,
            componentScores: compScores,
            finalGrade10: null,
            letterGrade: '—',
            averageCloAttainment: 0,
            clos: closMap,
            status: 'unassessed',
            failedClosCount: 0,
        };
    });

    return {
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
        },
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
         JOIN users u ON u.id = cc.teacher_id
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

    // 2. Lấy danh sách sinh viên ghi danh trong lớp
    const [enrollmentRows] = await db.query(
        `SELECT ce.id AS enrollment_id, ce.class_id, ce.student_id, ce.student_code,
                ce.full_name, ce.dob, ce.gender,
                ce.cohort_class, ce.email, ce.status,
                u.id AS linked_user_id, u.avatar AS user_avatar
         FROM class_enrollments ce
         LEFT JOIN users u ON (u.id = ce.student_id OR LOWER(u.email) = LOWER(ce.email))
         WHERE ce.class_id = ? AND ce.status = 'enrolled'
         ORDER BY ce.student_code ASC`,
        [classId]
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
        `SELECT q.id, q.title, q.assessment_component_id, q.class_id, q.status,
                ac.name AS component_name, ac.weight AS component_weight
         FROM quizzes q
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.course_id = ? AND (q.class_id = ? OR q.class_id IS NULL)`,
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

    // 9. Tính điểm theo Thành phần đánh giá & CLO
    const studentComponentCloScores = new Map();
    const componentCloMaxPoints = new Map();
    const componentTotalPoints = new Map();
    const attemptLookup = new Map(validAttempts.map((a) => [a.id, a]));

    for (const row of questionRows) {
        const att = attemptLookup.get(row.attempt_id);
        if (!att || !att.assessment_component_id) continue;

        const compId = Number(att.assessment_component_id);
        const questionPoints = Number(row.points || 1);
        const isCorrect = row.is_correct === 1 || row.is_correct === true;

        if (!componentTotalPoints.has(compId)) componentTotalPoints.set(compId, 0);
        componentTotalPoints.set(compId, componentTotalPoints.get(compId) + questionPoints);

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

            if (!componentCloMaxPoints.has(compId)) componentCloMaxPoints.set(compId, new Map());
            const compCloMap = componentCloMaxPoints.get(compId);
            compCloMap.set(cloId, (compCloMap.get(cloId) || 0) + cloMaxPoints);

            const userId = Number(att.user_id);
            if (!studentComponentCloScores.has(userId)) {
                studentComponentCloScores.set(userId, new Map());
            }
            const sCompMap = studentComponentCloScores.get(userId);
            if (!sCompMap.has(compId)) sCompMap.set(compId, new Map());
            const sCloMap = sCompMap.get(compId);

            if (!sCloMap.has(cloId)) sCloMap.set(cloId, { earned: 0, max: 0 });
            const sScore = sCloMap.get(cloId);
            sScore.earned += cloEarnedPoints;
            sScore.max += cloMaxPoints;
        }
    }

    // 10. Tính trọng số hiệu dụng w_{c,k} cho từng (CLO c, Thành phần k)
    const useEqualComponents = String(classRecord.aggregation_method || 'effective_weight').toLowerCase() === 'equal_components';
    const cloComponentWeights = new Map();
    for (const clo of clos) {
        cloComponentWeights.set(clo.id, new Map());
        for (const comp of components) {
            const W_k = Number(comp.weight || 0);
            const compId = comp.id;
            const M_ck = componentCloMaxPoints.get(compId)?.get(clo.id) || 0;
            const T_k = componentTotalPoints.get(compId) || 0;

            let w_ck = 0;
            if (T_k > 0 && M_ck > 0) {
                w_ck = useEqualComponents ? 1 : W_k * (M_ck / T_k);
            } else {
                const declaredPercent = allocationsByComponent.get(compId)?.get(clo.id) || 0;
                if (declaredPercent > 0) {
                    w_ck = useEqualComponents ? 1 : (W_k * declaredPercent) / 100;
                }
            }
            cloComponentWeights.get(clo.id).set(compId, w_ck);
        }
    }

    // 11. Tính điểm các thành phần kiểm tra cho từng sinh viên
    const userComponentScores = new Map();
    for (const att of validAttempts) {
        const userId = Number(att.user_id);
        const compId = Number(att.assessment_component_id);
        if (!compId) continue;

        if (!userComponentScores.has(userId)) userComponentScores.set(userId, new Map());
        const compMap = userComponentScores.get(userId);
        if (!compMap.has(compId)) compMap.set(compId, { scores: [] });
        compMap.get(compId).scores.push(Number(att.score || 0));
    }

    // 12. Tổng hợp bảng điểm và mức đạt CLO cho từng sinh viên trong danh sách lớp
    const gradeDistribution = createEmptyGradeDistribution();
    let sumClassScore10 = 0;
    let assessedCountForScore = 0;
    let passedCourseCount = 0;

    const studentsGradebook = enrollmentRows.map((enrollment, idx) => {
        const effectiveUserId = enrollment.student_id || enrollment.linked_user_id;
        const userId = effectiveUserId ? Number(effectiveUserId) : null;
        const isAssessed = userId ? assessedUserIds.has(userId) : false;

        // Điểm từng thành phần
        const componentScores = {};
        let weightedScore10Sum = 0;
        let totalCompWeight = 0;

        for (const comp of components) {
            const compId = comp.id;
            const userScores = userId ? userComponentScores.get(userId)?.get(compId)?.scores : null;
            if (userScores && userScores.length > 0) {
                const avgPercent = userScores.reduce((a, b) => a + b, 0) / userScores.length;
                const score10 = roundOne(avgPercent / 10);
                componentScores[compId] = {
                    componentId: compId,
                    componentName: comp.name,
                    weight: Number(comp.weight),
                    score10,
                    percent: roundOne(avgPercent),
                    isAssessed: true,
                };
                weightedScore10Sum += (score10 * Number(comp.weight));
                totalCompWeight += Number(comp.weight);
            } else {
                componentScores[compId] = {
                    componentId: compId,
                    componentName: comp.name,
                    weight: Number(comp.weight),
                    score10: null,
                    percent: null,
                    isAssessed: false,
                };
            }
        }

        // Điểm tổng kết hệ 10 & Điểm chữ
        let finalGrade10 = null;
        let letterGrade = '—';
        if (isAssessed && totalCompWeight > 0) {
            finalGrade10 = roundOne(weightedScore10Sum / totalCompWeight);
            letterGrade = getLetterGrade(finalGrade10);
            gradeDistribution[letterGrade] = (gradeDistribution[letterGrade] || 0) + 1;
            sumClassScore10 += finalGrade10;
            assessedCountForScore += 1;
            if (isCoursePassed(finalGrade10)) {
                passedCourseCount += 1;
            }
        }

        // Tính CLO cho sinh viên này
        const closAttainment = {};
        let failedClosCount = 0;
        let totalStudentCloAttainment = 0;
        let assessedCloCount = 0;

        const sCompMap = userId ? studentComponentCloScores.get(userId) : null;

        for (const clo of clos) {
            const cloThreshold = Number(clo.threshold || threshold);
            let sumNumerator = 0;
            let sumDenominator = 0;

            if (sCompMap) {
                for (const comp of components) {
                    const compId = comp.id;
                    const w_ck = cloComponentWeights.get(clo.id)?.get(compId) || 0;
                    const sScore = sCompMap.get(compId)?.get(clo.id);

                    if (sScore && sScore.max > 0 && w_ck > 0) {
                        const A_sck = (sScore.earned / sScore.max) * 100;
                        sumNumerator += w_ck * A_sck;
                        sumDenominator += w_ck;
                    }
                }
            }

            const hasAssessment = sumDenominator > 0;
            const attainmentPercent = hasAssessment ? roundOne(sumNumerator / sumDenominator) : 0;
            const isPassed = hasAssessment && attainmentPercent >= cloThreshold;
            const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
            const rubricEvaluation = hasAssessment ? evaluateRubricLevel(attainmentPercent, rubricLevels) : null;

            if (hasAssessment) {
                assessedCloCount += 1;
                totalStudentCloAttainment += attainmentPercent;
                if (!isPassed) {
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
                rubricEvaluation,
            };
        }

        const avgCloPercent = assessedCloCount > 0 ? roundOne(totalStudentCloAttainment / assessedCloCount) : 0;

        // Trạng thái đạt chuẩn của sinh viên
        let status = 'unassessed';
        if (isAssessed) {
            status = failedClosCount === 0 ? 'passed' : 'needs_remediation';
        }

        const names = (enrollment.first_name && enrollment.last_name)
            ? { lastName: enrollment.last_name, firstName: enrollment.first_name }
            : splitVietnameseName(enrollment.full_name);

        return {
            stt: idx + 1,
            enrollmentId: enrollment.enrollment_id,
            studentCode: enrollment.student_code,
            fullName: enrollment.full_name,
            lastName: names.lastName,
            firstName: names.firstName,
            cohortClass: enrollment.cohort_class || '—',
            email: enrollment.email,
            isLinked: Boolean(enrollment.linked_user_id),
            userId,
            isAssessed,
            componentScores,
            finalGrade10,
            letterGrade,
            averageCloAttainment: avgCloPercent,
            clos: closAttainment,
            status,
            failedClosCount,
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
        letterGrade: s.letterGrade,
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

    return {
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
        },
        components: components.map((c) => ({
            id: c.id,
            name: c.name,
            groupType: c.group_type,
            weight: Number(c.weight),
            quizCount: quizzes.filter((q) => q.assessment_component_id === c.id).length,
        })),
        clos: closSummary,
        students: studentsGradebook,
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
               s.code AS semester_code, s.name AS semester_name, s.academic_year,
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

