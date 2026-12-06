const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const { createTestPool, runDatabaseMigration } = require('../helpers/testDatabase');
const {
    cleanupQuizAttemptFixture,
    createAdditionalStudent,
    createQuizAttemptFixture,
} = require('../helpers/quizAttemptFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

let pool;
let fixture;
let latestPrimaryStart;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createQuizAttemptFixture(pool);
    latestPrimaryStart = null;
});

afterEach(async () => {
    await cleanupQuizAttemptFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function post(pathname, body, token = fixture.token) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body || {}),
    });
    const text = await response.text();
    let responseBody = null;
    if (text) {
        try {
            responseBody = JSON.parse(text);
        } catch {
            responseBody = text;
        }
    }

    return { status: response.status, body: responseBody };
}

async function get(pathname, token = fixture.token) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const text = await response.text();
    let responseBody = null;
    if (text) {
        try {
            responseBody = JSON.parse(text);
        } catch {
            responseBody = text;
        }
    }

    return { status: response.status, body: responseBody };
}

async function reviewAttempt(attemptId, token = fixture.token) {
    return get(`/api/student-dashboard/quiz/review/${attemptId}`, token);
}

async function invalidateAttempt(attemptId, reason = 'Confirmed policy violation') {
    return post(
        `/api/teacher/reports/${fixture.quizId}/attempts/${attemptId}/invalidate`,
        { reason },
        fixture.teacherToken
    );
}

async function startAttempt(token = fixture.token) {
    const response = await post(`/api/student-dashboard/quiz/${fixture.quizId}/start`, {
        deviceToken: token === fixture.token ? latestPrimaryStart?.body?.deviceToken : null,
    }, token);
    if (token === fixture.token && response.status === 200) latestPrimaryStart = response;
    return response;
}

async function recreateFixture(options) {
    await cleanupQuizAttemptFixture(pool, fixture);
    fixture = await createQuizAttemptFixture(pool, options);
    latestPrimaryStart = null;
}

function getSnapshotQuestion(
    question,
    response = latestPrimaryStart,
    preferOriginalId = question?.questionId !== undefined
) {
    const questions = response?.body?.questions || [];
    const suppliedId = Number(question?.id ?? question?.questionId);
    const primaryKey = preferOriginalId ? 'originalQuestionId' : 'id';
    const fallbackKey = preferOriginalId ? 'id' : 'originalQuestionId';
    return questions.find((candidate) => Number(candidate[primaryKey]) === suppliedId)
        || questions.find((candidate) => Number(candidate[fallbackKey]) === suppliedId);
}

function getSnapshotOption(snapshotQuestion, optionId, preferOriginalId = true) {
    const suppliedId = Number(optionId);
    const options = snapshotQuestion?.options || [];
    const primaryKey = preferOriginalId ? 'originalOptionId' : 'id';
    const fallbackKey = preferOriginalId ? 'id' : 'originalOptionId';
    return options.find((option) => Number(option[primaryKey]) === suppliedId)
        || options.find((option) => Number(option[fallbackKey]) === suppliedId);
}

async function saveAnswer(
    attemptId,
    question,
    selectedOptionId,
    isFlagged = false,
    token = fixture.token
) {
    const snapshotQuestion = getSnapshotQuestion(question);
    const usesOriginalIds = question?.questionId !== undefined;
    const snapshotOption = selectedOptionId
        ? getSnapshotOption(snapshotQuestion, selectedOptionId, usesOriginalIds)
        : null;
    return post('/api/student-dashboard/quiz/save-answer', {
        attemptId,
        questionId: snapshotQuestion?.id ?? question.id ?? question.questionId,
        selectedOptionId: snapshotOption?.id ?? selectedOptionId,
        isFlagged,
        deviceToken: token === fixture.token ? latestPrimaryStart?.body?.deviceToken : null,
    }, token);
}

async function submitAttempt(attemptId, answers) {
    const snapshotAnswers = (answers || []).map((answer) => {
        const snapshotQuestion = getSnapshotQuestion({ id: answer.questionId });
        const usesSnapshotQuestionId = Number(snapshotQuestion?.id) === Number(answer.questionId);
        const snapshotOption = answer.selectedOptionId
            ? getSnapshotOption(snapshotQuestion, answer.selectedOptionId, !usesSnapshotQuestionId)
            : null;
        return {
            questionId: snapshotQuestion?.id ?? answer.questionId,
            selectedOptionId: snapshotOption?.id ?? answer.selectedOptionId,
        };
    });
    return post(`/api/student-dashboard/quiz/${fixture.quizId}/submit`, {
        attemptId,
        answers: snapshotAnswers,
        deviceToken: latestPrimaryStart?.body?.deviceToken,
    });
}

async function patch(pathname, body, token = fixture.token) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'PATCH',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body || {}),
    });
    const responseBody = await response.json().catch(() => ({}));
    return { status: response.status, body: responseBody };
}

async function securityEvent(attemptId, eventType, options = {}) {
    return post('/api/student-dashboard/quiz/security-event', {
        attemptId,
        quizId: fixture.quizId,
        deviceToken: options.deviceToken ?? latestPrimaryStart?.body?.deviceToken,
        eventType,
        metadata: options.metadata || {},
    });
}

async function heartbeat(attemptId, options = {}) {
    return post('/api/student-dashboard/quiz/heartbeat', {
        attemptId,
        deviceToken: options.deviceToken ?? latestPrimaryStart?.body?.deviceToken,
        visibilityState: options.visibilityState || 'visible',
        fullscreen: !!options.fullscreen,
    });
}

function correctAnswers() {
    return fixture.questions.map((question) => {
        const snapshotQuestion = getSnapshotQuestion(question);
        const snapshotOption = getSnapshotOption(snapshotQuestion, question.correctOptionId);
        return {
            questionId: snapshotQuestion.id,
            selectedOptionId: snapshotOption.id,
        };
    });
}

function questionOrder(response) {
    return response.body.questions.map((question) => Number(question.id));
}

function optionOrder(response) {
    return response.body.questions.map((question) => ({
        questionId: Number(question.id),
        optionIds: question.options.map((option) => Number(option.id)),
    }));
}

function originalQuestionOrder(response) {
    return response.body.questions.map((question) => Number(question.originalQuestionId));
}

function originalOptionOrder(response) {
    return response.body.questions.map((question) => ({
        questionId: Number(question.originalQuestionId),
        optionIds: question.options.map((option) => Number(option.originalOptionId)),
    }));
}

function displayOrderSignature(response) {
    return JSON.stringify({
        questions: questionOrder(response),
        options: optionOrder(response),
    });
}

// SEC-001: `explanation` CỐ Ý không nằm trong phép so sánh này. Lời giải bị giữ
// lại khi đang làm bài và chỉ xuất hiện ở bước xem lại, nên nó không còn là
// phần "nội dung bất biến" chung giữa hai luồng. Hành vi mới được khóa riêng
// bởi test 'answer explanations are withheld while the attempt is in progress'.
function immutableContent(response) {
    return response.body.questions.map((question) => ({
        id: Number(question.id),
        originalQuestionId: Number(question.originalQuestionId),
        content: question.content,
        questionType: question.questionType,
        points: Number(question.points),
        options: question.options.map((option) => ({
            id: Number(option.id),
            originalOptionId: Number(option.originalOptionId),
            optionText: option.option_text,
        })),
    }));
}

