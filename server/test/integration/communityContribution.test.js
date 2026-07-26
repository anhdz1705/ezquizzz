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

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    // Quality gate cộng đồng yêu cầu tối thiểu 3 câu hỏi hợp lệ.
    fixture = await createAuthorizationFixture(pool, { questionCount: 3 });
});

afterEach(async () => {
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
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

const submitPath = () => `/api/teacher/quizzes/${fixture.quizId}/submit-contribution`;
const withdrawPath = () => `/api/teacher/quizzes/${fixture.quizId}/withdraw-contribution`;

test('teacher submits a quiz for community review (route order regression: PUT not swallowed by /quizzes/:id)', async () => {
    const { response, body } = await call(submitPath(), fixture.teacherToken, {
        method: 'PUT',
        body: JSON.stringify({ submissionNote: 'Đóng góp cho cộng đồng' }),
    });
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.communityStatus, 'pending');
    assert.equal(body.message, 'Đã gửi quiz cho Admin kiểm duyệt.');

    const [rows] = await pool.query(
        'SELECT community_status, quiz_type FROM quizzes WHERE id = ?',
        [fixture.quizId]
    );
    assert.equal(rows[0].community_status, 'pending');
    assert.equal(rows[0].quiz_type, 'practice');
});

test('approve grants the one-time AI credit reward and publishes the quiz', async () => {
    await call(submitPath(), fixture.teacherToken, { method: 'PUT', body: JSON.stringify({}) });

    const { response, body } = await call(
        `/api/admin/community-contributions/${fixture.quizId}/approve`,
        fixture.adminToken,
        { method: 'PUT', body: JSON.stringify({ adminNote: 'Nội dung tốt' }) }
    );
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.rewardGranted, true);
    assert.ok(body.rewardCredits > 0);

    const [quizRows] = await pool.query(
        `SELECT community_status, access_type, status, community_reward_credits
         FROM quizzes WHERE id = ?`,
        [fixture.quizId]
    );
    assert.equal(quizRows[0].community_status, 'approved');
    assert.equal(quizRows[0].access_type, 'public');
    assert.equal(quizRows[0].status, 'published');
    assert.equal(Number(quizRows[0].community_reward_credits), body.rewardCredits);

    // Giao dịch thưởng credits phải được ghi (bảng billing có trong CI từ ARCH-005).
    const [txRows] = await pool.query(
        `SELECT amount FROM ai_credit_transactions
         WHERE user_id = ? AND reference_type = 'community_quiz_approval' AND reference_id = ?`,
        [fixture.teacherId, fixture.quizId]
    );
    assert.equal(txRows.length, 1);
    assert.equal(Number(txRows[0].amount), body.rewardCredits);
});

test('re-approving an already approved quiz is rejected with 409', async () => {
    await call(submitPath(), fixture.teacherToken, { method: 'PUT', body: JSON.stringify({}) });
    await call(`/api/admin/community-contributions/${fixture.quizId}/approve`, fixture.adminToken, {
        method: 'PUT', body: JSON.stringify({}),
    });

    const { response, body } = await call(
        `/api/admin/community-contributions/${fixture.quizId}/approve`,
        fixture.adminToken,
        { method: 'PUT', body: JSON.stringify({}) }
    );
    assert.equal(response.status, 409);
    assert.equal(body.message, 'Chỉ có thể duyệt quiz đang chờ kiểm duyệt.');
});

test('reject requires a reason and notifies the teacher verbatim', async () => {
    await call(submitPath(), fixture.teacherToken, { method: 'PUT', body: JSON.stringify({}) });

    const missing = await call(`/api/admin/community-contributions/${fixture.quizId}/reject`, fixture.adminToken, {
        method: 'PUT', body: JSON.stringify({}),
    });
    assert.equal(missing.response.status, 400);
    assert.equal(missing.body.message, 'Vui lòng nhập lý do từ chối.');

    const { response, body } = await call(`/api/admin/community-contributions/${fixture.quizId}/reject`, fixture.adminToken, {
        method: 'PUT', body: JSON.stringify({ adminNote: 'Cần bổ sung giải thích' }),
    });
    assert.equal(response.status, 200);
    assert.equal(body.message, 'Đã từ chối quiz và gửi lý do cho Giảng viên.');

    const [notifications] = await pool.query(
        `SELECT title FROM notifications WHERE user_id = ? AND title = 'Quiz cộng đồng cần chỉnh sửa'`,
        [fixture.teacherId]
    );
    assert.equal(notifications.length, 1);
});

test('withdraw pulls the quiz out of the community flow', async () => {
    await call(submitPath(), fixture.teacherToken, { method: 'PUT', body: JSON.stringify({}) });

    const { response, body } = await call(withdrawPath(), fixture.teacherToken, { method: 'PUT' });
    assert.equal(response.status, 200);
    assert.equal(body.communityStatus, 'withdrawn');

    const again = await call(withdrawPath(), fixture.teacherToken, { method: 'PUT' });
    assert.equal(again.response.status, 400);
    assert.equal(again.body.message, 'Quiz này chưa được gửi đóng góp.');
});

test('teacher contribution list reports stats and reward config', async () => {
    const { response, body } = await call('/api/teacher/community-contributions', fixture.teacherToken);
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data));
    assert.ok(body.minimumQuestions >= 1);
    assert.ok(body.approvalRewardCredits > 0);
});
