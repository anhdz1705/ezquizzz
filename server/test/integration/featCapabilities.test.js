const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const bcrypt = require('bcryptjs');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');
const {
    callApi: call,
    cleanupFeatRecords,
    createTotp: totp,
} = require('../helpers/featCapabilities');
const { evaluateQuestion } = require('../../src/modules/smart-review/smartReview.service');
const API_BASE_URL = process.env.TEST_API_BASE_URL;
let pool;
let fixture;
before(() => {
    assert.ok(API_BASE_URL);
    pool = createTestPool();
});
beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool, { questionCount: 2 });
});
afterEach(async () => {
    if (fixture) {
        await cleanupFeatRecords(pool, fixture);
        await cleanupAuthorizationFixture(pool, fixture);
    }
    fixture = null;
});
after(async () => {
    if (pool) await pool.end();
});
test('new question types evaluate exact answer sets and normalized fill text', () => {
    const options = [
        { id: 1, option_text: 'Alpha', is_correct: true },
        { id: 2, option_text: 'Beta', is_correct: true },
        { id: 3, option_text: 'Gamma', is_correct: false },
    ];
    assert.deepEqual(
        evaluateQuestion('multiple_choice', options, { selectedOptionIds: [2, 1] }),
        { answered: true, correct: true }
    );
    assert.equal(
        evaluateQuestion('multiple_choice', options, { selectedOptionIds: [1] }).correct,
        false
    );
    assert.equal(
        evaluateQuestion('multiple_choice', options, { selectedOptionIds: [1, 2, 3] }).correct,
        false
    );
    assert.deepEqual(
        evaluateQuestion('fill_blank', options, { textAnswer: '  ALPHA  ' }),
        { answered: true, correct: true }
    );
});
test('weighted scoring, negative marking, monitor, item analysis and smart review work together', async () => {
    const questionIds = fixture.questions.map((question) => question.questionId);
    const settings = await call(`/api/teacher/quizzes/${fixture.quizId}`, fixture.teacherToken, {
        method: 'PATCH',
        body: JSON.stringify({
            settings: {
                scoring_policy: 'weighted_percent',
                negative_marking_rate: 0.25,
            },
        }),
    });
    assert.equal(settings.response.status, 200, JSON.stringify(settings.body));

    const questionSet = await call(
        `/api/teacher/quizzes/${fixture.quizId}/questions`,
        fixture.teacherToken,
        {
            method: 'PUT',
            body: JSON.stringify({
                questionIds,
                questions: [
                    { id: questionIds[0], score: 3 },
                    { id: questionIds[1], score: 1 },
                ],
                blueprintRules: [],
            }),
        }
    );
    assert.equal(questionSet.response.status, 200, JSON.stringify(questionSet.body));

    const started = await call(
        `/api/student-dashboard/quiz/${fixture.quizId}/start`,
        fixture.token,
        { method: 'POST', body: '{}' }
    );
    assert.equal(started.response.status, 200, JSON.stringify(started.body));

    const monitor = await call(
        `/api/teacher/reports/${fixture.quizId}/monitor`,
        fixture.teacherToken
    );
    assert.equal(monitor.response.status, 200);
    assert.ok(monitor.body.activeCount >= 1);
    assert.ok(monitor.body.students.some(
        (student) => Number(student.studentId) === fixture.studentId
    ));

    const first = started.body.questions[0];
    const second = started.body.questions[1];
    const submitted = await call(
        `/api/student-dashboard/quiz/${fixture.quizId}/submit`,
        fixture.token,
        {
            method: 'POST',
            body: JSON.stringify({
                attemptId: started.body.attemptId,
                answers: [
                    { questionId: first.id, selectedOptionId: first.options[0].id },
                    { questionId: second.id, selectedOptionId: second.options[1].id },
                ],
            }),
        }
    );
    assert.equal(submitted.response.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.score, 68.75);

    const analysis = await call(
        `/api/teacher/reports/${fixture.quizId}/item-analysis`,
        fixture.teacherToken
    );
    assert.equal(analysis.response.status, 200);
    assert.equal(analysis.body.data.length, 2);

    const due = await call('/api/student-dashboard/smart-review', fixture.token);
    assert.equal(due.response.status, 200);
    assert.equal(due.body.dueCount, 1);
    const reviewAnswer = await call(
        `/api/student-dashboard/smart-review/${due.body.data[0].id}/answer`,
        fixture.token,
        {
            method: 'POST',
            body: JSON.stringify({ selectedOptionId: fixture.questions[1].correctOptionId }),
        }
    );
    assert.equal(reviewAnswer.response.status, 200);
    assert.equal(reviewAnswer.body.correct, true);
});