test('start attempt creates one in-progress attempt and immutable question snapshots', async () => {
    const response = await startAttempt();

    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.body.success, true);
    assert.equal(response.body.questions.length, 2);
    assert.ok(response.body.attemptId > 0);

    const [[attempt]] = await pool.query(
        `SELECT status, total_questions
         FROM quiz_attempts
         WHERE id = ?`,
        [response.body.attemptId]
    );
    const [[snapshotCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM attempt_question_snapshots
         WHERE attempt_id = ?`,
        [response.body.attemptId]
    );
    const [[questionSnapshot]] = await pool.query(
        `SELECT original_question_id, question_text, question_type,
                explanation, points, display_order
         FROM attempt_question_snapshots
         WHERE attempt_id = ?
         ORDER BY display_order
         LIMIT 1`,
        [response.body.attemptId]
    );
    const [[optionSnapshot]] = await pool.query(
        `SELECT original_option_id, option_text, is_correct, display_order,
                attempt_question_snapshot_id
         FROM attempt_option_snapshots
         WHERE attempt_id = ?
         ORDER BY attempt_question_snapshot_id, display_order
         LIMIT 1`,
        [response.body.attemptId]
    );
    const [[configSnapshot]] = await pool.query(
        `SELECT duration_minutes, passing_score, show_result_after,
                show_explanation, shuffle_questions, shuffle_options,
                scoring_policy, snapshot_source
         FROM attempt_config_snapshots
         WHERE attempt_id = ?`,
        [response.body.attemptId]
    );

    assert.equal(attempt.status, 'in_progress');
    assert.equal(Number(attempt.total_questions), 2);
    assert.equal(Number(snapshotCount.total), 2);
    assert.equal(Number(questionSnapshot.original_question_id), fixture.questions[0].questionId);
    assert.equal(questionSnapshot.question_text.includes('Integration question 1'), true);
    assert.equal(questionSnapshot.question_type, 'single_choice');
    assert.equal(Number(questionSnapshot.points), 1);
    assert.equal(Number(questionSnapshot.display_order), 1);
    assert.equal(Number(optionSnapshot.original_option_id), fixture.questions[0].correctOptionId);
    assert.ok(optionSnapshot.option_text);
    assert.equal(Number(optionSnapshot.is_correct), 1);
    assert.ok(Number(optionSnapshot.attempt_question_snapshot_id) > 0);
    assert.equal(Number(configSnapshot.duration_minutes), 10);
    assert.equal(Number(configSnapshot.passing_score), 60);
    assert.equal(configSnapshot.show_result_after, 'immediately');
    assert.equal(configSnapshot.scoring_policy, 'equal_weight_percent');
    assert.equal(configSnapshot.snapshot_source, 'captured_at_start');
});

test('concurrent start requests resume one shared in-progress attempt', async () => {
    await pool.query(
        `UPDATE quizzes
         SET quiz_type = 'practice', access_type = 'public'
         WHERE id = ?`,
        [fixture.quizId]
    );
    await pool.query(
        'DELETE FROM quiz_participants WHERE quiz_id = ? AND student_id = ?',
        [fixture.quizId, fixture.studentId]
    );

    const pathname = `/api/student-dashboard/quiz/${fixture.quizId}/start`;
    const responses = await Promise.all([
        post(pathname, { deviceToken: null }),
        post(pathname, { deviceToken: null }),
    ]);

    assert.deepEqual(responses.map((response) => response.status), [200, 200]);
    assert.equal(responses[0].body.attemptId, responses[1].body.attemptId);

    const [[attemptCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM quiz_attempts
         WHERE user_id = ? AND quiz_id = ? AND status = 'in_progress'`,
        [fixture.studentId, fixture.quizId]
    );
    assert.equal(Number(attemptCount.total), 1);
});

test('reloading the same shuffled attempt preserves question order', async () => {
    await recreateFixture({
        questionCount: 6,
        optionCount: 4,
        shuffleQuestions: true,
        shuffleOptions: true,
    });

    const firstLoad = await startAttempt();
    const secondLoad = await startAttempt();

    assert.equal(firstLoad.status, 200, JSON.stringify(firstLoad.body));
    assert.equal(secondLoad.status, 200, JSON.stringify(secondLoad.body));
    assert.equal(secondLoad.body.attemptId, firstLoad.body.attemptId);
    assert.deepEqual(questionOrder(secondLoad), questionOrder(firstLoad));

    const [persistedOrder] = await pool.query(
        `SELECT id
         FROM attempt_question_snapshots
         WHERE attempt_id = ?
         ORDER BY display_order ASC`,
        [firstLoad.body.attemptId]
    );
    assert.deepEqual(
        questionOrder(firstLoad),
        persistedOrder.map((row) => Number(row.id))
    );
});

test('reloading the same shuffled attempt preserves option order', async () => {
    await recreateFixture({
        questionCount: 5,
        optionCount: 4,
        shuffleQuestions: true,
        shuffleOptions: true,
    });

    const firstLoad = await startAttempt();
    const refreshed = await startAttempt();

    assert.equal(firstLoad.status, 200, JSON.stringify(firstLoad.body));
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
    assert.deepEqual(optionOrder(refreshed), optionOrder(firstLoad));

    for (const question of firstLoad.body.questions) {
        const [persistedOptions] = await pool.query(
            `SELECT id
             FROM attempt_option_snapshots
             WHERE attempt_id = ? AND attempt_question_snapshot_id = ?
             ORDER BY display_order ASC`,
            [firstLoad.body.attemptId, question.id]
        );
        assert.deepEqual(
            question.options.map((option) => Number(option.id)),
            persistedOptions.map((row) => Number(row.id))
        );
    }
});

test('two students receive independently shuffled attempt orders', async () => {
    await recreateFixture({
        questionCount: 8,
        optionCount: 4,
        shuffleQuestions: true,
        shuffleOptions: true,
    });
    const secondStudent = await createAdditionalStudent(pool, fixture);

    const firstAttempt = await startAttempt();
    const secondAttempt = await startAttempt(secondStudent.token);

    assert.equal(firstAttempt.status, 200, JSON.stringify(firstAttempt.body));
    assert.equal(secondAttempt.status, 200, JSON.stringify(secondAttempt.body));
    assert.notEqual(secondAttempt.body.attemptId, firstAttempt.body.attemptId);
    assert.notEqual(
        displayOrderSignature(secondAttempt),
        displayOrderSignature(firstAttempt),
        'Independent cryptographic shuffles unexpectedly produced the same full order.'
    );
});

test('quiz without shuffle keeps its original question and option order', async () => {
    await recreateFixture({ questionCount: 5, optionCount: 4 });

    const response = await startAttempt();

    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.deepEqual(
        originalQuestionOrder(response),
        fixture.questions.map((question) => question.questionId)
    );
    assert.deepEqual(
        originalOptionOrder(response),
        fixture.questions.map((question) => ({
            questionId: question.questionId,
            optionIds: question.optionIds,
        }))
    );
});

test('save answer persists the selected option for the active attempt', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const question = fixture.questions[0];
    const saved = await saveAnswer(start.body.attemptId, question, question.incorrectOptionId);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const [[answer]] = await pool.query(
        `SELECT selected_option_id, is_flagged
         FROM attempt_answers
         WHERE attempt_id = ? AND question_id = ?`,
        [start.body.attemptId, question.questionId]
    );
    assert.equal(Number(answer.selected_option_id), question.incorrectOptionId);
    assert.equal(Number(answer.is_flagged), 0);
});

test('update answer replaces the prior option without creating a duplicate row', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const question = fixture.questions[0];
    const firstSave = await saveAnswer(start.body.attemptId, question, question.incorrectOptionId);
    assert.equal(firstSave.status, 200, JSON.stringify(firstSave.body));
    const update = await saveAnswer(start.body.attemptId, question, question.correctOptionId, true);
    assert.equal(update.status, 200, JSON.stringify(update.body));

    const [[answer]] = await pool.query(
        `SELECT COUNT(*) AS total, MAX(selected_option_id) AS selected_option_id,
                MAX(is_flagged) AS is_flagged
         FROM attempt_answers
         WHERE attempt_id = ? AND question_id = ?`,
        [start.body.attemptId, question.questionId]
    );
    assert.equal(Number(answer.total), 1);
    assert.equal(Number(answer.selected_option_id), question.correctOptionId);
    assert.equal(Number(answer.is_flagged), 1);
});

