const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const path = require('node:path');
const { createTestPool, SERVER_ROOT } = require('../helpers/testDatabase');

// SEC-001 — Trước bản vá, nhánh access token của getGooglePayload gọi thẳng
// googleapis.com/oauth2/v3/userinfo và tin nguyên payload trả về. userinfo KHÔNG
// trả về `aud`, nên không có cách nào biết token được cấp cho ứng dụng nào:
// bất kỳ access token Google nào (kể cả do ứng dụng của kẻ tấn công phát hành)
// cũng đăng nhập được vào EZQuizzz với tư cách chủ nhân email đó.

const API_BASE_URL = process.env.TEST_API_BASE_URL;
const EZQUIZZZ_CLIENT_ID = '111111111111-ezquizzz.apps.googleusercontent.com';
const ATTACKER_CLIENT_ID = '999999999999-attacker.apps.googleusercontent.com';

const {
    assertGoogleAudience,
    getGoogleClientId,
} = require(path.join(SERVER_ROOT, 'src', 'modules', 'auth', 'googleIdentity'));

let pool;
let originalClientId;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
    originalClientId = process.env.GOOGLE_CLIENT_ID;
});

after(async () => {
    if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalClientId;
    if (pool) await pool.end();
});

test('audience khớp client id của EZQuizzz thì được chấp nhận', () => {
    assert.doesNotThrow(() => assertGoogleAudience(
        { aud: EZQUIZZZ_CLIENT_ID, azp: EZQUIZZZ_CLIENT_ID },
        EZQUIZZZ_CLIENT_ID
    ));
});

test('token cấp cho ứng dụng khác bị từ chối', () => {
    assert.throws(
        () => assertGoogleAudience(
            { aud: ATTACKER_CLIENT_ID, azp: ATTACKER_CLIENT_ID },
            EZQUIZZZ_CLIENT_ID
        ),
        /not issued for this application/
    );
});

test('payload thiếu hoàn toàn aud và azp bị từ chối', () => {
    assert.throws(
        () => assertGoogleAudience({}, EZQUIZZZ_CLIENT_ID),
        /not issued for this application/
    );
    assert.throws(
        () => assertGoogleAudience({ email: 'victim@gmail.com', email_verified: true }, EZQUIZZZ_CLIENT_ID),
        /not issued for this application/
    );
});

test('thiếu GOOGLE_CLIENT_ID thì fail-closed thay vì bỏ qua kiểm tra', () => {
    process.env.GOOGLE_CLIENT_ID = '';
    assert.throws(() => getGoogleClientId(), /not configured/);

    process.env.GOOGLE_CLIENT_ID = 'your_google_client_id_here';
    assert.throws(() => getGoogleClientId(), /not configured/);

    process.env.GOOGLE_CLIENT_ID = EZQUIZZZ_CLIENT_ID;
    assert.equal(getGoogleClientId(), EZQUIZZZ_CLIENT_ID);
});

test('google-login từ chối credential không xác thực được và không tạo tài khoản', async () => {
    const victimEmail = 'sec001-victim@googleidentity.test';

    const response = await fetch(`${API_BASE_URL}/api/auth/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Access token đục (không phải JWT) — đúng dạng mà frontend gửi lên qua
        // useGoogleLogin, tức là dạng đi vào nhánh từng bị lỗ hổng.
        body: JSON.stringify({ credential: 'ya29.fake-opaque-access-token-for-sec001' }),
    });

    assert.equal(response.status, 401);

    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [victimEmail]);
    assert.equal(rows.length, 0, 'credential không hợp lệ không được tạo tài khoản nào');
});
