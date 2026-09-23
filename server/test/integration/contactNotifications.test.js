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
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    if (fixture) {
        await pool.query(
            "DELETE FROM contact_messages WHERE email LIKE '%@contact.test'"
        );
    }
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function postContact(body) {
    const response = await fetch(`${API_BASE_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return { response, body: await response.json() };
}

async function getJson(pathname, token, options = {}) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        ...options,
    });
    return { response, body: await response.json() };
}

const VALID_CONTACT = {
    full_name: 'Nguyễn Văn Liên Hệ',
    email: 'lien.he@contact.test',
    subject: 'Cần hỗ trợ về bài thi',
    message: 'Nội dung yêu cầu hỗ trợ dài hơn mười ký tự.',
};

test('public contact submission persists the message and notifies admins', async () => {
    const { response, body } = await postContact(VALID_CONTACT);
    assert.equal(response.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.message, 'Cảm ơn bạn đã liên hệ. EzQuizzz đã ghi nhận thông tin và sẽ phản hồi sớm.');
    assert.ok(body.contactId, 'contactId is returned');

    const [rows] = await pool.query(
        'SELECT full_name, email, subject FROM contact_messages WHERE id = ?',
        [body.contactId]
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].full_name, VALID_CONTACT.full_name);

    // Admin của fixture phải nhận được notification hệ thống (giữ nguyên title cũ).
    const [notifications] = await pool.query(
        "SELECT title, type FROM notifications WHERE user_id = ? AND title = 'Tin nhắn liên hệ mới'",
        [fixture.adminId]
    );
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].type, 'system');
});

test('contact validation rejects missing fields, bad email and short message verbatim', async () => {
    const missing = await postContact({ email: VALID_CONTACT.email });
    assert.equal(missing.response.status, 400);
    assert.equal(missing.body.message, 'Vui lòng nhập họ tên, email, chủ đề và nội dung cần hỗ trợ.');

    const badEmail = await postContact({ ...VALID_CONTACT, email: 'khong-hop-le' });
    assert.equal(badEmail.response.status, 400);
    assert.equal(badEmail.body.message, 'Email không hợp lệ.');

    const shortMessage = await postContact({ ...VALID_CONTACT, message: 'ngắn quá' });
    assert.equal(shortMessage.response.status, 400);
    assert.equal(shortMessage.body.message, 'Nội dung liên hệ cần ít nhất 10 ký tự.');
});

test('notification list, unread count and mark-read flow works end to end', async () => {
    // Tạo notification cho admin bằng một contact submission thật.
    await postContact(VALID_CONTACT);

    const list = await getJson('/api/notifications?limit=8', fixture.adminToken);
    assert.equal(list.response.status, 200);
    assert.equal(list.body.success, true);
    const created = list.body.data.find((item) => item.title === 'Tin nhắn liên hệ mới');
    assert.ok(created, 'admin sees the contact notification');
    assert.equal(created.isRead, false);

    const unread = await getJson('/api/notifications/unread-count', fixture.adminToken);
    assert.equal(unread.response.status, 200);
    assert.ok(unread.body.unreadCount >= 1);

    const mark = await getJson(`/api/notifications/${created.id}/read`, fixture.adminToken, { method: 'PATCH' });
    assert.equal(mark.response.status, 200);
    assert.equal(mark.body.success, true);

    const afterMark = await getJson('/api/notifications?limit=8', fixture.adminToken);
    const same = afterMark.body.data.find((item) => item.id === created.id);
    assert.equal(same.isRead, true);
});

test('mark-read validates the id and scopes updates to the owner', async () => {
    const invalid = await getJson('/api/notifications/abc/read', fixture.adminToken, { method: 'PATCH' });
    assert.equal(invalid.response.status, 400);
    assert.equal(invalid.body.message, 'Mã thông báo không hợp lệ.');

    // Notification của học viên khác — admin không được đánh dấu thay (404 own-scope).
    const foreign = await getJson(`/api/notifications/${fixture.notificationId}/read`, fixture.adminToken, { method: 'PATCH' });
    assert.equal(foreign.response.status, 404);
    assert.equal(foreign.body.message, 'Không tìm thấy thông báo.');
});

test('mark-all-read clears the unread counter', async () => {
    await postContact(VALID_CONTACT);
    await postContact({ ...VALID_CONTACT, subject: 'Câu hỏi thứ hai về gói dịch vụ' });

    const markAll = await getJson('/api/notifications/read-all', fixture.adminToken, { method: 'PATCH' });
    assert.equal(markAll.response.status, 200);

    const unread = await getJson('/api/notifications/unread-count', fixture.adminToken);
    assert.equal(unread.body.unreadCount, 0);
});

test('notifications require authentication', async () => {
    const response = await fetch(`${API_BASE_URL}/api/notifications`);
    assert.equal(response.status, 401);
});