test('quiz blueprint selects an isolated random set with configured points', async () => {
    await pool.query(
        'UPDATE questions SET topic = ? WHERE id IN (?)',
        ['matrix-topic', fixture.questions.map((question) => question.questionId)]
    );
    const configured = await call(
        `/api/teacher/quizzes/${fixture.quizId}/questions`,
        fixture.teacherToken,
        {
            method: 'PUT',
            body: JSON.stringify({
                questionIds: [],
                questions: [],
                blueprintRules: [{
                    topic: 'matrix-topic',
                    difficulty: 'easy',
                    questionCount: 1,
                    points: 2.5,
                }],
            }),
        }
    );
    assert.equal(configured.response.status, 200, JSON.stringify(configured.body));

    const started = await call(
        `/api/student-dashboard/quiz/${fixture.quizId}/start`,
        fixture.token,
        { method: 'POST', body: '{}' }
    );
    assert.equal(started.response.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.questions.length, 1);
    const [[snapshot]] = await pool.query(
        'SELECT points FROM attempt_question_snapshots WHERE attempt_id = ?',
        [started.body.attemptId]
    );
    assert.equal(Number(snapshot.points), 2.5);
});

test('fill-blank CRUD and CSV import are validated and transactional', async () => {
    const created = await call('/api/teacher/questions', fixture.teacherToken, {
        method: 'POST',
        body: JSON.stringify({
            content: 'Điền tên giao thức web bảo mật',
            category_id: fixture.categoryId,
            difficulty: 'easy',
            question_type: 'fill_blank',
            options: [{ option_text: 'HTTPS', is_correct: true }],
        }),
    });
    assert.equal(created.response.status, 201, JSON.stringify(created.body));

    const updated = await call(
        `/api/teacher/questions/${created.body.questionId}`,
        fixture.teacherToken,
        {
            method: 'PATCH',
            body: JSON.stringify({
                content: 'Điền tên giao thức web bảo mật',
                category_id: fixture.categoryId,
                difficulty: 'easy',
                question_type: 'fill_blank',
                options: [{ option_text: 'Hypertext Transfer Protocol Secure', is_correct: true }],
            }),
        }
    );
    assert.equal(updated.response.status, 200, JSON.stringify(updated.body));
    const [updatedOptions] = await pool.query(
        'SELECT option_text FROM question_options WHERE question_id = ?',
        [created.body.questionId]
    );
    assert.deepEqual(updatedOptions.map((row) => row.option_text), [
        'Hypertext Transfer Protocol Secure',
    ]);

    const [[beforeInvalid]] = await pool.query(
        'SELECT COUNT(*) AS total FROM questions WHERE created_by = ?',
        [fixture.teacherId]
    );
    const invalidCsv = [
        'content,category_id,difficulty,question_type,option_A,option_B,correct',
        `CSV valid row,${fixture.categoryId},easy,single_choice,Yes,No,A`,
        `CSV invalid row,${fixture.categoryId},medium,multiple_choice,One,Two,A`,
    ].join('\n');
    const imported = await call('/api/teacher/questions/import-csv', fixture.teacherToken, {
        method: 'POST',
        headers: { 'Content-Type': 'text/csv' },
        body: invalidCsv,
    });
    assert.equal(imported.response.status, 400);
    const [[afterInvalid]] = await pool.query(
        'SELECT COUNT(*) AS total FROM questions WHERE created_by = ?',
        [fixture.teacherId]
    );
    assert.equal(Number(afterInvalid.total), Number(beforeInvalid.total));
});

test('admin TOTP gates login and users can revoke other sessions', async () => {
    const password = 'StrongAdminPassword123!';
    await pool.query(
        'UPDATE users SET password = ? WHERE id = ?',
        [await bcrypt.hash(password, 10), fixture.adminId]
    );
    const setup = await call('/api/auth/2fa/setup', fixture.adminToken, {
        method: 'POST',
        body: '{}',
    });
    assert.equal(setup.response.status, 200, JSON.stringify(setup.body));

    const enabled = await call('/api/auth/2fa/enable', fixture.adminToken, {
        method: 'POST',
        body: JSON.stringify({ code: totp(setup.body.secret) }),
    });
    assert.equal(enabled.response.status, 200, JSON.stringify(enabled.body));

    const login = await call('/api/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({
            email: `admin-${fixture.authorizationSuffix}@authorization.test`,
            password,
            role: 'admin',
        }),
    });
    assert.equal(login.response.status, 202, JSON.stringify(login.body));
    assert.equal(login.body.requiresTwoFactor, true);

    const verified = await call('/api/auth/2fa/verify-login', null, {
        method: 'POST',
        body: JSON.stringify({
            challengeToken: login.body.challengeToken,
            code: totp(setup.body.secret, 1),
        }),
    });
    assert.equal(verified.response.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.user.role, 'admin');

    const extraSessionId = crypto.randomUUID();
    await pool.query(
        `INSERT INTO auth_sessions
            (id, user_id, refresh_token_hash, token_version, expires_at)
         VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
        [extraSessionId, fixture.studentId, crypto.randomBytes(32).toString('hex')]
    );
    const sessions = await call('/api/auth/sessions', fixture.token);
    assert.equal(sessions.response.status, 200);
    assert.equal(sessions.body.data.length, 2);
    const revoked = await call('/api/auth/sessions/others', fixture.token, {
        method: 'DELETE',
        body: '{}',
    });
    assert.equal(revoked.response.status, 200);
    assert.equal(revoked.body.revokedCount, 1);
});
