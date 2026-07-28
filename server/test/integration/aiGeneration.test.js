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

// DATA-5.1: bộ sinh cục bộ là lưới an toàn để buổi demo không đứng khi Gemini
// lỗi — nó chỉ cắt câu từ chính văn bản đầu vào rồi ghép phương án nhiễu cố
// định. Trước đây nó vẫn trừ đủ AI Credits mà giảng viên mua bằng tiền thật.
test('AI generation falls back to the local draft generator WITHOUT consuming credits', async () => {
    const { response, body } = await postGenerate(fixture.teacherToken, {
        categoryId: fixture.categoryId,
        difficulty: 'easy',
        questionCount: 3,
        content: LESSON_CONTENT,
    });

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.provider, 'local-draft', 'without AI_PROVIDER config the local generator must answer');
    assert.ok(Array.isArray(body.questions) && body.questions.length > 0, 'draft questions are returned');
    for (const question of body.questions) {
        assert.equal(question.options.length, 4, 'every draft has exactly 4 options');
        assert.equal(
            question.options.filter((option) => option.isCorrect === true).length,
            1,
            'every draft has exactly 1 correct option'
        );
    }
    assert.equal(body.aiGenerated, false, 'bản nháp cục bộ không được coi là do AI sinh');
    assert.equal(body.creditCharged, false, 'phải nói rõ cho giảng viên là không bị trừ credits');
    assert.equal(body.creditUsage.used, 0, 'bộ sinh cục bộ không tiêu thụ credits');
    assert.match(body.message, /KHÔNG trừ AI Credits/, 'thông báo phải nêu rõ điều này');
    assert.equal(body.subscription.planCode, 'free', 'teacher is auto-provisioned on the free plan');

    const [creditRows] = await pool.query(
        `SELECT id FROM ai_credit_transactions
         WHERE user_id = ? AND reference_type = 'ai_question_generation'`,
        [fixture.teacherId]
    );
    assert.equal(creditRows.length, 0, 'không ghi giao dịch trừ credits nào');

    const [reservationRows] = await pool.query(
        `SELECT status FROM ai_credit_reservations
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 1`,
        [fixture.teacherId]
    );
    assert.equal(reservationRows[0]?.status, 'refunded', 'fallback phải hoàn giữ chỗ credits');

    // Số dư phải nguyên vẹn so với hạn mức của gói.
    const [balanceRows] = await pool.query(
        'SELECT remaining_credits, used_credits FROM ai_credit_balances WHERE user_id = ? LIMIT 1',
        [fixture.teacherId]
    );
    assert.equal(Number(balanceRows[0].used_credits), 0, 'số credits đã dùng vẫn là 0');
});

test('requesting more questions than the per-request plan limit returns the credit error contract', async () => {
    const [planRows] = await pool.query(
        "SELECT max_ai_questions_per_request FROM subscription_plans WHERE code = 'free' LIMIT 1"
    );
    const perRequestLimit = Number(planRows[0].max_ai_questions_per_request);
    assert.ok(perRequestLimit >= 1, 'free plan must define a per-request limit');

    const { response, body } = await postGenerate(fixture.teacherToken, {
        categoryId: fixture.categoryId,
        difficulty: 'medium',
        questionCount: perRequestLimit + 1,
        content: LESSON_CONTENT,
    });

    assert.ok(response.status >= 400 && response.status < 500, 'limit violations are a client error');
    assert.equal(body.success, false);
    assert.equal(body.code, 'AI_CREDIT_LIMIT_EXCEEDED');
    assert.ok(body.subscription, 'the error payload carries the subscription snapshot');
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
