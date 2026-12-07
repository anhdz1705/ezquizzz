const crypto = require('crypto');
const {
    ensureFixedExamSetsSchema,
    parseExamSetsJson,
    generateFixedExamSetsFromBlueprint,
} = require('../quizzes/quizzes.service');

// Repository DUY NHẤT của codebase (quyết định D1, ADR-0001): engine snapshot
// bất biến của attempt — move nguyên văn từ studentDashboardController (ARCH-022).
// Mọi hàm nhận `connection` làm tham số đầu để chạy trong transaction của caller.

function shuffleRows(rows = []) {
    const shuffled = [...rows];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = crypto.randomInt(index + 1);
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled;
}

// SEC-001: `explanation` MẶC ĐỊNH không được nạp. Lời giải trong ngân hàng câu
// hỏi thường nêu thẳng đáp án đúng ("Đáp án đúng là B vì..."), nên nạp nó vào
// payload lúc thí sinh đang làm bài là lộ đáp án qua tab Network. Chỉ luồng xem
// lại bài (sau khi đã nộp và được phép xem) mới truyền includeExplanation.
async function loadSnapshotQuestions(connection, attemptId, { includeExplanation = false, includeCloSnapshot = false } = {}) {
    const [rows] = await connection.query(
        `SELECT aqs.id,
                aqs.original_question_id AS originalQuestionId,
                aqs.question_text AS content,
                aqs.question_type AS questionType,
                ${includeExplanation ? 'aqs.explanation,' : ''}
                ${includeCloSnapshot ? 'aqs.difficulty, aqs.bloom_level AS bloomLevel, aqs.clo_snapshot AS cloSnapshot,' : ''}
                aqs.points,
                aqs.display_order AS questionOrder
         FROM attempt_question_snapshots aqs
         WHERE aqs.attempt_id = ?
         ORDER BY aqs.display_order ASC`,
        [attemptId]
    );

    return rows;
}

async function loadSnapshotOptionMap(connection, attemptId) {
    const [rows] = await connection.query(
        `SELECT id, attempt_question_snapshot_id, original_option_id, option_text, is_correct
         FROM attempt_option_snapshots
         WHERE attempt_id = ?`,
        [attemptId]
    );

    const optionMap = new Map();
    for (const row of rows) {
        const questionId = Number(row.attempt_question_snapshot_id);
        const optionId = Number(row.id);
        if (!optionMap.has(questionId)) optionMap.set(questionId, new Map());
        optionMap.get(questionId).set(optionId, {
            id: optionId,
            originalOptionId: Number(row.original_option_id),
            optionText: row.option_text,
            isCorrect: !!row.is_correct,
        });
    }

    return optionMap;
}

