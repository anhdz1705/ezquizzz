const db = require('../../infrastructure/database/pool');
const {
    normalizeRubricLevels,
    evaluateRubricLevel,
} = require('./clos.service');

/**
 * Tính điểm chữ và điểm thang 4 theo chuẩn đào tạo tín chỉ Việt Nam
 */
function calculateLetterGrade(score10) {
    const s = Number(score10);
    if (isNaN(s) || s < 0) return { letter: 'F', gpa4: 0.0, label: 'Kém (Không đạt)' };
    if (s >= 8.5) return { letter: 'A', gpa4: 4.0, label: 'Giỏi / Xuất sắc' };
    if (s >= 8.0) return { letter: 'B+', gpa4: 3.5, label: 'Khá giỏi' };
    if (s >= 7.0) return { letter: 'B', gpa4: 3.0, label: 'Khá' };
    if (s >= 6.5) return { letter: 'C+', gpa4: 2.5, label: 'Trung bình khá' };
    if (s >= 5.5) return { letter: 'C', gpa4: 2.0, label: 'Trung bình' };
    if (s >= 5.0) return { letter: 'D+', gpa4: 1.5, label: 'Trung bình yếu' };
    if (s >= 4.0) return { letter: 'D', gpa4: 1.0, label: 'Yếu (Đạt)' };
    return { letter: 'F', gpa4: 0.0, label: 'Kém (Không đạt)' };
}

function isQuizResultReleased(quiz) {
    const showResultAfter = quiz.show_result_after || 'immediately';
    if (showResultAfter === 'never') return false;
    if (showResultAfter === 'after_close') {
        if (!quiz.close_at) return false;
        return new Date(quiz.close_at).getTime() <= Date.now();
    }
    return true;
}

function convertTo10Scale(rawScore) {
    if (rawScore === null || rawScore === undefined) return null;
    const num = Number(rawScore);
    if (isNaN(num)) return null;
    const clamped = Math.max(0, Math.min(100, num));
    return Math.round((clamped / 10) * 10) / 10;
}

/**
 * Lấy toàn bộ bảng điểm theo từng học phần của sinh viên
 */
