const assert = require('node:assert/strict');
const {
    after,
    afterEach,
    before,
    beforeEach,
    test,
} = require('node:test');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

// Nội dung đủ dài (>=80 ký tự, câu >=35 ký tự) để bộ sinh cục bộ tách câu được.
const LESSON_CONTENT = [
    'Vòng lặp for trong JavaScript cho phép lặp qua một dãy phần tử với biến đếm được khởi tạo một lần duy nhất.',
    'Câu lệnh break dùng để thoát khỏi vòng lặp ngay lập tức khi điều kiện dừng sớm được thỏa mãn.',
    'Câu lệnh continue bỏ qua phần còn lại của lần lặp hiện tại và chuyển sang lần lặp kế tiếp của vòng lặp.',
    'Vòng lặp while kiểm tra điều kiện trước mỗi lần lặp nên có thể không thực thi lần nào nếu điều kiện sai.',
].join(' ');

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function postGenerate(token, payload) {
    const response = await fetch(`${API_BASE_URL}/api/teacher/ai/generate-questions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
    });
    const body = await response.json();
    return { response, body };
}

test('AI generation returns a clear error when AI service is unavailable', async () => {
    const { response, body } = await postGenerate(fixture.teacherToken, {
        categoryId: fixture.categoryId,
        difficulty: 'easy',
        questionCount: 3,
        content: LESSON_CONTENT,
    });

    assert.equal(response.status, 503);
    assert.equal(body.success, false);
    assert.ok(body.message.includes('GEMINI_API_KEY') || body.message.includes('AI'));
});

test('a teacher cannot generate questions into another teacher category', async () => {
    const { response, body } = await postGenerate(fixture.otherTeacherToken, {
        categoryId: fixture.categoryId,
        difficulty: 'easy',
        questionCount: 2,
        content: LESSON_CONTENT,
    });

    assert.equal(response.status, 403);
    assert.equal(body.message, 'Bạn không có quyền sử dụng danh mục này.');
});
