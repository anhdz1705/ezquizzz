const assert = require('node:assert/strict');
const {
    after,
    before,
    test,
} = require('node:test');
const ExcelJS = require('exceljs');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');
const { createTestPool } = require('../helpers/testDatabase');

const API_BASE_URL = process.env.TEST_API_BASE_URL;
let pool;
let applicationPool;

before(() => {
    assert.ok(API_BASE_URL, 'Run through npm run test:integration.');
    pool = createTestPool();
    applicationPool = require('../../src/infrastructure/database/pool');
});

after(async () => {
    if (pool) await pool.end();
    if (applicationPool) await applicationPool.closeDatabasePool();
});

async function api(pathname, token, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: options.method || 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    let body = text;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        // Non-JSON responses stay as text.
    }
    return { response, body };
}

test('question CRUD and report Excel (.xlsx) export work end to end', async () => {
    const fixture = await createAuthorizationFixture(pool);
    let questionId;
    try {
        const created = await api('/api/teacher/questions', fixture.teacherToken, {
            method: 'POST',
            body: {
                content: 'OPS question before update?',
                course_id: fixture.courseId,
                category_id: fixture.categoryId,
                topic: 'OPS',
                difficulty: 'easy',
                explanation: 'Initial explanation',
                options: [
                    { option_text: 'Correct', is_correct: true },
                    { option_text: 'Incorrect', is_correct: false },
                ],
            },
        });
        assert.equal(created.response.status, 201, JSON.stringify(created.body));

        questionId = created.body.questionId;
        const updated = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken, {
            method: 'PATCH',
            body: {
                content: 'OPS question after update?',
                course_id: fixture.courseId,
                category_id: fixture.categoryId,
                topic: 'Operations',
                difficulty: 'medium',
                explanation: 'Updated explanation',
                options: [
                    { option_text: 'Yes', is_correct: true },
                    { option_text: 'No', is_correct: false },
                ],
            },
        });
        assert.equal(updated.response.status, 200);
        const detail = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken);
        assert.equal(detail.body.data.content, 'OPS question after update?');
        assert.equal(detail.body.data.options.length, 2);

        await pool.query(
            `INSERT INTO quiz_attempts
                (user_id, quiz_id, submitted_at, score, total_questions,
                 correct_answers, time_taken_seconds, status, result)
             VALUES (?, ?, UTC_TIMESTAMP(3), 100, 2, 2, 30, 'submitted', 'passed')`,
            [fixture.studentId, fixture.quizId]
        );

        const reportResponse = await fetch(
            `${API_BASE_URL}/api/teacher/reports/${fixture.quizId}/export`,
            {
                headers: { Authorization: `Bearer ${fixture.teacherToken}` },
            }
        );
        assert.equal(reportResponse.status, 200);
        assert.match(
            reportResponse.headers.get('content-type') || '',
            /spreadsheetml\.sheet/
        );
        assert.match(
            reportResponse.headers.get('content-disposition') || '',
            /attachment;.*\.xlsx/
        );

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(Buffer.from(await reportResponse.arrayBuffer()));
        const sheet = workbook.worksheets[0];
        assert.ok(sheet, 'Expected worksheet in exported quiz report');
        assert.ok(sheet.rowCount >= 4, 'Expected title, summary, header, and student attempt rows');

        const removed = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken, {
            method: 'DELETE',
            body: {},
        });
        assert.equal(removed.response.status, 200);
        const [[archived]] = await pool.query(
            'SELECT status FROM questions WHERE id = ?',
            [questionId]
        );
        assert.equal(archived.status, 'inactive');
    } finally {
        if (questionId) {
            await pool.query('DELETE FROM questions WHERE id = ?', [questionId]);
        }
        await cleanupAuthorizationFixture(pool, fixture);
    }
});
