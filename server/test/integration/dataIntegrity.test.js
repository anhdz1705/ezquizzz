const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const {
    createTestPool,
    runDatabaseMigration,
} = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');
const subscriptionService = require('../../src/modules/subscriptions/subscriptions.service');
const creditReservations = require('../../src/modules/subscriptions/creditReservations.service');
const serviceDb = require('../../src/infrastructure/database/pool');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL);
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool, { questionCount: 3 });
});

afterEach(async () => {
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    await serviceDb.end();
    if (pool) await pool.end();
});

async function call(pathname, token, options = {}) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        ...options,
    });
    return { response, body: await response.json() };
}

test('quiz attempts prevent hard delete and preserve the archive path', async () => {
    const deleted = await call(
        `/api/teacher/quizzes/${fixture.quizId}`,
        fixture.teacherToken,
        { method: 'DELETE' }
    );
    assert.equal(deleted.response.status, 409);
    assert.equal(deleted.body.code, 'QUIZ_HAS_ATTEMPTS');

    const archived = await call(
        `/api/teacher/quizzes/${fixture.quizId}`,
        fixture.teacherToken,
        { method: 'PATCH', body: JSON.stringify({ status: 'archived' }) }
    );
    assert.equal(archived.response.status, 200);

    const [[quiz]] = await pool.query('SELECT status FROM quizzes WHERE id = ?', [fixture.quizId]);
    assert.equal(quiz.status, 'archived');
});

test('teacher can fetch full quiz detail including outcome metadata', async () => {
    const detail = await call(
        `/api/teacher/quizzes/${fixture.quizId}`,
        fixture.teacherToken
    );
    assert.equal(detail.response.status, 200);
    assert.equal(detail.body.success, true);
    assert.equal(detail.body.data.id, fixture.quizId);
    assert.ok(Array.isArray(detail.body.data.questions));
});

test('new attempt snapshots omit inactive questions', async () => {
    await pool.query(
        "UPDATE questions SET status = 'inactive' WHERE id = ?",
        [fixture.questions[0].questionId]
    );

    const started = await call(
        `/api/student-dashboard/quiz/${fixture.quizId}/start`,
        fixture.token,
        { method: 'POST', body: JSON.stringify({}) }
    );
    assert.equal(started.response.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.questions.length, 2);
    assert.ok(started.body.questions.every(
        (question) => Number(question.originalQuestionId) !== fixture.questions[0].questionId
    ));
});

test('question-set changes create versions and reports paginate at 100 rows', async () => {
    const reversedIds = fixture.questions.map((question) => question.questionId).reverse();
    const updatePath = `/api/teacher/quizzes/${fixture.quizId}/questions`;
    const changed = await call(updatePath, fixture.teacherToken, {
        method: 'PUT',
        body: JSON.stringify({ questionIds: reversedIds }),
    });
    assert.equal(changed.response.status, 200);

    const [[afterChange]] = await pool.query(
        'SELECT content_version FROM quizzes WHERE id = ?',
        [fixture.quizId]
    );
    assert.equal(Number(afterChange.content_version), 2);

    await call(updatePath, fixture.teacherToken, {
        method: 'PUT',
        body: JSON.stringify({ questionIds: reversedIds }),
    });
    const [[afterNoop]] = await pool.query(
        'SELECT content_version FROM quizzes WHERE id = ?',
        [fixture.quizId]
    );
    assert.equal(Number(afterNoop.content_version), 2, 'same ordered set must not create a version');

    const question = fixture.questions[0];
    const editedQuestion = await call(
        `/api/teacher/questions/${question.questionId}`,
        fixture.teacherToken,
        {
            method: 'PATCH',
            body: JSON.stringify({
                content: 'Revised question content for version tracking',
                category_id: fixture.categoryId,
                difficulty: 'medium',
                explanation: 'Revised explanation',
                options: [
                    { option_text: 'Correct revised option', is_correct: true },
                    { option_text: 'Incorrect revised option', is_correct: false },
                ],
            }),
        }
    );
    assert.equal(editedQuestion.response.status, 200);
    const [[afterQuestionEdit]] = await pool.query(
        'SELECT content_version FROM quizzes WHERE id = ?',
        [fixture.quizId]
    );
    assert.equal(Number(afterQuestionEdit.content_version), 3);

    await pool.query(
        `UPDATE quiz_attempts
         SET status = 'submitted', submitted_at = NOW(), quiz_version = 1
         WHERE id = ?`,
        [fixture.otherStudentAttemptId]
    );
    const rows = Array.from({ length: 101 }, () => [
        fixture.studentId,
        fixture.quizId,
        3,
        'submitted',
        new Date(),
    ]);
    await pool.query(
        `INSERT INTO quiz_attempts
            (user_id, quiz_id, quiz_version, status, submitted_at)
         VALUES ?`,
        [rows]
    );

    const report = await call(
        `/api/teacher/reports/${fixture.quizId}/attempts?limit=500`,
        fixture.teacherToken
    );
    assert.equal(report.response.status, 200);
    assert.equal(report.body.data.length, 100);
    assert.equal(report.body.pagination.limit, 100);
    assert.equal(report.body.pagination.total, 102);
    assert.deepEqual(
        report.body.versions.map((item) => [item.version, item.attemptCount]),
        [[3, 101], [1, 1]]
    );
});