async function createAttemptConfigSnapshot(connection, attemptId, quiz, antiCheatEnabled) {
    await ensureFixedExamSetsSchema(connection);
    let criteriaSnapshotJson = null;
    if (quiz.rubric_criteria) {
        criteriaSnapshotJson = typeof quiz.rubric_criteria === 'string'
            ? quiz.rubric_criteria
            : JSON.stringify(quiz.rubric_criteria);
    } else if (quiz.assessment_component_id) {
        const [compRows] = await connection.query(
            'SELECT rubric_criteria FROM assessment_components WHERE id = ? LIMIT 1',
            [Number(quiz.assessment_component_id)]
        );
        if (compRows[0]?.rubric_criteria) {
            criteriaSnapshotJson = typeof compRows[0].rubric_criteria === 'string'
                ? compRows[0].rubric_criteria
                : JSON.stringify(compRows[0].rubric_criteria);
        }
    }

    await connection.query(
        `INSERT INTO attempt_config_snapshots (
            attempt_id, quiz_title, quiz_type, access_type, community_status,
            duration_minutes, passing_score, show_result_after, show_explanation,
            close_at, shuffle_questions, shuffle_options, scoring_policy,
            negative_marking_rate,
            anti_cheat_enabled, max_tab_switches, fullscreen_mode,
            violation_action,
            owner_user_id, course_id, assessment_component_id,
            class_id, semester_id, exam_type, rubric_criteria_snapshot, snapshot_source
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'captured_at_start')`,
        [
            attemptId,
            quiz.title,
            quiz.quiz_type || 'exam',
            quiz.access_type || 'private',
            quiz.community_status || 'none',
            Number(quiz.duration || 0),
            quiz.passing_score !== undefined && quiz.passing_score !== null ? Number(quiz.passing_score) : 40,
            quiz.show_result_after || 'immediately',
            quiz.show_explanation === undefined || quiz.show_explanation === null
                ? 1
                : (quiz.show_explanation ? 1 : 0),
            quiz.close_at || quiz.close_time || null,
            quiz.shuffle_questions ? 1 : 0,
            quiz.shuffle_options ? 1 : 0,
            quiz.scoring_policy || 'equal_weight_percent',
            Number(quiz.negative_marking_rate || 0),
            antiCheatEnabled ? 1 : 0,
            Number(quiz.max_tab_switches || 5),
            quiz.fullscreen_mode ? 1 : 0,
            quiz.violation_action || 'warn',
            quiz.created_by || null,
            quiz.course_id || null,
            quiz.assessment_component_id || null,
            quiz.class_id || null,
            quiz.semester_id || null,
            quiz.exam_type || null,
            criteriaSnapshotJson,
        ]
    );
}

function parseJsonIds(value, fallback) {
    if (Array.isArray(value)) return value.map(Number).filter(Boolean);
    if (typeof value === 'string' && value) {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
        } catch {
            return fallback ? [Number(fallback)] : [];
        }
    }
    return fallback ? [Number(fallback)] : [];
}

async function selectBalancedExamSet(connection, quizId, attemptId, userId, rawSets = []) {
    const normalizedSets = rawSets.map((set, idx) => ({
        set,
        idx,
        code: set?.set_code || `MĐ-${String(idx + 1).padStart(2, '0')}`,
    }));
    if (normalizedSets.length <= 1) {
        return normalizedSets[0] || null;
    }

    const excludeAttemptId = Number(attemptId || 0);
    const [usageRows] = await connection.query(
        `SELECT acs.exam_set_code, COUNT(*) AS usage_count
         FROM attempt_config_snapshots acs
         JOIN quiz_attempts qa ON qa.id = acs.attempt_id
         WHERE qa.quiz_id = ?
           AND qa.id <> ?
           AND qa.status <> 'invalidated'
           AND acs.exam_set_code IS NOT NULL
         GROUP BY acs.exam_set_code`,
        [quizId, excludeAttemptId]
    );

    const usageMap = new Map();
    for (const row of usageRows || []) {
        if (row.exam_set_code) {
            usageMap.set(String(row.exam_set_code), Number(row.usage_count || 0));
        }
    }

    let minCount = Infinity;
    for (const item of normalizedSets) {
        const count = usageMap.get(item.code) || 0;
        if (count < minCount) minCount = count;
    }

    let candidates = normalizedSets.filter((item) => (usageMap.get(item.code) || 0) === minCount);

    // Nếu sinh viên thi lại (max_attempts > 1), ưu tiên mã đề chưa từng làm trong nhóm ít dùng nhất
    if (userId && candidates.length > 1) {
        const [prevRows] = await connection.query(
            `SELECT DISTINCT acs.exam_set_code
             FROM attempt_config_snapshots acs
             JOIN quiz_attempts qa ON qa.id = acs.attempt_id
             WHERE qa.quiz_id = ?
               AND qa.user_id = ?
               AND qa.id <> ?
               AND acs.exam_set_code IS NOT NULL`,
            [quizId, Number(userId), excludeAttemptId]
        );
        const prevCodes = new Set((prevRows || []).map((r) => String(r.exam_set_code)));
        const unseen = candidates.filter((item) => !prevCodes.has(item.code));
        if (unseen.length > 0) {
            candidates = unseen;
        }
    }

    return candidates[crypto.randomInt(candidates.length)] || normalizedSets[0];
}

