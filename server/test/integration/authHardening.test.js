const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { after, before, beforeEach, test } = require('node:test');
const { createTestPool } = require('../helpers/testDatabase');

// SEC-001 — ba lỗ hổng của luồng xác thực:
//   SEC-5: reset_token lưu bản rõ, ai đọc được DB là chiếm được tài khoản.
//   SEC-6: 5 điểm nhập mật khẩu với 3 ngưỡng khác nhau; resetPassword không
//          kiểm gì nên đặt được mật khẩu 1 ký tự.
//   SEC-7: message login phân biệt "email không tồn tại" với "sai mật khẩu",
//          và forgot-password trả 404/200 khác nhau — oracle dò tài khoản.

const API_BASE_URL = process.env.TEST_API_BASE_URL;
const TEST_EMAIL = 'sec001-hardening@authtest.local';
const KNOWN_PASSWORD = 'StrongPassword123!';

let pool;

async function post(pathname, body) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
    });
    const text = await response.text();
    let parsed = null;
    if (text) {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = text;
        }
    }
    return { status: response.status, body: parsed, headers: response.headers };
}

async function postWithCookie(pathname, cookie) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'POST',
        headers: cookie ? { Cookie: cookie } : {},
    });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, body, headers: response.headers };
}

async function removeTestUser() {
    await pool.query('DELETE FROM users WHERE email = ?', [TEST_EMAIL]);
}

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(removeTestUser);

after(async () => {
    await removeTestUser();
    if (pool) await pool.end();
});

/* ── SEC-6: policy mật khẩu dùng chung ───────────────────────── */

test('đăng ký từ chối mật khẩu quá ngắn, thiếu số, hoặc quá phổ biến', async () => {
    const weakPasswords = ['abc123', 'onlyletters', '1234567890', 'password123'];

    for (const password of weakPasswords) {
        const result = await post('/api/auth/register', {
            name: 'Nguyễn Văn Test',
            email: TEST_EMAIL,
            password,
            role: 'student',
        });
        assert.equal(result.status, 400, `mật khẩu yếu "${password}" phải bị từ chối`);

        const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [TEST_EMAIL]);
        assert.equal(rows.length, 0, 'không được tạo tài khoản với mật khẩu yếu');
    }
});

test('đăng ký chấp nhận mật khẩu đạt policy', async () => {
    const result = await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    assert.ok(result.body.token, 'đăng ký thành công phải cấp phiên');
});

/* ── SEC-7: chống dò tài khoản ───────────────────────────────── */

test('login trả cùng một phản hồi cho email lạ và cho mật khẩu sai', async () => {
    await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });

    const unknownEmail = await post('/api/auth/login', {
        email: 'khong-ton-tai@authtest.local',
        password: KNOWN_PASSWORD,
        role: 'student',
    });
    const wrongPassword = await post('/api/auth/login', {
        email: TEST_EMAIL,
        password: 'WrongPassword123!',
        role: 'student',
    });

    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.status, 401);
    assert.equal(
        unknownEmail.body.message,
        wrongPassword.body.message,
        'hai nhánh thất bại phải không phân biệt được từ phía client'
    );
});

test('forgot-password trả cùng một phản hồi dù email có tồn tại hay không', async () => {
    await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });

    const existing = await post('/api/auth/forgot-password', { email: TEST_EMAIL });
    const missing = await post('/api/auth/forgot-password', { email: 'khong-ton-tai@authtest.local' });

    assert.equal(existing.status, 200);
    assert.equal(missing.status, 200, 'email lạ không được trả 404 — đó là oracle dò tài khoản');
    assert.equal(existing.body.message, missing.body.message);
});

/* ── SEC-5: token đặt lại mật khẩu được băm ──────────────────── */