async function getStudentGradebook(studentId) {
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
            COALESCE(cc.id, 0) AS class_id,
            COALESCE(cc.class_code, 'Lớp học phần') AS class_code,
            COALESCE(cc.class_name, c.name) AS class_name,
            COALESCE(s.code, '2026-2027_HK1') AS semester_code,
            COALESCE(s.name, 'Học kỳ 1 (2026-2027)') AS semester_name,
            COALESCE(u.name, 'Giảng viên phụ trách') AS teacher_name,
            u.email AS teacher_email
         FROM courses c
         LEFT JOIN course_classes cc ON cc.course_id = c.id
         LEFT JOIN class_enrollments ce ON (ce.class_id = cc.id AND (ce.student_id = ? OR ce.email = (SELECT email FROM users WHERE id = ?)))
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
        const attemptPolicy = String(c.attempt_policy || 'best').toLowerCase();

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
                    qs.show_result_after, qs.close_at,
                    qa.id AS attempt_id, qa.score, qa.total_questions, qa.status AS attempt_status,
                    qa.submitted_at
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.user_id = ? AND qa.status = 'submitted'
             WHERE q.course_id = ?
             ORDER BY qa.submitted_at DESC`,
            [studentId, courseId]
        );

        // Map điểm theo từng component
        const componentResults = components.map((cmp) => {
            const cmpId = Number(cmp.id);
            const cmpWeight = Number(cmp.weight || 0);

            // Tìm các bài quiz liên kết với component này
            const cmpQuizzes = quizzes.filter((q) => Number(q.assessment_component_id) === cmpId);

            const submittedAttempts = [];
            let latestSubmittedAt = null;
            let quizTitle = null;

            for (const q of cmpQuizzes) {
                if (q.score !== null && q.score !== undefined && q.attempt_status === 'submitted') {
                    if (isQuizResultReleased(q)) {
                        const s10 = convertTo10Scale(q.score);
                        if (s10 !== null) {
                            submittedAttempts.push({ score10: s10, submittedAt: q.submitted_at, title: q.title });
                        }
                    }
                    if (!latestSubmittedAt || (q.submitted_at && new Date(q.submitted_at) > new Date(latestSubmittedAt))) {
                        latestSubmittedAt = q.submitted_at;
                        quizTitle = q.title;
                    }
                }
            }

            let componentScore10 = null;
            if (submittedAttempts.length > 0) {
                if (attemptPolicy === 'latest') {
                    componentScore10 = submittedAttempts[0].score10;
                } else if (attemptPolicy === 'average') {
                    const avg = submittedAttempts.reduce((acc, a) => acc + a.score10, 0) / submittedAttempts.length;
                    componentScore10 = Math.round(avg * 10) / 10;
                } else {
                    // Mặc định 'best'
                    componentScore10 = Math.max(...submittedAttempts.map((a) => a.score10));
                }
            }

            return {
                componentId: cmpId,
                name: cmp.name,
                weight: cmpWeight,
                groupType: cmp.group_type,
                score10: componentScore10,
                isAssessed: componentScore10 !== null,
                isPassed: componentScore10 !== null ? (componentScore10 * 10 >= threshold) : false,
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
        const letterInfo = finalScore10 !== null ? calculateLetterGrade(finalScore10) : { letter: '—', gpa4: null, label: 'Chưa có điểm' };
        const isPassed = finalScore10 !== null && finalScore10 >= 4.0;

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

        // 4. Lấy mức độ đạt CLO của học phần này cho sinh viên (tính từ kết quả câu hỏi thực tế)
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
            // Lấy snapshot câu trả lời thực tế của sinh viên trong các bài thi thuộc môn này
            const [questionRows] = await db.query(
                `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                        aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                        aa.is_correct
                 FROM attempt_question_snapshots aqs
                 JOIN quiz_attempts qa ON qa.id = aqs.attempt_id
                 JOIN quizzes q ON q.id = qa.quiz_id
                 LEFT JOIN attempt_answers aa
                        ON aa.attempt_question_snapshot_id = aqs.id
                       AND aa.attempt_id = aqs.attempt_id
                 WHERE q.course_id = ? AND qa.user_id = ? AND qa.status = 'submitted'`,
                [courseId, studentId]
            );

            // Bổ sung mapping CLO nếu snapshot rỗng
            const missingQIds = new Set();
            for (const q of questionRows) {
                if (!q.clo_snapshot || (Array.isArray(q.clo_snapshot) && q.clo_snapshot.length === 0)) {
                    missingQIds.add(q.original_question_id);
                }
            }

            const fallbackClosByQ = new Map();
            if (missingQIds.size > 0) {
                const [fallbackRows] = await db.query(
                    `SELECT qc.question_id, qc.clo_id
                     FROM question_clos qc
                     JOIN course_clos cc ON cc.id = qc.clo_id
                     WHERE qc.question_id IN (?) AND cc.course_id = ?`,
                    [Array.from(missingQIds), courseId]
                );
                for (const fb of fallbackRows) {
                    const qId = Number(fb.question_id);
                    if (!fallbackClosByQ.has(qId)) fallbackClosByQ.set(qId, []);
                    fallbackClosByQ.get(qId).push(Number(fb.clo_id));
                }
            }

            const cloScores = new Map(); // cloId => { earned, max }
            for (const cItem of clos) {
                cloScores.set(cItem.id, { earned: 0, max: 0 });
            }

            for (const row of questionRows) {
                const points = Number(row.points || 1);
                const isCorrect = Boolean(row.is_correct);
                const earned = isCorrect ? points : 0;

                let cloIds = [];
                if (row.clo_snapshot) {
                    try {
                        const parsed = typeof row.clo_snapshot === 'string' ? JSON.parse(row.clo_snapshot) : row.clo_snapshot;
                        if (Array.isArray(parsed)) {
                            cloIds = parsed.map((item) => (typeof item === 'object' ? item.cloId || item.id : item)).filter(Boolean);
                        }
                    } catch {
                        cloIds = [];
                    }
                }
                if (cloIds.length === 0) {
                    cloIds = fallbackClosByQ.get(row.original_question_id) || [];
                }

                for (const cloId of cloIds) {
                    const targetId = Number(cloId);
                    if (cloScores.has(targetId)) {
                        const scoreObj = cloScores.get(targetId);
                        scoreObj.earned += earned;
                        scoreObj.max += points;
                    }
                }
            }

            cloDetails = clos.map((clo) => {
                const cloThreshold = Number(clo.threshold ?? threshold);
                const cloTarget = Number(clo.target ?? target);
                const scoreObj = cloScores.get(clo.id);

                let cloScorePercent = null;
                if (scoreObj && scoreObj.max > 0) {
                    cloScorePercent = Math.min(100, Math.round((scoreObj.earned / scoreObj.max) * 100));
                }

                const isMet = cloScorePercent !== null ? cloScorePercent >= cloThreshold : false;
                if (isMet) courseMetClos++;
                const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
                const rubricEvaluation = evaluateRubricLevel(cloScorePercent, rubricLevels);

                return {
                    id: clo.id,
                    code: clo.code,
                    description: clo.description,
                    bloomLevel: clo.bloom_level,
                    threshold: cloThreshold,
                    target: cloTarget,
                    scorePercent: cloScorePercent,
                    isMet,
                    rubricLevels,
                    rubricEvaluation,
                    status: cloScorePercent === null ? 'pending' : cloScorePercent >= cloTarget ? 'exceeded' : cloScorePercent >= cloThreshold ? 'met' : 'unmet',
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
        summary: {
            totalCourses: courseList.length,
            totalCredits: courseList.reduce((sum, c) => sum + Number(c.credits || 3), 0),
            accumulatedCredits: totalAccumulatedCredits,
            gradedCredits: totalGradedCredits,
            gpa10: overallGpa10,
            gpa4: overallGpa4,
            overallLetterGrade: overallGpa10 ? calculateLetterGrade(overallGpa10).letter : '—',
            totalClosAssessed,
            totalClosMet,
            overallAttainmentRate,
        },
        courses: courseGradeDetails,
    };
}

/**
 * Lấy dữ liệu biểu đồ Radar năng lực CLO chi tiết của một môn học (từ dữ liệu thực tế)
 */
async function getStudentCourseCloRadar(studentId, courseId) {
    const [courses] = await db.query(
        `SELECT id, code, name, credits, student_threshold, class_target, show_clo_to_students
         FROM courses
         WHERE id = ?`,
        [courseId]
    );

    if (!courses.length) {
        const error = new Error('Không tìm thấy học phần.');
        error.statusCode = 404;
        throw error;
    }

    const course = courses[0];
    const threshold = Number(course.student_threshold || 50);
    const target = Number(course.class_target || 70);

    const [clos] = await db.query(
        `SELECT id, code, description, domain, bloom_level, level_text, threshold, target, rubric_levels
         FROM course_clos
         WHERE course_id = ? AND is_active = TRUE
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    // Tính điểm thực tế theo từng CLO từ các câu hỏi mà sinh viên đã làm
    const [questionRows] = await db.query(
        `SELECT aqs.id AS snapshot_id, aqs.attempt_id, aqs.original_question_id,
                aqs.points, aqs.clo_snapshot, aqs.bloom_level,
                aa.is_correct
         FROM attempt_question_snapshots aqs
         JOIN quiz_attempts qa ON qa.id = aqs.attempt_id
         JOIN quizzes q ON q.id = qa.quiz_id
         LEFT JOIN attempt_answers aa
                ON aa.attempt_question_snapshot_id = aqs.id
               AND aa.attempt_id = aqs.attempt_id
         WHERE q.course_id = ? AND qa.user_id = ? AND qa.status = 'submitted'`,
        [courseId, studentId]
    );

    const missingQIds = new Set();
    for (const q of questionRows) {
        if (!q.clo_snapshot || (Array.isArray(q.clo_snapshot) && q.clo_snapshot.length === 0)) {
            missingQIds.add(q.original_question_id);
        }
    }

    const fallbackClosByQ = new Map();
    if (missingQIds.size > 0) {
        const [fallbackRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?) AND cc.course_id = ?`,
            [Array.from(missingQIds), courseId]
        );
        for (const fb of fallbackRows) {
            const qId = Number(fb.question_id);
            if (!fallbackClosByQ.has(qId)) fallbackClosByQ.set(qId, []);
            fallbackClosByQ.get(qId).push(Number(fb.clo_id));
        }
    }

    const cloScores = new Map();
    for (const cItem of clos) {
        cloScores.set(cItem.id, { earned: 0, max: 0 });
    }

    for (const row of questionRows) {
        const points = Number(row.points || 1);
        const isCorrect = Boolean(row.is_correct);
        const earned = isCorrect ? points : 0;

        let cloIds = [];
        if (row.clo_snapshot) {
            try {
                const parsed = typeof row.clo_snapshot === 'string' ? JSON.parse(row.clo_snapshot) : row.clo_snapshot;
                if (Array.isArray(parsed)) {
                    cloIds = parsed.map((item) => (typeof item === 'object' ? item.cloId || item.id : item)).filter(Boolean);
                }
            } catch {
                cloIds = [];
            }
        }
        if (cloIds.length === 0) {
            cloIds = fallbackClosByQ.get(row.original_question_id) || [];
        }

        for (const cloId of cloIds) {
            const targetId = Number(cloId);
            if (cloScores.has(targetId)) {
                const scoreObj = cloScores.get(targetId);
                scoreObj.earned += earned;
                scoreObj.max += points;
            }
        }
    }

    let metCount = 0;
    let exceededCount = 0;
    let unmetCount = 0;
    let evaluatedCount = 0;
    let totalScoreSum = 0;

    const radarData = clos.map((clo) => {
        const cloThreshold = Number(clo.threshold ?? threshold);
        const cloTarget = Number(clo.target ?? target);
        const scoreObj = cloScores.get(clo.id);

        let studentScore = 0;
        let status = 'pending';

        if (scoreObj && scoreObj.max > 0) {
            studentScore = Math.min(100, Math.round((scoreObj.earned / scoreObj.max) * 100));
            evaluatedCount++;
            totalScoreSum += studentScore;

            if (studentScore >= cloTarget) {
                status = 'exceeded';
                exceededCount++;
                metCount++;
            } else if (studentScore >= cloThreshold) {
                status = 'met';
                metCount++;
            } else {
                status = 'unmet';
                unmetCount++;
            }
        }

        const rubricLevels = normalizeRubricLevels(clo.rubric_levels, clo);
        const rubricEvaluation = (scoreObj && scoreObj.max > 0)
            ? evaluateRubricLevel(studentScore, rubricLevels)
            : null;

        return {
            cloId: clo.id,
            code: clo.code,
            name: clo.code,
            fullDescription: clo.description,
            domain: clo.domain || 'Cognitive',
            bloomLevel: clo.bloom_level || 'Hiểu (Understand)',
            levelText: clo.level_text || '',
            studentScore,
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