test('resume attempt returns the same attempt and its saved answers', async () => {
    const firstStart = await startAttempt();
    assert.equal(firstStart.status, 200, JSON.stringify(firstStart.body));

    const question = fixture.questions[0];
    const saved = await saveAnswer(firstStart.body.attemptId, question, question.correctOptionId);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    assert.equal(resumed.body.attemptId, firstStart.body.attemptId);
    const snapshotQuestion = getSnapshotQuestion(question, firstStart);
    const snapshotOption = getSnapshotOption(snapshotQuestion, question.correctOptionId);
    assert.deepEqual(resumed.body.savedAnswers, [{
        questionId: Number(snapshotQuestion.id),
        selectedOptionId: Number(snapshotOption.id),
        isFlagged: false,
    }]);

    const [[attemptCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM quiz_attempts
         WHERE user_id = ? AND quiz_id = ?`,
        [fixture.studentId, fixture.quizId]
    );
    assert.equal(Number(attemptCount.total), 1);
});

test('saved answer still points to the same option after a shuffled refresh', async () => {
    await recreateFixture({
        questionCount: 5,
        optionCount: 4,
        shuffleQuestions: true,
        shuffleOptions: true,
    });
    const firstLoad = await startAttempt();
    assert.equal(firstLoad.status, 200, JSON.stringify(firstLoad.body));

    const displayedQuestion = firstLoad.body.questions[0];
    const selectedOption = displayedQuestion.options[displayedQuestion.options.length - 1];
    const saved = await saveAnswer(
        firstLoad.body.attemptId,
        displayedQuestion,
        Number(selectedOption.id)
    );
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const refreshed = await startAttempt();
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
    const refreshedQuestion = refreshed.body.questions.find(
        (question) => Number(question.id) === Number(displayedQuestion.id)
    );
    const refreshedAnswer = refreshed.body.savedAnswers.find(
        (answer) => Number(answer.questionId) === Number(displayedQuestion.id)
    );

    assert.deepEqual(
        refreshedQuestion.options.map((option) => Number(option.id)),
        displayedQuestion.options.map((option) => Number(option.id))
    );
    assert.equal(Number(refreshedAnswer.selectedOptionId), Number(selectedOption.id));

    const [[persistedAnswer]] = await pool.query(
        `SELECT aa.selected_option_snapshot_id, aos.attempt_question_snapshot_id
         FROM attempt_answers aa
         JOIN attempt_option_snapshots aos
           ON aos.id = aa.selected_option_snapshot_id
         WHERE aa.attempt_id = ? AND aa.attempt_question_snapshot_id = ?`,
        [firstLoad.body.attemptId, displayedQuestion.id]
    );
    assert.equal(Number(persistedAnswer.selected_option_snapshot_id), Number(selectedOption.id));
    assert.equal(Number(persistedAnswer.attempt_question_snapshot_id), Number(displayedQuestion.id));
});

test('resume keeps the complete shuffled display order', async () => {
    await recreateFixture({
        questionCount: 6,
        optionCount: 4,
        shuffleQuestions: true,
        shuffleOptions: true,
    });
    const firstLoad = await startAttempt();
    assert.equal(firstLoad.status, 200, JSON.stringify(firstLoad.body));

    const firstDisplayedQuestion = firstLoad.body.questions[0];
    const saved = await saveAnswer(
        firstLoad.body.attemptId,
        firstDisplayedQuestion,
        Number(firstDisplayedQuestion.options[0].id),
        true
    );
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    assert.equal(resumed.body.attemptId, firstLoad.body.attemptId);
    assert.equal(displayOrderSignature(resumed), displayOrderSignature(firstLoad));
    assert.equal(resumed.body.savedAnswers.length, 1);
    assert.equal(resumed.body.savedAnswers[0].isFlagged, true);
});

test('legacy in-progress attempt is readable after immutable snapshot migration', async () => {
    await recreateFixture({
        questionCount: 4,
        optionCount: 3,
        shuffleQuestions: true,
        shuffleOptions: true,
    });
    await pool.query(
        'UPDATE quiz_questions SET order_number = 0 WHERE quiz_id = ?',
        [fixture.quizId]
    );
    await pool.query(
        `UPDATE question_options
         SET sort_order = 0
         WHERE question_id IN (?)`,
        [fixture.questions.map((question) => question.questionId)]
    );
    const [attemptResult] = await pool.query(
        `INSERT INTO quiz_attempts
            (user_id, quiz_id, quiz_version, total_questions, status)
         VALUES (?, ?, 1, ?, 'in_progress')`,
        [fixture.studentId, fixture.quizId, fixture.questions.length]
    );
    const legacyAttemptId = attemptResult.insertId;

    await runDatabaseMigration('migrate_quiz_attempt_immutable_snapshot.sql');
    await runDatabaseMigration('migrate_quiz_attempt_immutable_snapshot.sql');

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    assert.equal(resumed.body.attemptId, legacyAttemptId);

    const [persistedQuestions] = await pool.query(
        `SELECT id, display_order
         FROM attempt_question_snapshots
         WHERE attempt_id = ?
         ORDER BY display_order ASC`,
        [legacyAttemptId]
    );
    assert.deepEqual(
        questionOrder(resumed),
        persistedQuestions.map((row) => Number(row.id))
    );
    assert.deepEqual(
        persistedQuestions.map((row) => Number(row.display_order)),
        [1, 2, 3, 4]
    );

    for (const question of resumed.body.questions) {
        const [persistedOptions] = await pool.query(
            `SELECT id, display_order
             FROM attempt_option_snapshots
             WHERE attempt_id = ? AND attempt_question_snapshot_id = ?
             ORDER BY display_order ASC`,
            [legacyAttemptId, question.id]
        );
        assert.deepEqual(
            question.options.map((option) => Number(option.id)),
            persistedOptions.map((row) => Number(row.id))
        );
        assert.deepEqual(
            persistedOptions.map((row) => Number(row.display_order)),
            [1, 2, 3]
        );
    }
});

test('editing source question text does not change an existing attempt', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const snapshotQuestion = getSnapshotQuestion(fixture.questions[0], started);
    const originalText = snapshotQuestion.content;

    await pool.query(
        'UPDATE questions SET content = ? WHERE id = ?',
        ['Teacher edited question text', fixture.questions[0].questionId]
    );

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    const resumedQuestion = getSnapshotQuestion(fixture.questions[0], resumed);
    assert.equal(resumedQuestion.id, snapshotQuestion.id);
    assert.equal(resumedQuestion.content, originalText);
    assert.notEqual(resumedQuestion.content, 'Teacher edited question text');
});

test('editing source option text does not change an existing attempt', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const snapshotQuestion = getSnapshotQuestion(fixture.questions[0], started);
    const snapshotOption = getSnapshotOption(
        snapshotQuestion,
        fixture.questions[0].correctOptionId
    );
    const originalText = snapshotOption.option_text;

    await pool.query(
        'UPDATE question_options SET option_text = ? WHERE id = ?',
        ['Teacher edited option text', fixture.questions[0].correctOptionId]
    );

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    const resumedOption = getSnapshotOption(
        getSnapshotQuestion(fixture.questions[0], resumed),
        fixture.questions[0].correctOptionId
    );
    assert.equal(resumedOption.id, snapshotOption.id);
    assert.equal(resumedOption.option_text, originalText);
    assert.notEqual(resumedOption.option_text, 'Teacher edited option text');
});

test('grading uses the correct option captured when the attempt started', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const capturedCorrectAnswers = correctAnswers();

    for (const question of fixture.questions) {
        await pool.query(
            `UPDATE question_options
             SET is_correct = CASE WHEN id = ? THEN TRUE ELSE FALSE END
             WHERE question_id = ?`,
            [question.incorrectOptionId, question.questionId]
        );
    }

    const submitted = await submitAttempt(started.body.attemptId, capturedCorrectAnswers);
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.score, 100);
    assert.equal(submitted.body.correctAnswers, fixture.questions.length);

    const [[capturedAnswerKey]] = await pool.query(
        `SELECT is_correct
         FROM attempt_option_snapshots
         WHERE attempt_id = ? AND original_option_id = ?`,
        [started.body.attemptId, fixture.questions[0].correctOptionId]
    );
    assert.equal(Number(capturedAnswerKey.is_correct), 1);
});

test('deleting source quiz questions and options does not break resume submit or review', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const capturedContent = immutableContent(started);

    const firstQuestion = fixture.questions[0];
    const firstSave = await saveAnswer(
        started.body.attemptId,
        firstQuestion,
        firstQuestion.correctOptionId
    );
    assert.equal(firstSave.status, 200, JSON.stringify(firstSave.body));

    await pool.query(
        'DELETE FROM questions WHERE id IN (?)',
        [fixture.questions.map((question) => question.questionId)]
    );

    const resumed = await startAttempt();
    assert.equal(resumed.status, 200, JSON.stringify(resumed.body));
    assert.equal(resumed.body.attemptId, started.body.attemptId);
    assert.deepEqual(immutableContent(resumed), capturedContent);

    const secondQuestion = fixture.questions[1];
    const secondSave = await saveAnswer(
        started.body.attemptId,
        secondQuestion,
        secondQuestion.correctOptionId
    );
    assert.equal(secondSave.status, 200, JSON.stringify(secondSave.body));

    const submitted = await submitAttempt(started.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.score, 100);

    const review = await reviewAttempt(started.body.attemptId);
    assert.equal(review.status, 200, JSON.stringify(review.body));
    assert.equal(review.body.canReviewAnswers, true);
    assert.deepEqual(immutableContent(review), capturedContent);
});

test('students starting before and after an edit receive different immutable content', async () => {
    const firstStudentAttempt = await startAttempt();
    assert.equal(firstStudentAttempt.status, 200, JSON.stringify(firstStudentAttempt.body));
    const firstQuestionBeforeEdit = getSnapshotQuestion(
        fixture.questions[0],
        firstStudentAttempt
    );
    const firstOptionBeforeEdit = getSnapshotOption(
        firstQuestionBeforeEdit,
        fixture.questions[0].correctOptionId
    );

    await pool.query(
        'UPDATE questions SET content = ? WHERE id = ?',
        ['Question text for later students', fixture.questions[0].questionId]
    );
    await pool.query(
        'UPDATE question_options SET option_text = ? WHERE id = ?',
        ['Option text for later students', fixture.questions[0].correctOptionId]
    );
    const secondStudent = await createAdditionalStudent(pool, fixture);
    const secondStudentAttempt = await startAttempt(secondStudent.token);
    assert.equal(secondStudentAttempt.status, 200, JSON.stringify(secondStudentAttempt.body));

    const firstStudentResume = await startAttempt();
    const firstQuestionAfterEdit = getSnapshotQuestion(
        fixture.questions[0],
        firstStudentResume
    );
    const secondQuestion = getSnapshotQuestion(
        fixture.questions[0],
        secondStudentAttempt
    );
    const secondOption = getSnapshotOption(
        secondQuestion,
        fixture.questions[0].correctOptionId
    );

    assert.equal(firstQuestionAfterEdit.content, firstQuestionBeforeEdit.content);
    assert.equal(
        getSnapshotOption(firstQuestionAfterEdit, fixture.questions[0].correctOptionId).option_text,
        firstOptionBeforeEdit.option_text
    );
    assert.equal(secondQuestion.content, 'Question text for later students');
    assert.equal(secondOption.option_text, 'Option text for later students');
    assert.notEqual(secondQuestion.id, firstQuestionAfterEdit.id);
    assert.notEqual(secondOption.id, firstOptionBeforeEdit.id);
});

test('review always renders the exact content shown during the attempt', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const capturedContent = immutableContent(started);

    const submitted = await submitAttempt(started.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

    await pool.query(
        'UPDATE questions SET content = CONCAT(content, ?) WHERE id IN (?)',
        [' - edited after submit', fixture.questions.map((question) => question.questionId)]
    );
    await pool.query(
        `UPDATE question_options
         SET option_text = CONCAT(option_text, ' - edited after submit')
         WHERE question_id IN (?)`,
        [fixture.questions.map((question) => question.questionId)]
    );

    const review = await reviewAttempt(started.body.attemptId);
    assert.equal(review.status, 200, JSON.stringify(review.body));
    assert.deepEqual(immutableContent(review), capturedContent);
});

// SEC-001: đề gửi cho thí sinh đang làm bài không được chứa bất cứ thứ gì tiết
// lộ đáp án. `is_correct` vốn đã bị loại; `explanation` thì không, và lời giải
// trong ngân hàng câu hỏi thường nêu thẳng đáp án đúng.
test('answer explanations are withheld while the attempt is in progress', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.ok(started.body.questions.length > 0, 'fixture must provide questions');

    for (const question of started.body.questions) {
        assert.equal(
            Object.prototype.hasOwnProperty.call(question, 'explanation'),
            false,
            'in-progress payload must not expose the answer explanation'
        );
        for (const option of question.options) {
            assert.equal(
                Object.prototype.hasOwnProperty.call(option, 'is_correct'),
                false,
                'in-progress payload must not expose which option is correct'
            );
        }
    }

    const submitted = await submitAttempt(started.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

    // Sau khi nộp và được phép xem lại, lời giải phải quay lại đầy đủ.
    const review = await reviewAttempt(started.body.attemptId);
    assert.equal(review.status, 200, JSON.stringify(review.body));
    assert.equal(review.body.canReviewAnswers, true);
    for (const question of review.body.questions) {
        assert.equal(
            Object.prototype.hasOwnProperty.call(question, 'explanation'),
            true,
            'review payload must restore the answer explanation'
        );
    }
});

test('explanations stay hidden in review when the teacher disables them', async () => {
    await pool.query(
        'UPDATE quiz_settings SET show_explanation = FALSE WHERE quiz_id = ?',
        [fixture.quizId]
    );

    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));

    const submitted = await submitAttempt(started.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

    const review = await reviewAttempt(started.body.attemptId);
    assert.equal(review.status, 200, JSON.stringify(review.body));
    for (const question of review.body.questions) {
        assert.equal(
            Object.prototype.hasOwnProperty.call(question, 'explanation'),
            false,
            'review must respect show_explanation captured in the snapshot'
        );
    }
});

test('attempt grading deadline and review policy use captured configuration', async () => {
    await pool.query(
        `UPDATE quizzes
         SET title = 'Captured quiz title', duration = 10, passing_score = 40
         WHERE id = ?`,
        [fixture.quizId]
    );
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));

    await pool.query(
        `UPDATE quizzes
         SET title = 'Mutable quiz title', duration = 1, passing_score = 100
         WHERE id = ?`,
        [fixture.quizId]
    );
    await pool.query(
        `UPDATE quiz_settings
         SET show_result_after = 'never', show_explanation = FALSE,
             close_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE)
         WHERE quiz_id = ?`,
        [fixture.quizId]
    );
    await pool.query(
        `UPDATE quiz_attempts
         SET started_at = DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         WHERE id = ?`,
        [started.body.attemptId]
    );

    const answers = correctAnswers();
    const secondSnapshotQuestion = getSnapshotQuestion(fixture.questions[1], started);
    const secondWrongOption = getSnapshotOption(
        secondSnapshotQuestion,
        fixture.questions[1].incorrectOptionId
    );
    answers[1] = {
        questionId: secondSnapshotQuestion.id,
        selectedOptionId: secondWrongOption.id,
    };

    const submitted = await submitAttempt(started.body.attemptId, answers);
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.score, 50);
    assert.equal(submitted.body.result, 'passed');
    assert.equal(submitted.body.passingScore, 40);
    assert.equal(submitted.body.canReviewAnswers, true);

    const review = await reviewAttempt(started.body.attemptId);
    assert.equal(review.status, 200, JSON.stringify(review.body));
    assert.equal(review.body.canReviewAnswers, true);
    assert.equal(review.body.attempt.quizTitle, 'Captured quiz title');
    assert.equal(review.body.attempt.passingScore, 40);
});

test('submit attempt grades server snapshots and stores the final result', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.success, true);
    assert.equal(submitted.body.score, 100);
    assert.equal(submitted.body.correctAnswers, 2);
    assert.equal(submitted.body.totalQuestions, 2);
    assert.equal(submitted.body.result, 'passed');

    const [[attempt]] = await pool.query(
        `SELECT status, score, correct_answers, total_questions, result, submitted_at,
                submission_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [[answerCount]] = await pool.query(
        `SELECT COUNT(*) AS total, SUM(is_correct) AS correct_total
         FROM attempt_answers
         WHERE attempt_id = ?`,
        [start.body.attemptId]
    );

    assert.equal(attempt.status, 'submitted');
    assert.equal(Number(attempt.score), 100);
    assert.equal(Number(attempt.correct_answers), 2);
    assert.equal(Number(attempt.total_questions), 2);
    assert.equal(attempt.result, 'passed');
    assert.ok(attempt.submitted_at);
    assert.equal(attempt.submission_reason, 'student_submit');
    assert.equal(Number(answerCount.total), 2);
    assert.equal(Number(answerCount.correct_total), 2);
});

test('submitting an already submitted attempt is idempotent', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const firstSubmit = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(firstSubmit.status, 200, JSON.stringify(firstSubmit.body));

    const [[before]] = await pool.query(
        `SELECT submitted_at, score, correct_answers
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [answersBefore] = await pool.query(
        `SELECT question_id, selected_option_id, is_correct
         FROM attempt_answers
         WHERE attempt_id = ?
         ORDER BY question_id`,
        [start.body.attemptId]
    );

    const wrongAnswers = fixture.questions.map((question) => {
        const snapshotQuestion = getSnapshotQuestion(question);
        return {
            questionId: snapshotQuestion.id,
            selectedOptionId: getSnapshotOption(
                snapshotQuestion,
                question.incorrectOptionId
            ).id,
        };
    });
    const secondSubmit = await submitAttempt(start.body.attemptId, wrongAnswers);
    assert.equal(secondSubmit.status, 200, JSON.stringify(secondSubmit.body));
    assert.equal(secondSubmit.body.score, firstSubmit.body.score);
    assert.equal(secondSubmit.body.correctAnswers, firstSubmit.body.correctAnswers);

    const [[afterSubmit]] = await pool.query(
        `SELECT submitted_at, score, correct_answers
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [answersAfter] = await pool.query(
        `SELECT question_id, selected_option_id, is_correct
         FROM attempt_answers
         WHERE attempt_id = ?
         ORDER BY question_id`,
        [start.body.attemptId]
    );

    assert.equal(afterSubmit.submitted_at.getTime(), before.submitted_at.getTime());
    assert.equal(Number(afterSubmit.score), Number(before.score));
    assert.equal(Number(afterSubmit.correct_answers), Number(before.correct_answers));
    assert.deepEqual(answersAfter, answersBefore);
});

test('submit preserves five autosaved answers when the payload only contains three', async () => {
    await recreateFixture({ questionCount: 5 });
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    for (const question of fixture.questions) {
        const saved = await saveAnswer(start.body.attemptId, question, question.correctOptionId);
        assert.equal(saved.status, 200, JSON.stringify(saved.body));
    }

    const payloadAnswers = fixture.questions.slice(0, 3).map((question, index) => {
        const snapshotQuestion = getSnapshotQuestion(question);
        const originalOptionId = index === 1
            ? question.incorrectOptionId
            : question.correctOptionId;
        return {
            questionId: snapshotQuestion.id,
            selectedOptionId: getSnapshotOption(snapshotQuestion, originalOptionId).id,
        };
    });
    const submitted = await submitAttempt(start.body.attemptId, payloadAnswers);

    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.score, 80);
    assert.equal(submitted.body.correctAnswers, 4);
    assert.equal(submitted.body.totalQuestions, 5);

    const [persistedAnswers] = await pool.query(
        `SELECT question_id, selected_option_id, is_correct
         FROM attempt_answers
         WHERE attempt_id = ?
         ORDER BY question_id`,
        [start.body.attemptId]
    );
    assert.equal(persistedAnswers.length, 5);

    const persistedByQuestion = new Map(
        persistedAnswers.map((answer) => [Number(answer.question_id), answer])
    );
    assert.equal(
        Number(persistedByQuestion.get(fixture.questions[3].questionId).selected_option_id),
        fixture.questions[3].correctOptionId
    );
    assert.equal(
        Number(persistedByQuestion.get(fixture.questions[4].questionId).selected_option_id),
        fixture.questions[4].correctOptionId
    );
});

