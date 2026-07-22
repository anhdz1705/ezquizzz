const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupQuizAttemptFixture,
    createQuizAttemptFixture,
} = require('../helpers/quizAttemptFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createQuizAttemptFixture(pool);
});

afterEach(async () => {
    await cleanupQuizAttemptFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function post(pathname, body) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${fixture.token}`,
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

async function startAttempt() {
    return post(`/api/student-dashboard/quiz/${fixture.quizId}/start`, {});
}

async function saveAnswer(attemptId, question, selectedOptionId, isFlagged = false) {
    return post('/api/student-dashboard/quiz/save-answer', {
        attemptId,
        questionId: question.questionId,
        selectedOptionId,
        isFlagged,
    });
}

async function submitAttempt(attemptId, answers) {
    return post(`/api/student-dashboard/quiz/${fixture.quizId}/submit`, {
        attemptId,
        answers,
    });
}

function correctAnswers() {
    return fixture.questions.map((question) => ({
        questionId: question.questionId,
        selectedOptionId: question.correctOptionId,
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

    assert.equal(attempt.status, 'in_progress');
    assert.equal(Number(attempt.total_questions), 2);
    assert.equal(Number(snapshotCount.total), 2);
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
    assert.deepEqual(resumed.body.savedAnswers, [{
        questionId: question.questionId,
        selectedOptionId: question.correctOptionId,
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
        `SELECT status, score, correct_answers, total_questions, result, submitted_at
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

    const wrongAnswers = fixture.questions.map((question) => ({
        questionId: question.questionId,
        selectedOptionId: question.incorrectOptionId,
    }));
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

test('submit after the server deadline expires the attempt and rejects new answers', async () => {
    await pool.query('UPDATE quizzes SET duration = 1 WHERE id = ?', [fixture.quizId]);
    const start = await startAttempt();
    assert.equal(start.status, 200, JSON.stringify(start.body));

    const question = fixture.questions[0];
    const saved = await saveAnswer(start.body.attemptId, question, question.incorrectOptionId);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    await pool.query(
        `UPDATE quiz_attempts
         SET started_at = DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         WHERE id = ?`,
        [start.body.attemptId]
    );

    const submitted = await submitAttempt(start.body.attemptId, correctAnswers());
    assert.equal(submitted.status, 409, JSON.stringify(submitted.body));
    assert.equal(submitted.body.code, 'ATTEMPT_EXPIRED');

    const [[attempt]] = await pool.query(
        `SELECT status, score, correct_answers, result, submitted_at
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

    assert.equal(attempt.status, 'expired');
    assert.equal(Number(attempt.score), 0);
    assert.equal(Number(attempt.correct_answers), 0);
    assert.equal(attempt.result, 'failed');
    assert.ok(attempt.submitted_at);
    assert.equal(Number(answer.selected_option_id), question.incorrectOptionId);
});
