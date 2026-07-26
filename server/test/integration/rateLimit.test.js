const assert = require('node:assert/strict');
const { before, test } = require('node:test');

// SEC-001 — Trước bản vá không có bất kỳ giới hạn tần suất nào: /auth/login cho
// dò mật khẩu không giới hạn, /auth/forgot-password biến hệ thống thành công cụ
// gửi thư rác, /api/join/:code cho quét mã tham gia.
//
// run-integration-tests.js nới ngưỡng mọi limiter khác lên rất cao để không làm
// đỏ các test sẵn có, và giữ RATE_LIMIT_JOIN_LOOKUP_LIMIT=5 cho riêng file này.

const API_BASE_URL = process.env.TEST_API_BASE_URL;
const JOIN_LOOKUP_LIMIT = Number(process.env.RATE_LIMIT_JOIN_LOOKUP_LIMIT || 5);

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    assert.ok(
        Number.isInteger(JOIN_LOOKUP_LIMIT) && JOIN_LOOKUP_LIMIT > 0,
        'RATE_LIMIT_JOIN_LOOKUP_LIMIT phải là số nguyên dương'
    );
});

async function lookupJoinCode(code) {
    const response = await fetch(`${API_BASE_URL}/api/join/${code}`);
    const body = await response.json().catch(() => ({}));
    return { status: response.status, body, headers: response.headers };
}

test('quét mã tham gia bị chặn sau khi vượt ngưỡng', async () => {
    // Mã ngẫu nhiên: không tồn tại nên luôn 404, tức là ta đo đúng limiter chứ
    // không vô tình phụ thuộc dữ liệu.
    const attempts = [];
    for (let index = 0; index < JOIN_LOOKUP_LIMIT; index += 1) {
        attempts.push(await lookupJoinCode(`NOPE${index}`));
    }

    for (const attempt of attempts) {
        assert.notEqual(
            attempt.status,
            429,
            'các lượt trong ngưỡng phải đi qua limiter'
        );
    }

    const blocked = await lookupJoinCode('NOPEX');
    assert.equal(blocked.status, 429, 'lượt vượt ngưỡng phải bị chặn');
    assert.equal(blocked.body.code, 'RATE_LIMITED');
    assert.match(blocked.body.message, /mã tham gia quá nhanh/);
});

test('phản hồi 429 kèm header RateLimit chuẩn draft-7', async () => {
    const blocked = await lookupJoinCode('NOPEY');
    assert.equal(blocked.status, 429);
    assert.ok(
        blocked.headers.get('ratelimit') || blocked.headers.get('ratelimit-policy'),
        'phải phát header RateLimit tiêu chuẩn để client biết khi nào thử lại'
    );
    // legacyHeaders: false — không phát bộ header X-RateLimit-* cũ.
    assert.equal(blocked.headers.get('x-ratelimit-limit'), null);
});

test('security header của helmet có mặt trên phản hồi API', async () => {
    const response = await fetch(`${API_BASE_URL}/api`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
    // helmet gỡ header lộ công nghệ máy chủ.
    assert.equal(response.headers.get('x-powered-by'), null);
    // Avatar phải dùng được từ frontend khác origin.
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'cross-origin');
});