test('two concurrent submit requests produce one persisted result', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const wrongAnswers = fixture.questions.map((question) => {
        const snapshotQuestion = getSnapshotQuestion(question);
        return {
            questionId: snapshotQuestion.id,
            selectedOptionId: getSnapshotOption(
                snapshotQuestion,
                question.incorrectOptionId
            ).id,
        };
    });
    const [firstResponse, secondResponse] = await Promise.all([
        submitAttempt(start.body.attemptId, correctAnswers()),
        submitAttempt(start.body.attemptId, wrongAnswers),
    ]);

    assert.equal(firstResponse.status, 200, JSON.stringify(firstResponse.body));
    assert.equal(secondResponse.status, 200, JSON.stringify(secondResponse.body));
    assert.equal(secondResponse.body.attemptId, firstResponse.body.attemptId);
    assert.equal(secondResponse.body.score, firstResponse.body.score);
    assert.equal(secondResponse.body.correctAnswers, firstResponse.body.correctAnswers);
    assert.equal(secondResponse.body.result, firstResponse.body.result);

    const [[attempt]] = await pool.query(
        `SELECT status, score, correct_answers, submitted_at
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [[notificationCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM notifications
         WHERE user_id = ? AND type = 'quiz'`,
        [fixture.teacherId]
    );

    assert.equal(attempt.status, 'submitted');
    assert.equal(Number(attempt.score), firstResponse.body.score);
    assert.equal(Number(attempt.correct_answers), firstResponse.body.correctAnswers);
    assert.ok(attempt.submitted_at);
    assert.equal(Number(notificationCount.total), 1);
});