async function loadSourceQuestionRows(connection, quizId, attemptId = null, userId = null) {
    await ensureFixedExamSetsSchema(connection);

    // 1. Khóa dòng đề thi trong transaction để cấp phát mã đề cân bằng không bị race condition
    const [quizMetaRows] = await connection.query(
        `SELECT id, course_id, category_id, created_by, parent_quiz_id, exam_set_count, exam_sets_json
         FROM quizzes
         WHERE id = ?
         LIMIT 1
         FOR UPDATE`,
        [quizId]
    );
    const quizMeta = quizMetaRows[0] || null;
    let rawSets = parseExamSetsJson(quizMeta?.exam_sets_json);

    if (!rawSets.length && quizMeta?.parent_quiz_id) {
        const [parentRows] = await connection.query(
            'SELECT exam_set_count, exam_sets_json FROM quizzes WHERE id = ? LIMIT 1',
            [quizMeta.parent_quiz_id]
        );
        if (parentRows.length) {
            rawSets = parseExamSetsJson(parentRows[0].exam_sets_json);
        }
    }

    const [blueprintRules] = await connection.query(
        `SELECT b.topic, b.difficulty, b.question_count, b.points,
                b.clo_id, b.bloom_level,
                c.code AS clo_code,
                q.category_id, q.created_by, q.course_id
         FROM quiz_blueprint_rules b
         JOIN quizzes q ON q.id = b.quiz_id
         LEFT JOIN course_clos c ON c.id = b.clo_id
         WHERE b.quiz_id = ?
         ORDER BY b.sort_order ASC, b.id ASC`,
        [quizId]
    );

    // Nếu đề thi có ma trận nhưng chưa kết tinh N bộ đề cố định (đề cũ), kết tinh ngay N bộ đề và lưu cố định vào bài thi
    if (!rawSets.length && blueprintRules.length > 0 && quizMeta) {
        const setCount = Math.min(Math.max(Number(quizMeta.exam_set_count || 2), 1), 20);
        const generated = await generateFixedExamSetsFromBlueprint(
            quizMeta.created_by,
            {
                courseId: quizMeta.course_id || null,
                categoryId: quizMeta.category_id || null,
                rules: blueprintRules.map((r) => ({
                    topic: r.topic || null,
                    difficulty: r.difficulty || 'all',
                    questionCount: Number(r.question_count || 1),
                    points: Number(r.points || 1),
                    clo_id: r.clo_id ? Number(r.clo_id) : null,
                    bloom_level: r.bloom_level || null,
                })),
                setCount,
            },
            connection
        );
        const generatedSets = generated.examSets || [];
        if (generatedSets.length > 0) {
            rawSets = generatedSets.map((s) => ({
                set_number: s.set_number,
                set_code: s.set_code,
                label: s.label,
                questions: (s.questions || []).map((q, qIdx) => ({
                    question_id: Number(q.id || q.question_id),
                    order_number: Number(q.order_number || qIdx + 1),
                    score: Number(q.score || 1),
                })),
            }));
            await connection.query(
                'UPDATE quizzes SET exam_set_count = ?, exam_sets_json = ? WHERE id = ?',
                [setCount, JSON.stringify(rawSets), quizId]
            );
        }
    }

    // Nếu bài thi có ngân hàng N bộ đề cố định: chia đều mã đề (Least-Used Balanced Random)
    if (rawSets.length > 0) {
        const picked = await selectBalancedExamSet(connection, quizId, attemptId, userId, rawSets);
        const chosenIndex = picked ? picked.idx : 0;
        const chosenSet = picked ? picked.set : rawSets[0];
        const setQuestions = Array.isArray(chosenSet?.questions) ? chosenSet.questions : [];
        const setQuestionIds = setQuestions
            .map((item) => Number(item.question_id || item.id))
            .filter((qId) => qId > 0);

        if (setQuestionIds.length > 0) {
            const [qRows] = await connection.query(
                `SELECT q.id AS originalQuestionId, q.content AS questionText,
                        q.question_type AS questionType, q.difficulty, q.explanation,
                        q.bloom_level AS bloomLevel
                 FROM questions q
                 WHERE q.id IN (?)
                   AND q.status = 'active'
                   AND COALESCE(q.review_status, 'approved') = 'approved'`,
                [setQuestionIds]
            );
            const qById = new Map(qRows.map((row) => [Number(row.originalQuestionId), row]));
            const resolvedRows = [];
            setQuestions.forEach((item, idx) => {
                const qId = Number(item.question_id || item.id);
                const found = qById.get(qId);
                if (found) {
                    resolvedRows.push({
                        ...found,
                        points: Number(item.score || 1),
                        sourceOrder: Number(item.order_number || idx + 1),
                        examSetCode: chosenSet.set_code || `MĐ-${String(chosenIndex + 1).padStart(2, '0')}`,
                    });
                }
            });

            if (resolvedRows.length > 0) {
                if (attemptId) {
                    const setCode = chosenSet.set_code || `MĐ-${String(chosenIndex + 1).padStart(2, '0')}`;
                    await connection.query(
                        'UPDATE attempt_config_snapshots SET exam_set_code = ? WHERE attempt_id = ?',
                        [setCode, attemptId]
                    ).catch(() => {});
                }
                return resolvedRows;
            }
        }
    }

    if (!blueprintRules.length) {
        const [sourceRows] = await connection.query(
            `SELECT q.id AS originalQuestionId, q.content AS questionText,
                    q.question_type AS questionType, q.difficulty, q.explanation,
                    q.bloom_level AS bloomLevel,
                    qq.score AS points, qq.order_number AS sourceOrder
             FROM quiz_questions qq
             JOIN questions q ON q.id = qq.question_id
             WHERE qq.quiz_id = ?
               AND q.status = 'active'
               AND COALESCE(q.review_status, 'approved') = 'approved'
             ORDER BY qq.order_number ASC, qq.id ASC`,
            [quizId]
        );
        return sourceRows;
    }

    const selectedRows = [];
    const selectedIds = [];
    for (const rule of blueprintRules) {
        const exclusions = selectedIds.length ? 'AND q.id NOT IN (?)' : '';
        const cloJoin = rule.clo_id ? 'JOIN question_clos qc ON qc.question_id = q.id AND qc.clo_id = ?' : '';
        const bloomCondition = rule.bloom_level && rule.bloom_level !== 'all' ? 'AND q.bloom_level = ?' : '';
        const topicCondition = rule.topic ? 'AND q.topic = ?' : '';
        const difficultyCondition = rule.difficulty && rule.difficulty !== 'all' ? 'AND q.difficulty = ?' : '';
        // Khi đề thi gắn với Học phần (course_id), bốc câu hỏi từ toàn bộ ngân hàng đã thẩm định của Học phần đó
        // (không giới hạn q.created_by = Admin tạo đề để Admin lập đề ma trận lấy được câu hỏi do GV biên soạn).
        const scopeCondition = rule.course_id
            ? 'q.course_id = ?'
            : 'q.created_by = ? AND q.category_id = ?';

        const parameters = [
            Number(rule.points || 1),
            ...(rule.clo_id ? [rule.clo_id] : []),
            ...(rule.course_id ? [rule.course_id] : [rule.created_by, rule.category_id]),
            ...(rule.difficulty && rule.difficulty !== 'all' ? [rule.difficulty] : []),
            ...(rule.topic ? [rule.topic] : []),
            ...(rule.bloom_level && rule.bloom_level !== 'all' ? [rule.bloom_level] : []),
            ...(selectedIds.length ? [selectedIds] : []),
            Number(rule.question_count),
        ];

        const [rows] = await connection.query(
            `SELECT q.id AS originalQuestionId, q.content AS questionText,
                    q.question_type AS questionType, q.difficulty, q.explanation,
                    q.bloom_level AS bloomLevel,
                    ? AS points
             FROM questions q
             ${cloJoin}
             WHERE ${scopeCondition}
               ${difficultyCondition}
               AND q.status = 'active'
               AND COALESCE(q.review_status, 'approved') = 'approved'
               ${topicCondition}
               ${bloomCondition}
               ${exclusions}
             ORDER BY RANDOM()
             LIMIT ?`,
            parameters
        );

        if (rows.length !== Number(rule.question_count)) {
            const diffText = rule.difficulty && rule.difficulty !== 'all' ? ` mức độ "${rule.difficulty}"` : '';
            const bloomText = rule.bloom_level && rule.bloom_level !== 'all' ? ` thang Bloom "${rule.bloom_level}"` : '';
            const cloText = rule.clo_code ? ` thuộc CLO "${rule.clo_code}"` : rule.clo_id ? ` thuộc CLO #${rule.clo_id}` : '';
            const error = new Error(
                `Ma trận đề không đủ câu${cloText}${bloomText}${diffText}. Yêu cầu ${rule.question_count} câu nhưng ngân hàng hiện chỉ có ${rows.length} câu khả dụng.`
            );
            error.statusCode = 409;
            error.code = 'QUIZ_BLUEPRINT_INSUFFICIENT_QUESTIONS';
            throw error;
        }

        rows.forEach((row) => {
            selectedIds.push(Number(row.originalQuestionId));
            selectedRows.push({
                ...row,
                sourceOrder: selectedRows.length + 1,
            });
        });
    }
    return selectedRows;
}