test('monthly quota reset preserves bonus once and reservations refund unused credits', async () => {
    await subscriptionService.ensureTeacherHasSubscription(fixture.teacherId);
    const [planRows] = await pool.query(
        `SELECT p.id, p.ai_credits_per_month
         FROM user_subscriptions us
         JOIN subscription_plans p ON p.id = us.plan_id
         WHERE us.user_id = ?`,
        [fixture.teacherId]
    );
    const plan = planRows[0];

    await pool.query(
        `UPDATE ai_credit_balances
         SET bonus_credits = 4, monthly_remaining_credits = 2,
             remaining_credits = 6, used_credits = ?
         WHERE user_id = ?`,
        [Math.max(Number(plan.ai_credits_per_month) - 2, 0), fixture.teacherId]
    );
    await subscriptionService.grantMonthlyCredits(fixture.teacherId, plan.id);
    await subscriptionService.grantMonthlyCredits(fixture.teacherId, plan.id);

    const [[resetBalance]] = await pool.query(
        `SELECT monthly_remaining_credits, bonus_credits, remaining_credits
         FROM ai_credit_balances WHERE user_id = ?`,
        [fixture.teacherId]
    );
    assert.equal(Number(resetBalance.bonus_credits), 4);
    assert.equal(
        Number(resetBalance.remaining_credits),
        Number(plan.ai_credits_per_month) + 4
    );

    await pool.query(
        `UPDATE ai_credit_balances
         SET monthly_remaining_credits = 2, bonus_credits = 4,
             remaining_credits = 6, used_credits = 0
         WHERE user_id = ?`,
        [fixture.teacherId]
    );
    const reservation = await creditReservations.reserveAiCredits(fixture.teacherId, 5);
    const settled = await creditReservations.settleAiCreditReservation(
        fixture.teacherId,
        reservation.reservationToken,
        3
    );
    assert.equal(settled.used, 3);
    assert.equal(settled.refunded, 2);

    const [[settledBalance]] = await pool.query(
        `SELECT monthly_remaining_credits, bonus_credits, remaining_credits, used_credits
         FROM ai_credit_balances WHERE user_id = ?`,
        [fixture.teacherId]
    );
    assert.deepEqual(
        [
            Number(settledBalance.monthly_remaining_credits),
            Number(settledBalance.bonus_credits),
            Number(settledBalance.remaining_credits),
            Number(settledBalance.used_credits),
        ],
        [0, 3, 3, 3]
    );
});

test('DATA migration is idempotent and enforces credit and quiz-attempt constraints', async () => {
    await runDatabaseMigration('migrate_data_lifecycle_integrity.sql');
    await runDatabaseMigration('migrate_data_lifecycle_integrity.sql');

    const [constraintRows] = await pool.query(
        `SELECT CONSTRAINT_NAME AS constraint_name
         FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE()
           AND constraint_name IN (
               'fk_quiz_attempts_quiz',
               'chk_ai_credit_remaining_nonnegative',
               'chk_ai_credit_bonus_nonnegative'
           )`
    );
    assert.deepEqual(
        new Set(constraintRows.map((row) => row.constraint_name)),
        new Set([
            'fk_quiz_attempts_quiz',
            'chk_ai_credit_remaining_nonnegative',
            'chk_ai_credit_bonus_nonnegative',
        ])
    );
});