test('save answer after submit is rejected and cannot mutate persisted answers', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

    const question = fixture.questions[0];
    const savedAfterSubmit = await saveAnswer(
        start.body.attemptId,
        question,
        question.incorrectOptionId
    );
    assert.equal(savedAfterSubmit.status, 409, JSON.stringify(savedAfterSubmit.body));
    assert.equal(savedAfterSubmit.body.code, 'ATTEMPT_ALREADY_SUBMITTED');

    const [[answer]] = await pool.query(
        `SELECT selected_option_id, is_correct
         FROM attempt_answers
         WHERE attempt_id = ? AND question_id = ?`,
        [start.body.attemptId, question.questionId]
    );
    assert.equal(Number(answer.selected_option_id), question.correctOptionId);
    assert.equal(Number(answer.is_correct), 1);
});

test('invalidated attempt rejects submit and records actor with reason', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const reason = 'Student identity could not be verified';
    const invalidated = await invalidateAttempt(start.body.attemptId, reason);
    assert.equal(invalidated.status, 200, JSON.stringify(invalidated.body));
    assert.equal(invalidated.body.previousStatus, 'in_progress');
    assert.equal(invalidated.body.status, 'invalidated');
    assert.equal(invalidated.body.invalidatedBy, fixture.teacherId);
    assert.equal(invalidated.body.invalidationReason, reason);

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 409, JSON.stringify(submitted.body));
    assert.equal(submitted.body.code, 'ATTEMPT_INVALIDATED');

    const saved = await saveAnswer(
        start.body.attemptId,
        fixture.questions[0],
        fixture.questions[0].correctOptionId
    );
    assert.equal(saved.status, 409, JSON.stringify(saved.body));
    assert.equal(saved.body.code, 'ATTEMPT_INVALIDATED');

    const reviewed = await reviewAttempt(start.body.attemptId);
    assert.equal(reviewed.status, 409, JSON.stringify(reviewed.body));
    assert.equal(reviewed.body.code, 'ATTEMPT_INVALIDATED');

    const [[attempt]] = await pool.query(
        `SELECT status, invalidated_at, invalidated_by, invalidation_reason, submitted_at
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    assert.equal(attempt.status, 'invalidated');
    assert.ok(attempt.invalidated_at);
    assert.equal(Number(attempt.invalidated_by), fixture.teacherId);
    assert.equal(attempt.invalidation_reason, reason);
    assert.equal(attempt.submitted_at, null);
});

test('terminal invalidated attempt rejects a repeated invalidation transition', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const first = await invalidateAttempt(start.body.attemptId, 'First invalidation');
    assert.equal(first.status, 200, JSON.stringify(first.body));

    const second = await invalidateAttempt(start.body.attemptId, 'Attempted overwrite');
    assert.equal(second.status, 409, JSON.stringify(second.body));
    assert.equal(second.body.code, 'INVALID_ATTEMPT_TRANSITION');

    const [[attempt]] = await pool.query(
        `SELECT status, invalidation_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    assert.equal(attempt.status, 'invalidated');
    assert.equal(attempt.invalidation_reason, 'First invalidation');
});