async function createAttemptQuestionSnapshot(connection, attemptId, quizId, options = {}) {
    const sourceRows = await loadSourceQuestionRows(
        connection,
        quizId,
        attemptId,
        options.userId || null
    );

    const orderedRows = (options.shuffleQuestions ? shuffleRows(sourceRows) : sourceRows)
        .map((row, index) => ({
            ...row,
            questionOrder: index + 1,
        }));

    if (!orderedRows.length) return [];

    const originalIds = orderedRows.map((r) => r.originalQuestionId);
    const [cloRows] = originalIds.length ? await connection.query(
        `SELECT qc.question_id, qc.clo_id, qc.weight, c.code, c.description, c.bloom_level
         FROM question_clos qc
         JOIN course_clos c ON c.id = qc.clo_id
         WHERE qc.question_id IN (?)`,
        [originalIds]
    ) : [[]];

    const closByQuestion = new Map();
    for (const row of cloRows) {
        const qId = Number(row.question_id);
        if (!closByQuestion.has(qId)) closByQuestion.set(qId, []);
        closByQuestion.get(qId).push({
            cloId: Number(row.clo_id),
            code: row.code,
            description: row.description,
            weight: Number(row.weight),
            bloomLevel: row.bloom_level,
        });
    }

    await connection.query(
        `INSERT INTO attempt_question_snapshots
            (attempt_id, question_id, original_question_id, question_text,
             question_type, difficulty, explanation, points,
             question_order, display_order, bloom_level, clo_snapshot)
         VALUES ?
         ON CONFLICT DO NOTHING`,
        [orderedRows.map((row) => {
            const clos = closByQuestion.get(Number(row.originalQuestionId)) || [];
            return [
                attemptId,
                row.originalQuestionId,
                row.originalQuestionId,
                row.questionText,
                row.questionType || 'single_choice',
                row.difficulty || 'medium',
                row.explanation || null,
                Number(row.points || 1),
                row.questionOrder,
                row.questionOrder,
                row.bloomLevel || null,
                clos.length ? JSON.stringify(clos) : null,
            ];
        })]
    );

    const persistedQuestions = await loadSnapshotQuestions(connection, attemptId);
    const snapshotsByOriginalId = new Map(
        persistedQuestions.map((question) => [Number(question.originalQuestionId), question])
    );
    const questionIds = orderedRows.map((row) => row.originalQuestionId);
    const [optionRows] = await connection.query(
        `SELECT question_id, id AS option_id, option_text, is_correct, sort_order
         FROM question_options
         WHERE question_id IN (?)
         ORDER BY question_id ASC, sort_order ASC, id ASC`,
        [questionIds]
    );

    if (optionRows.length) {
        const optionsByQuestion = new Map();
        for (const option of optionRows) {
            const questionId = Number(option.question_id);
            if (!optionsByQuestion.has(questionId)) optionsByQuestion.set(questionId, []);
            optionsByQuestion.get(questionId).push(option);
        }

        const orderedOptions = [];
        for (const question of orderedRows) {
            const questionSnapshot = snapshotsByOriginalId.get(Number(question.originalQuestionId));
            const sourceOptions = optionsByQuestion.get(Number(question.originalQuestionId)) || [];
            const displayedOptions = options.shuffleOptions ? shuffleRows(sourceOptions) : sourceOptions;
            displayedOptions.forEach((option, index) => {
                orderedOptions.push({
                    ...option,
                    attemptQuestionSnapshotId: questionSnapshot.id,
                    optionOrder: index + 1,
                });
            });
        }

        await connection.query(
            `INSERT INTO attempt_option_snapshots
                (attempt_id, question_id, option_id, attempt_question_snapshot_id,
                 original_question_id, original_option_id, option_text,
                 is_correct, option_order, display_order)
             VALUES ?
             ON CONFLICT DO NOTHING`,
            [orderedOptions.map((row) => [
                attemptId,
                row.question_id,
                row.option_id,
                row.attemptQuestionSnapshotId,
                row.question_id,
                row.option_id,
                row.option_text,
                row.is_correct ? 1 : 0,
                row.optionOrder,
                row.optionOrder,
            ])]
        );
    }

    return persistedQuestions;
}