test('token đặt lại mật khẩu chỉ lưu dạng băm, không bao giờ lưu bản rõ', async () => {
    await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });
    await post('/api/auth/forgot-password', { email: TEST_EMAIL });

    const [rows] = await pool.query(
        'SELECT reset_token, reset_token_hash, reset_token_expiry FROM users WHERE email = ?',
        [TEST_EMAIL]
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].reset_token, null, 'cột bản rõ phải luôn rỗng');
    assert.ok(rows[0].reset_token_hash, 'phải lưu bản băm');
    assert.match(rows[0].reset_token_hash, /^[a-f0-9]{64}$/, 'bản băm là SHA-256 hex');
    assert.ok(rows[0].reset_token_expiry, 'phải có hạn dùng');
});

test('đặt lại mật khẩu hoạt động với token thô và từ chối token sai', async () => {
    await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });

    // Mô phỏng đúng thứ người dùng nhận qua email: token thô. Ở đây ta tự đặt
    // cặp (thô, băm) để không phải đọc hộp thư.
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await pool.query(
        'UPDATE users SET reset_token_hash = ?, reset_token_expiry = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE email = ?',
        [tokenHash, TEST_EMAIL]
    );

    const wrongToken = await post('/api/auth/reset-password', {
        token: crypto.randomBytes(32).toString('hex'),
        newPassword: 'BrandNewPassword456',
    });
    assert.equal(wrongToken.status, 400, 'token sai phải bị từ chối');

    const weakPassword = await post('/api/auth/reset-password', {
        token: rawToken,
        newPassword: 'a',
    });
    assert.equal(weakPassword.status, 400, 'đặt lại mật khẩu phải áp cùng policy');

    const success = await post('/api/auth/reset-password', {
        token: rawToken,
        newPassword: 'BrandNewPassword456',
    });
    assert.equal(success.status, 200, JSON.stringify(success.body));

    // Token dùng một lần: lần thứ hai phải hỏng.
    const replay = await post('/api/auth/reset-password', {
        token: rawToken,
        newPassword: 'AnotherPassword789',
    });
    assert.equal(replay.status, 400, 'token đặt lại chỉ được dùng một lần');

    const loggedIn = await post('/api/auth/login', {
        email: TEST_EMAIL,
        password: 'BrandNewPassword456',
        role: 'student',
    });
    assert.equal(loggedIn.status, 200, 'mật khẩu mới phải dùng được');
});

test('refresh token trước đó được chấp nhận trong 10 giây nhưng replay muộn vẫn thu hồi phiên', async () => {
    const registered = await post('/api/auth/register', {
        name: 'Nguyễn Văn Test',
        email: TEST_EMAIL,
        password: KNOWN_PASSWORD,
        role: 'student',
    });
    assert.equal(registered.status, 201, JSON.stringify(registered.body));
    const originalCookie = registered.headers.get('set-cookie')?.split(';')[0];
    assert.ok(originalCookie, 'đăng ký phải cấp refresh cookie');

    const firstRefresh = await postWithCookie('/api/auth/refresh', originalCookie);
    assert.equal(firstRefresh.status, 200, JSON.stringify(firstRefresh.body));
    assert.ok(firstRefresh.headers.get('set-cookie'), 'lượt refresh chính phải xoay cookie');

    const racingRefresh = await postWithCookie('/api/auth/refresh', originalCookie);
    assert.equal(racingRefresh.status, 200, JSON.stringify(racingRefresh.body));
    assert.equal(
        racingRefresh.headers.get('set-cookie'),
        null,
        'request đua bằng token ngay trước đó không được xoay cookie lần nữa'
    );

    await pool.query(
        `UPDATE auth_sessions s
         JOIN users u ON u.id = s.user_id
         SET s.previous_token_valid_until = DATE_SUB(NOW(), INTERVAL 1 SECOND)
         WHERE u.email = ?`,
        [TEST_EMAIL]
    );
    const lateReplay = await postWithCookie('/api/auth/refresh', originalCookie);
    assert.equal(lateReplay.status, 401, JSON.stringify(lateReplay.body));

    const [[session]] = await pool.query(
        `SELECT s.revoked_at
         FROM auth_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE u.email = ?
         LIMIT 1`,
        [TEST_EMAIL]
    );
    assert.ok(session.revoked_at, 'replay ngoài grace period vẫn phải thu hồi phiên');
});