test('concurrent submit and invalidation are serialized by the attempt row lock', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const [submitted, invalidated] = await Promise.all([
        submitAttempt(start.body.attemptId, correctAnswers()),
        invalidateAttempt(start.body.attemptId, 'Concurrent proctor invalidation'),
    ]);

    assert.ok([200, 409].includes(submitted.status), JSON.stringify(submitted.body));
    if (submitted.status === 409) {
        assert.equal(submitted.body.code, 'ATTEMPT_INVALIDATED');
    }
    assert.equal(invalidated.status, 200, JSON.stringify(invalidated.body));

    const [[attempt]] = await pool.query(
        `SELECT status, invalidated_by, invalidation_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    assert.equal(attempt.status, 'invalidated');
    assert.equal(Number(attempt.invalidated_by), fixture.teacherId);
    assert.equal(attempt.invalidation_reason, 'Concurrent proctor invalidation');
});

test('submitted attempt snapshot remains unchanged after every rejected mutation', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const [questionsBefore] = await pool.query(
        `SELECT id, original_question_id, question_text, explanation, points, display_order
         FROM attempt_question_snapshots
         WHERE attempt_id = ?
         ORDER BY id`,
        [start.body.attemptId]
    );
    const [optionsBefore] = await pool.query(
        `SELECT id, attempt_question_snapshot_id, original_option_id, option_text,
                is_correct, display_order
         FROM attempt_option_snapshots
         WHERE attempt_id = ?
         ORDER BY id`,
        [start.body.attemptId]
    );

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));

    const repeated = await submitAttempt(start.body.attemptId, []);
    assert.equal(repeated.status, 200, JSON.stringify(repeated.body));
    const rejectedSave = await saveAnswer(
        start.body.attemptId,
        fixture.questions[0],
        fixture.questions[0].incorrectOptionId
    );
    assert.equal(rejectedSave.status, 409, JSON.stringify(rejectedSave.body));

    const [questionsAfter] = await pool.query(
        `SELECT id, original_question_id, question_text, explanation, points, display_order
         FROM attempt_question_snapshots
         WHERE attempt_id = ?
         ORDER BY id`,
        [start.body.attemptId]
    );
    const [optionsAfter] = await pool.query(
        `SELECT id, attempt_question_snapshot_id, original_option_id, option_text,
                is_correct, display_order
         FROM attempt_option_snapshots
         WHERE attempt_id = ?
         ORDER BY id`,
        [start.body.attemptId]
    );

    assert.deepEqual(questionsAfter, questionsBefore);
    assert.deepEqual(optionsAfter, optionsBefore);
});

test('submit transaction rolls back answer and result changes when persistence fails', async () => {
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const question = fixture.questions[0];
    const initialSave = await saveAnswer(
        start.body.attemptId,
        question,
        question.incorrectOptionId
    );
    assert.equal(initialSave.status, 200, JSON.stringify(initialSave.body));

    const triggerName = `fail_submit_${fixture.suffix}`;
    await pool.query(
        `CREATE OR REPLACE FUNCTION ${triggerName}_fn() RETURNS trigger AS $$
         BEGIN
             IF NEW.id = ${Number(start.body.attemptId)} AND NEW.status = 'submitted' THEN
                 RAISE EXCEPTION 'forced submit rollback';
             END IF;
             RETURN NEW;
         END;
         $$ LANGUAGE plpgsql;
         CREATE TRIGGER "${triggerName}"
         BEFORE UPDATE ON quiz_attempts
         FOR EACH ROW
         EXECUTE FUNCTION ${triggerName}_fn();`
    );

    let response;
    try {
        response = await submitAttempt(start.body.attemptId, correctAnswers());
    } finally {
        await pool.query(`DROP TRIGGER IF EXISTS "${triggerName}" ON quiz_attempts; DROP FUNCTION IF EXISTS ${triggerName}_fn();`);
    }
    assert.equal(response.status, 500, JSON.stringify(response.body));

    const [[attempt]] = await pool.query(
        `SELECT status, score, correct_answers, submitted_at
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [answers] = await pool.query(
        `SELECT question_id, selected_option_id, is_correct
         FROM attempt_answers
         WHERE attempt_id = ?
         ORDER BY question_id`,
        [start.body.attemptId]
    );
    const [[participant]] = await pool.query(
        `SELECT status
         FROM quiz_participants
         WHERE quiz_id = ? AND student_id = ?`,
        [fixture.quizId, fixture.studentId]
    );
    const [[notificationCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM notifications
         WHERE user_id = ? AND type = 'quiz'`,
        [fixture.teacherId]
    );

    assert.equal(attempt.status, 'in_progress');
    assert.equal(attempt.score, null);
    assert.equal(Number(attempt.correct_answers), 0);
    assert.equal(attempt.submitted_at, null);
    assert.equal(answers.length, 1);
    assert.equal(Number(answers[0].question_id), question.questionId);
    assert.equal(Number(answers[0].selected_option_id), question.incorrectOptionId);
    assert.equal(answers[0].is_correct, null);
    assert.equal(participant.status, 'in_progress');
    assert.equal(Number(notificationCount.total), 0);
});

test('server deadline auto-submits only persisted answers and ignores late payload answers', async () => {
    await pool.query('UPDATE quizzes SET duration = 1 WHERE id = ?', [fixture.quizId]);
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const question = fixture.questions[0];
    const saved = await saveAnswer(start.body.attemptId, question, question.correctOptionId);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    await pool.query(
        `UPDATE quiz_attempts
         SET started_at = DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         WHERE id = ?`,
        [start.body.attemptId]
    );

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.autoSubmitted, true);
    assert.equal(submitted.body.submissionReason, 'duration_elapsed');
    assert.equal(submitted.body.score, 50);
    assert.equal(submitted.body.correctAnswers, 1);

    const [[attempt]] = await pool.query(
        `SELECT status, score, correct_answers, result, submitted_at, submission_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [[answer]] = await pool.query(
        `SELECT selected_option_id
         FROM attempt_answers
         WHERE attempt_id = ? AND question_id = ?`,
        [start.body.attemptId, question.questionId]
    );

    const [[session]] = await pool.query(
        `SELECT is_auto_submitted
         FROM exam_sessions
         WHERE attempt_id = ?`,
        [start.body.attemptId]
    );

    assert.equal(attempt.status, 'submitted');
    assert.equal(Number(attempt.score), 50);
    assert.equal(Number(attempt.correct_answers), 1);
    assert.equal(attempt.result, 'failed');
    assert.ok(attempt.submitted_at);
    assert.equal(attempt.submission_reason, 'duration_elapsed');
    assert.equal(Number(answer.selected_option_id), question.correctOptionId);
    assert.equal(Number(session.is_auto_submitted), 1);
});

test('late autosave triggers auto-submit without persisting the late answer', async () => {
    await pool.query('UPDATE quizzes SET duration = 1 WHERE id = ?', [fixture.quizId]);
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const firstQuestion = fixture.questions[0];
    const secondQuestion = fixture.questions[1];
    const saved = await saveAnswer(
        start.body.attemptId,
        firstQuestion,
        firstQuestion.correctOptionId
    );
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    await pool.query(
        `UPDATE quiz_attempts
         SET started_at = DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         WHERE id = ?`,
        [start.body.attemptId]
    );

    const lateSave = await saveAnswer(
        start.body.attemptId,
        secondQuestion,
        secondQuestion.correctOptionId
    );
    assert.equal(lateSave.status, 409, JSON.stringify(lateSave.body));
    assert.equal(lateSave.body.code, 'ATTEMPT_AUTO_SUBMITTED');
    assert.equal(lateSave.body.result.autoSubmitted, true);
    assert.equal(lateSave.body.result.score, 50);

    const [[attempt]] = await pool.query(
        `SELECT status, score, submission_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [start.body.attemptId]
    );
    const [[answerCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM attempt_answers
         WHERE attempt_id = ?`,
        [start.body.attemptId]
    );
    assert.equal(attempt.status, 'submitted');
    assert.equal(Number(attempt.score), 50);
    assert.equal(attempt.submission_reason, 'duration_elapsed');
    assert.equal(Number(answerCount.total), 1);
});

test('start payload exposes an absolute server deadline and a server-issued device token', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.match(started.body.deviceToken, /^[0-9a-f-]{36}$/i);
    assert.ok(Number.isFinite(new Date(started.body.serverNow).getTime()));
    assert.ok(Number.isFinite(new Date(started.body.deadlineAt).getTime()));
    assert.ok(new Date(started.body.deadlineAt) > new Date(started.body.serverNow));
});

test('exam anti-cheat enforcement migration is idempotent', async () => {
    await runDatabaseMigration('migrate_exam_anticheat_enforcement.sql');
    await runDatabaseMigration('migrate_exam_anticheat_enforcement.sql');

    const [[columns]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM information_schema.columns
         WHERE table_schema = DATABASE()
           AND (
                (table_name = 'exam_sessions' AND column_name = 'device_token')
                OR (table_name = 'quiz_settings' AND column_name = 'violation_action')
                OR (table_name = 'auth_sessions' AND column_name = 'previous_token_hash')
           )`
    );
    assert.equal(Number(columns.total), 3);
});

test('heartbeat records a server-computed presence gap in the append-only event log', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    await pool.query(
        `UPDATE attempt_config_snapshots
         SET anti_cheat_enabled = TRUE
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    await pool.query(
        `UPDATE exam_sessions
         SET last_heartbeat_at = DATE_SUB(NOW(3), INTERVAL 75 SECOND)
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );

    const response = await heartbeat(started.body.attemptId, { visibilityState: 'visible' });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.ok(response.body.gapRecordedSeconds >= 74);

    const [[session]] = await pool.query(
        `SELECT presence_gap_seconds, last_heartbeat_at
         FROM exam_sessions
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    const [events] = await pool.query(
        `SELECT event_type, metadata
         FROM exam_session_events
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    assert.ok(Number(session.presence_gap_seconds) >= 74);
    assert.equal(events.length, 1);
    assert.equal(events[0].event_type, 'presence_gap');

    const report = await get(
        `/api/teacher/reports/${fixture.quizId}/security`,
        fixture.teacherToken
    );
    assert.equal(report.status, 200, JSON.stringify(report.body));
    assert.equal(report.body.attempts[0].status, 'in_progress');
    assert.ok(report.body.attempts[0].presenceGapSeconds >= 74);

    const detail = await get(
        `/api/teacher/reports/${fixture.quizId}/security/${started.body.attemptId}/events`,
        fixture.teacherToken
    );
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.events[0].eventType, 'presence_gap');
});

test('concurrent security events are preserved as append-only rows and counters stay atomic', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    await pool.query(
        `UPDATE attempt_config_snapshots
         SET anti_cheat_enabled = TRUE, violation_action = 'warn'
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );

    const [copyEvent, rightClickEvent] = await Promise.all([
        securityEvent(started.body.attemptId, 'copy'),
        securityEvent(started.body.attemptId, 'right_click'),
    ]);
    assert.equal(copyEvent.status, 200, JSON.stringify(copyEvent.body));
    assert.equal(rightClickEvent.status, 200, JSON.stringify(rightClickEvent.body));

    const [[session]] = await pool.query(
        `SELECT copy_count, right_click_count
         FROM exam_sessions
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    const [[eventCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM exam_session_events
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    assert.equal(Number(session.copy_count), 1);
    assert.equal(Number(session.right_click_count), 1);
    assert.equal(Number(eventCount.total), 2);
});

test('auto-submit enforcement triggers exactly when the configured tab threshold is reached', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    await pool.query(
        `UPDATE attempt_config_snapshots
         SET anti_cheat_enabled = TRUE,
             max_tab_switches = 2,
             violation_action = 'auto_submit'
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );

    const beforeThreshold = await securityEvent(started.body.attemptId, 'tab_switch');
    assert.equal(beforeThreshold.status, 200, JSON.stringify(beforeThreshold.body));
    assert.equal(beforeThreshold.body.enforcement, null);

    await pool.query(
        `UPDATE exam_session_events
         SET event_time = DATE_SUB(NOW(3), INTERVAL 2 SECOND)
         WHERE attempt_id = ? AND event_type = 'tab_switch'`,
        [started.body.attemptId]
    );
    const atThreshold = await securityEvent(started.body.attemptId, 'tab_switch');
    assert.equal(atThreshold.status, 200, JSON.stringify(atThreshold.body));
    assert.equal(atThreshold.body.enforcement.action, 'auto_submit');
    assert.equal(atThreshold.body.enforcement.result.submissionReason, 'anticheat_auto_submit');

    const [[attempt]] = await pool.query(
        `SELECT status, submission_reason
         FROM quiz_attempts
         WHERE id = ?`,
        [started.body.attemptId]
    );
    assert.equal(attempt.status, 'submitted');
    assert.equal(attempt.submission_reason, 'anticheat_auto_submit');
});

test('strict device mode rejects a different token but keeps the concurrent-session evidence', async () => {
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    await pool.query(
        `UPDATE attempt_config_snapshots
         SET anti_cheat_enabled = TRUE, violation_action = 'lock'
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );

    const competing = await post(`/api/student-dashboard/quiz/${fixture.quizId}/start`, {
        deviceToken: '00000000-0000-4000-8000-000000000001',
    });
    assert.equal(competing.status, 409, JSON.stringify(competing.body));
    assert.equal(competing.body.code, 'ATTEMPT_ACTIVE_ELSEWHERE');

    const [[session]] = await pool.query(
        `SELECT concurrent_session_count
         FROM exam_sessions
         WHERE attempt_id = ?`,
        [started.body.attemptId]
    );
    const [[eventCount]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM exam_session_events
         WHERE attempt_id = ? AND event_type = 'concurrent_session'`,
        [started.body.attemptId]
    );
    assert.equal(Number(session.concurrent_session_count), 1);
    assert.equal(Number(eventCount.total), 1);
});

test('an invalidated attempt still consumes the configured attempt allowance', async () => {
    await pool.query(
        'UPDATE quiz_settings SET max_attempts = 1 WHERE quiz_id = ?',
        [fixture.quizId]
    );
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const invalidated = await invalidateAttempt(started.body.attemptId, 'Confirmed exam violation');
    assert.equal(invalidated.status, 200, JSON.stringify(invalidated.body));

    latestPrimaryStart = null;
    const retry = await startAttempt();
    assert.equal(retry.status, 403, JSON.stringify(retry.body));
    assert.match(retry.body.message, /(?:dùng hết|dung het) 1 (?:lượt|luot) thi/i);
});

test('submit within the ten-second grace period accepts the final payload and marks the reason', async () => {
    await pool.query('UPDATE quizzes SET duration = 1 WHERE id = ?', [fixture.quizId]);
    const started = await startAttempt();
    assert.equal(started.status, 200, JSON.stringify(started.body));
    await pool.query(
        `UPDATE quiz_attempts
         SET started_at = DATE_SUB(NOW(3), INTERVAL 65 SECOND)
         WHERE id = ?`,
        [started.body.attemptId]
    );

    const submitted = await submitAttempt(started.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.submissionReason, 'grace_period');
    assert.equal(submitted.body.score, 100);
});

test('teacher can persist exam schedule, enforcement action, and a rotating join-code lifecycle', async () => {
    const openAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const closeAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const updated = await patch(
        `/api/teacher/quizzes/${fixture.quizId}`,
        {
            title: `Scheduled Exam ${fixture.suffix}`,
            description: 'Scheduled integration exam',
            category_id: fixture.categoryId,
            difficulty: 'medium',
            duration: 10,
            passing_score: 60,
            status: 'published',
            settings: {
                open_at: openAt,
                close_at: closeAt,
                violation_action: 'auto_submit',
            },
        },
        fixture.teacherToken
    );
    assert.equal(updated.status, 200, JSON.stringify(updated.body));

    const firstCode = await post(
        `/api/teacher/quizzes/${fixture.quizId}/join-code`,
        {
            rotate: true,
            expiresAt: closeAt,
            maxUses: 3,
        },
        fixture.teacherToken
    );
    assert.equal(firstCode.status, 200, JSON.stringify(firstCode.body));
    assert.equal(firstCode.body.joinMaxUses, 3);
    assert.ok(firstCode.body.joinExpiresAt);

    const rotated = await post(
        `/api/teacher/quizzes/${fixture.quizId}/join-code`,
        {
            rotate: true,
            expiresAt: closeAt,
            maxUses: 3,
        },
        fixture.teacherToken
    );
    assert.equal(rotated.status, 200, JSON.stringify(rotated.body));
    assert.notEqual(rotated.body.joinCode, firstCode.body.joinCode);

    const [[settings]] = await pool.query(
        `SELECT open_at, close_at, violation_action
         FROM quiz_settings
         WHERE quiz_id = ?`,
        [fixture.quizId]
    );
    assert.ok(settings.open_at);
    assert.ok(settings.close_at);
    assert.equal(settings.violation_action, 'auto_submit');

    const firstCodeStudent = await createAdditionalStudent(pool, fixture);
    await pool.query(
        'DELETE FROM quiz_participants WHERE quiz_id = ? AND student_id = ?',
        [fixture.quizId, firstCodeStudent.studentId]
    );
    const capacityLimited = await post(
        `/api/teacher/quizzes/${fixture.quizId}/join-code`,
        {
            rotate: false,
            expiresAt: closeAt,
            maxUses: 1,
        },
        fixture.teacherToken
    );
    assert.equal(capacityLimited.status, 200, JSON.stringify(capacityLimited.body));

    const acceptedJoin = await post(
        '/api/student-dashboard/join',
        { code: rotated.body.joinCode },
        firstCodeStudent.token
    );
    assert.equal(acceptedJoin.status, 201, JSON.stringify(acceptedJoin.body));

    const blockedStudent = await createAdditionalStudent(pool, fixture);
    await pool.query(
        'DELETE FROM quiz_participants WHERE quiz_id = ? AND student_id = ?',
        [fixture.quizId, blockedStudent.studentId]
    );
    const rejectedJoin = await post(
        '/api/student-dashboard/join',
        { code: rotated.body.joinCode },
        blockedStudent.token
    );
    assert.equal(rejectedJoin.status, 403, JSON.stringify(rejectedJoin.body));
});

test('balanced exam set assignment distributes fixed exam sets evenly across students (max diff <= 1)', async () => {
    await recreateFixture({ questionCount: 4, optionCount: 4 });
    const qIds = fixture.questions.map((q) => q.questionId);
    const makeSetQuestions = (order) => order.map((id, idx) => ({
        question_id: id,
        order_number: idx + 1,
        score: 1,
    }));
    const rawSets = [
        { set_number: 1, set_code: 'MĐ-01', label: 'Mã đề 01', questions: makeSetQuestions([qIds[0], qIds[1], qIds[2], qIds[3]]) },
        { set_number: 2, set_code: 'MĐ-02', label: 'Mã đề 02', questions: makeSetQuestions([qIds[1], qIds[2], qIds[3], qIds[0]]) },
        { set_number: 3, set_code: 'MĐ-03', label: 'Mã đề 03', questions: makeSetQuestions([qIds[2], qIds[3], qIds[0], qIds[1]]) },
    ];
    await pool.query(
        'UPDATE quizzes SET exam_set_count = ?, exam_sets_json = ? WHERE id = ?',
        [3, JSON.stringify(rawSets), fixture.quizId]
    );

    const students = [{ token: fixture.token, studentId: fixture.studentId }];
    for (let i = 0; i < 5; i += 1) {
        students.push(await createAdditionalStudent(pool, fixture));
    }

    const assignedCodes = [];
    for (const st of students) {
        const startRes = await startAttempt(st.token);
        assert.equal(startRes.status, 200, JSON.stringify(startRes.body));
        const [[cfg]] = await pool.query(
            'SELECT exam_set_code FROM attempt_config_snapshots WHERE attempt_id = ?',
            [startRes.body.attemptId]
        );
        assert.ok(cfg && cfg.exam_set_code, 'Expected exam_set_code on attempt_config_snapshots');
        assignedCodes.push(cfg.exam_set_code);
    }

    const counts = { 'MĐ-01': 0, 'MĐ-02': 0, 'MĐ-03': 0 };
    for (const code of assignedCodes) {
        assert.ok(Object.prototype.hasOwnProperty.call(counts, code), `Unexpected set code: ${code}`);
        counts[code] += 1;
    }

    // 6 students across 3 exam sets -> MUST be exact 2-2-2 (max diff = 0 <= 1)
    assert.deepEqual(counts, { 'MĐ-01': 2, 'MĐ-02': 2, 'MĐ-03': 2 });
});