async function ensureAttemptQuestionSnapshot(connection, attempt, options = {}) {
    let questions = await loadSnapshotQuestions(connection, attempt.id);

    if (!questions.length && options.createFromQuiz) {
        questions = await createAttemptQuestionSnapshot(
            connection,
            attempt.id,
            attempt.quiz_id,
            {
                shuffleQuestions: !!options.shuffleQuestions,
                shuffleOptions: !!options.shuffleOptions,
                userId: attempt.user_id || options.userId || null,
            }
        );
    }

    return questions;
}

async function attachPlayableOptions(connection, attemptId, questions = []) {
    if (!questions.length) return questions;

    const [optionRows] = await connection.query(
        `SELECT aos.attempt_question_snapshot_id, aos.id,
                aos.original_option_id AS originalOptionId,
                aos.option_text
         FROM attempt_option_snapshots aos
         WHERE aos.attempt_id = ?
         ORDER BY aos.display_order ASC`,
        [attemptId]
    );

    const optionsByQuestion = new Map();
    for (const option of optionRows) {
        const questionId = Number(option.attempt_question_snapshot_id);
        if (!optionsByQuestion.has(questionId)) optionsByQuestion.set(questionId, []);
        optionsByQuestion.get(questionId).push({
            id: option.id,
            originalOptionId: Number(option.originalOptionId),
            option_text: option.option_text,
        });
    }

    return questions.map((question) => ({
        ...question,
        options: optionsByQuestion.get(Number(question.id)) || [],
    }));
}

