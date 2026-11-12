const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const ExcelJS = require('exceljs');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');
const {
    callApi: call,
    cleanupFeatRecords,
    verifyAdminTotpFlow,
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

    // Proctor extends time (+10 minutes) for the active student attempt
    const extendRes = await call(
        `/api/teacher/reports/${fixture.quizId}/attempts/${started.body.attemptId}/proctor-action`,
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                action: 'extend_time',
                extraMinutes: 10,
                reason: 'Cộng bù thời gian do mất kết nối mạng phòng máy',
            }),
        }
    );
    assert.equal(extendRes.response.status, 200, JSON.stringify(extendRes.body));
    assert.equal(extendRes.body.action, 'extend_time');
    assert.equal(extendRes.body.extraMinutes, 10);

    // Proctor unlocks/resets anti-cheat counters and device token for the attempt
    const unlockRes = await call(
        `/api/teacher/reports/${fixture.quizId}/attempts/${started.body.attemptId}/proctor-action`,
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                action: 'unlock_resume',
                reason: 'Đặt lại khóa thiết bị khi sinh viên đổi máy tính',
            }),
        }
    );
    assert.equal(unlockRes.response.status, 200, JSON.stringify(unlockRes.body));
    assert.equal(unlockRes.body.status, 'in_progress');

    // Proctor issues a 6-digit One-time Exam Bypass Code directly from the Live Proctor Console
    const proctorBypassRes = await call(
        `/api/teacher/reports/${fixture.quizId}/attempts/${started.body.attemptId}/proctor-action`,
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                action: 'issue_bypass_code',
                reason: 'Hỗ trợ sinh viên đăng nhập trên máy tính dự phòng',
            }),
        }
    );
    assert.equal(proctorBypassRes.response.status, 200, JSON.stringify(proctorBypassRes.body));
    assert.match(proctorBypassRes.body.student.bypassCode, /^\d{6}$/);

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
    assert.equal(reviewAnswer.body.explanation, 'Explanation 2');
});

test('quiz blueprint selects an isolated random set with configured points', async () => {
    await pool.query(
        'UPDATE questions SET topic = ? WHERE id IN (?)',
        ['matrix-topic', fixture.questions.map((question) => question.questionId)]
    );

    const availNew = await call(
        '/api/teacher/quizzes/blueprint/availability',
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                courseId: fixture.courseId,
                categoryId: fixture.categoryId,
                blueprintRules: [{
                    topic: 'matrix-topic',
                    difficulty: 'easy',
                    questionCount: 1,
                    points: 2.5,
                }],
            }),
        }
    );
    assert.equal(availNew.response.status, 200, JSON.stringify(availNew.body));
    assert.equal(availNew.body.success, true);
    assert.ok(Array.isArray(availNew.body.data));
    assert.equal(availNew.body.data[0].isSufficient, true);

    const sampleNew = await call(
        '/api/teacher/quizzes/blueprint/sample-preview',
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                courseId: fixture.courseId,
                categoryId: fixture.categoryId,
                blueprintRules: [{
                    topic: 'matrix-topic',
                    difficulty: 'easy',
                    questionCount: 1,
                    points: 2.5,
                }],
            }),
        }
    );
    assert.equal(sampleNew.response.status, 200, JSON.stringify(sampleNew.body));
    assert.equal(sampleNew.body.success, true);
    assert.ok(Array.isArray(sampleNew.body.data.questions));
    assert.equal(sampleNew.body.data.questions.length, 1);

    const sampleLegacy = await call(
        '/api/teacher/quizzes/blueprint/sample-preview',
        fixture.teacherToken,
        {
            method: 'POST',
            body: JSON.stringify({
                category_id: fixture.categoryId,
                rules: [{
                    topic: 'matrix-topic',
                    difficulty: 'easy',
                    count: 1,
                    target_score: 2.5,
                }],
            }),
        }
    );
    assert.equal(sampleLegacy.response.status, 200, JSON.stringify(sampleLegacy.body));
    assert.equal(sampleLegacy.body.success, true);
    assert.equal(sampleLegacy.body.data.questions.length, 1);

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

async function buildExcelBuffer(rows) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Danh sách câu hỏi');
    for (const row of rows) {
        sheet.addRow(row);
    }
    const raw = await workbook.xlsx.writeBuffer();
    return Buffer.from(raw);
}

test('fill-blank CRUD and Excel (.xlsx) import are validated and transactional', async () => {
    const created = await call('/api/teacher/questions', fixture.teacherToken, {
        method: 'POST',
        body: JSON.stringify({
            content: 'Điền tên giao thức web bảo mật',
            course_id: fixture.courseId,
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
                course_id: fixture.courseId,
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

    const templateRes = await fetch(`${API_BASE_URL}/api/teacher/questions/import-template`, {
        headers: { Authorization: `Bearer ${fixture.teacherToken}` },
    });
    assert.equal(templateRes.status, 200);
    assert.match(templateRes.headers.get('content-type') || '', /spreadsheetml\.sheet/);
    const templateWorkbook = new ExcelJS.Workbook();
    await templateWorkbook.xlsx.load(Buffer.from(await templateRes.arrayBuffer()));
    assert.ok(templateWorkbook.worksheets.length >= 2);

    const [[beforeInvalid]] = await pool.query(
        'SELECT COUNT(*) AS total FROM questions WHERE created_by = ?',
        [fixture.teacherId]
    );

    const invalidBuffer = await buildExcelBuffer([
        ['content', 'difficulty', 'question_type', 'option_A', 'option_B', 'correct'],
        ['Excel valid row', 'easy', 'single_choice', 'Yes', 'No', 'A'],
        ['Excel invalid row', 'medium', 'multiple_choice', 'One', 'Two', 'A'],
    ]);
    const invalidRes = await fetch(
        `${API_BASE_URL}/api/teacher/questions/import-excel?course_id=${fixture.courseId}`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${fixture.teacherToken}`,
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            },
            body: invalidBuffer,
        }
    );
    assert.equal(invalidRes.status, 400);
    const [[afterInvalid]] = await pool.query(
        'SELECT COUNT(*) AS total FROM questions WHERE created_by = ?',
        [fixture.teacherId]
    );
    assert.equal(Number(afterInvalid.total), Number(beforeInvalid.total));

    const validBuffer = await buildExcelBuffer([
        ['content', 'difficulty', 'question_type', 'option_A', 'option_B', 'correct'],
        ['Excel valid MC question', 'easy', 'single_choice', 'TCP', 'UDP', 'A'],
        ['Excel valid fill question', 'medium', 'fill_blank', 'TLS 1.3', '', 'A'],
    ]);
    const validRes = await fetch(
        `${API_BASE_URL}/api/teacher/questions/import-excel?course_id=${fixture.courseId}`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${fixture.teacherToken}`,
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            },
            body: validBuffer,
        }
    );
    const validBody = await validRes.json();
    assert.equal(validRes.status, 201, JSON.stringify(validBody));
    assert.equal(validBody.createdCount, 2);

    const [[afterValid]] = await pool.query(
        'SELECT COUNT(*) AS total FROM questions WHERE created_by = ?',
        [fixture.teacherId]
    );
    assert.equal(Number(afterValid.total), Number(beforeInvalid.total) + 2);
});

test('admin TOTP gates login and users can revoke other sessions', async () => {
    await verifyAdminTotpFlow(pool, fixture);
});