async function attachReviewOptions(connection, attemptId, questions = []) {
    if (!questions.length) return questions;

    const [optionRows] = await connection.query(
        `SELECT aos.attempt_question_snapshot_id, aos.id,
                aos.original_option_id AS originalOptionId,
                aos.option_text, aos.is_correct
         FROM attempt_option_snapshots aos
         WHERE aos.attempt_id = ?
         ORDER BY aos.display_order ASC`,
        [attemptId]
    );

    const optionsByQuestion = new Map();
    for (const option of optionRows) {
        const questionId = Number(option.attempt_question_snapshot_id);
        if (!optionsByQuestion.has(questionId)) optionsByQuestion.set(questionId, []);
        optionsByQuestion.get(questionId).push({
            id: option.id,
            originalOptionId: Number(option.originalOptionId),
            option_text: option.option_text,
            is_correct: !!option.is_correct,
        });
    }

    return questions.map((question) => ({
        ...question,
        options: optionsByQuestion.get(Number(question.id)) || [],
    }));
}

async function loadInProgressAttemptSnapshot(connection, studentId, quizId) {
    const [rows] = await connection.query(
        `SELECT a.id, a.quiz_id, a.user_id, a.started_at, a.quiz_version,
                a.status, a.total_questions,
                acs.quiz_title AS quizTitle,
                acs.quiz_type,
                acs.access_type,
                acs.community_status,
                acs.duration_minutes AS duration,
                acs.passing_score,
                acs.show_result_after,
                acs.show_explanation,
                acs.close_at,
                acs.shuffle_questions,
                acs.shuffle_options,
                acs.scoring_policy,
                acs.negative_marking_rate,
                acs.anti_cheat_enabled,
                acs.max_tab_switches,
                acs.fullscreen_mode,
                acs.violation_action,
                acs.owner_user_id AS created_by,
                acs.exam_set_code,
                acs.snapshot_source,
                NOW(3) AS server_now,
                CASE
                    WHEN acs.duration_minutes > 0 AND acs.close_at IS NOT NULL
                    THEN LEAST(
                        (a.started_at + (acs.duration_minutes * INTERVAL '1 minute')),
                        acs.close_at
                    )
                    WHEN acs.duration_minutes > 0
                    THEN (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                    ELSE acs.close_at
                END AS deadline_at,
                GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, NOW()), 0) AS elapsed_seconds,
                CASE
                    WHEN acs.duration_minutes > 0
                     AND NOW() >= (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                    THEN 1 ELSE 0
                END AS duration_expired,
                CASE
                    WHEN acs.close_at IS NOT NULL AND NOW() > acs.close_at
                    THEN 1 ELSE 0
                END AS quiz_closed
         FROM quiz_attempts a
         JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         WHERE a.user_id = ? AND a.quiz_id = ? AND a.status = 'in_progress'
         ORDER BY a.started_at DESC, a.id DESC
         LIMIT 1
         FOR UPDATE`,
        [studentId, quizId]
    );

    return rows[0] || null;
}

async function findExpiredAttemptIds(connection, limit = 100) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const [rows] = await connection.query(
        `SELECT a.id
         FROM quiz_attempts a
         JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         WHERE a.status = 'in_progress'
           AND (
               (
                   acs.duration_minutes > 0
                   AND UTC_TIMESTAMP(3) > DATE_ADD(
                       (a.started_at + (acs.duration_minutes * INTERVAL '1 minute')),
                       INTERVAL 10 SECOND
                   )
               )
               OR (
                   acs.close_at IS NOT NULL
                   AND UTC_TIMESTAMP(3) > (acs.close_at + INTERVAL '10 second')
               )
           )
         ORDER BY a.started_at ASC, a.id ASC
         LIMIT ?`,
        [safeLimit]
    );
    return rows.map(row => Number(row.id));
}

async function loadExpiredAttemptForUpdate(connection, attemptId) {
    const [rows] = await connection.query(
        `SELECT a.id, a.quiz_id, a.user_id, a.started_at, a.quiz_version,
                a.status, a.total_questions,
                acs.quiz_title AS quizTitle,
                acs.duration_minutes AS duration,
                acs.passing_score,
                acs.owner_user_id AS created_by,
                acs.scoring_policy,
                acs.negative_marking_rate,
                GREATEST(TIMESTAMPDIFF(SECOND, a.started_at, UTC_TIMESTAMP(3)), 0) AS elapsed_seconds,
                CASE
                    WHEN acs.duration_minutes > 0
                     AND UTC_TIMESTAMP(3) >= (a.started_at + (acs.duration_minutes * INTERVAL '1 minute'))
                    THEN 1 ELSE 0
                END AS duration_expired,
                CASE
                    WHEN acs.close_at IS NOT NULL AND UTC_TIMESTAMP(3) > acs.close_at
                    THEN 1 ELSE 0
                END AS quiz_closed
         FROM quiz_attempts a
         JOIN attempt_config_snapshots acs ON acs.attempt_id = a.id
         WHERE a.id = ?
           AND a.status = 'in_progress'
           AND (
               (
                   acs.duration_minutes > 0
                   AND UTC_TIMESTAMP(3) > DATE_ADD(
                       (a.started_at + (acs.duration_minutes * INTERVAL '1 minute')),
                       INTERVAL 10 SECOND
                   )
               )
               OR (
                   acs.close_at IS NOT NULL
                   AND UTC_TIMESTAMP(3) > (acs.close_at + INTERVAL '10 second')
               )
           )
         LIMIT 1
         FOR UPDATE`,
        [attemptId]
    );
    const attempt = rows[0] || null;
    if (!attempt) return null;
    if (!Number(attempt.duration_expired) && !Number(attempt.quiz_closed)) return null;
    return attempt;
}

async function loadPlayableAttemptPayload(connection, attempt, options = {}) {
    let questions = await loadSnapshotQuestions(connection, attempt.id);
    questions = await attachPlayableOptions(connection, attempt.id, questions);

    const [savedAnswers] = await connection.query(
        `SELECT attempt_question_snapshot_id AS questionId,
                selected_option_snapshot_id AS selectedOptionId,
                selected_option_snapshot_ids AS selectedOptionIds,
                text_answer AS textAnswer,
                is_flagged AS isFlagged
         FROM attempt_answers
         WHERE attempt_id = ?`,
        [attempt.id]
    );
    const elapsedSeconds = getAttemptElapsedSeconds(attempt);
    const questionTypeById = new Map(
        questions.map((question) => [Number(question.id), question.questionType])
    );

    return {
        success: true,
        attemptId: attempt.id,
        examSetCode: attempt.exam_set_code || null,
        quizVersion: Number(attempt.quiz_version || 1),
        duration: Number(attempt.duration || 0),
        remainingSeconds: Math.max((Number(attempt.duration || 0) * 60) - elapsedSeconds, 0),
        serverNow: attempt.server_now || new Date(),
        deadlineAt: attempt.deadline_at || null,
        deviceToken: options.deviceToken || null,
        deviceWarning: !!options.deviceWarning,
        security: {
            antiCheatEnabled: !!attempt.anti_cheat_enabled,
            maxTabSwitches: Number(attempt.max_tab_switches || 5),
            fullscreenMode: !!attempt.fullscreen_mode,
            violationAction: attempt.violation_action || 'warn',
        },
        questions,
        savedAnswers: savedAnswers.map((answer) => {
            const questionId = Number(answer.questionId);
            const questionType = questionTypeById.get(questionId);
            return {
                questionId,
                selectedOptionId: answer.selectedOptionId ? Number(answer.selectedOptionId) : null,
                ...(questionType === 'multiple_choice' ? {
                    selectedOptionIds: parseJsonIds(answer.selectedOptionIds, answer.selectedOptionId),
                } : {}),
                ...(questionType === 'fill_blank' ? {
                    textAnswer: answer.textAnswer || '',
                } : {}),
                isFlagged: !!answer.isFlagged,
            };
        }),
    };
}

// Thời gian đã trôi của attempt — đặt tại repo vì loadPlayableAttemptPayload cần,
// service import lại (tránh require vòng).
function getAttemptElapsedSeconds(attempt = {}) {
    return Math.max(0, Number(attempt.elapsed_seconds ?? attempt.elapsedSeconds ?? 0));
}

module.exports = {
    loadSnapshotQuestions,
    loadSnapshotOptionMap,
    createAttemptConfigSnapshot,
    createAttemptQuestionSnapshot,
    ensureAttemptQuestionSnapshot,
    attachPlayableOptions,
    attachReviewOptions,
    loadInProgressAttemptSnapshot,
    findExpiredAttemptIds,
    loadExpiredAttemptForUpdate,
    loadPlayableAttemptPayload,
    getAttemptElapsedSeconds,
};
