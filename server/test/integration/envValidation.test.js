const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { SERVER_ROOT } = require('../helpers/testDatabase');

// SEC-001 — Trước bản vá, thiếu JWT_SECRET vẫn khởi động được bình thường và mọi
// lần đăng nhập ném 500 khó truy vết. validateEnv biến sai cấu hình thành lỗi
// dừng ngay lúc khởi động, kèm thông báo chỉ rõ biến nào sai.

const { validateEnv } = require(path.join(SERVER_ROOT, 'src', 'config', 'validateEnv'));

const VALID_ENV = {
    NODE_ENV: 'production',
    JWT_SECRET: 'a'.repeat(48),
    DB_HOST: 'localhost',
    DB_USER: 'root',
    DB_NAME: 'ezquizz',
    FRONTEND_URL: 'https://ezquizzz.example.com',
    GEMINI_API_KEY: 'real-key',
    ZALOPAY_KEY1: 'real-key1',
    ZALOPAY_KEY2: 'real-key2',
    EMAIL_USER: 'noreply@example.com',
    EMAIL_PASS: 'app-password',
    GOOGLE_CLIENT_ID: '1234.apps.googleusercontent.com',
};

const silentLogger = { warn: () => {} };

test('cấu hình đầy đủ và hợp lệ thì không cảnh báo gì', () => {
    const result = validateEnv(VALID_ENV, { logger: silentLogger });
    assert.deepEqual(result.warnings, []);
});

test('thiếu JWT_SECRET hoặc secret quá ngắn thì chặn khởi động', () => {
    assert.throws(
        () => validateEnv({ ...VALID_ENV, JWT_SECRET: undefined }, { logger: silentLogger }),
        /JWT_SECRET/
    );
    assert.throws(
        () => validateEnv({ ...VALID_ENV, JWT_SECRET: 'ngan-qua' }, { logger: silentLogger }),
        /tối thiểu 32 ký tự/
    );
});

test('giá trị mẫu còn sót trong .env bị từ chối', () => {
    assert.throws(
        () => validateEnv({ ...VALID_ENV, JWT_SECRET: 'your_jwt_secret_here_padded_to_32_chars' }, { logger: silentLogger }),
        /giá trị mẫu/
    );
});

test('báo mọi lỗi cùng lúc thay vì dừng ở lỗi đầu tiên', () => {
    try {
        validateEnv(
            { ...VALID_ENV, DB_HOST: undefined, DB_NAME: undefined, DB_USER: undefined },
            { logger: silentLogger }
        );
        assert.fail('phải ném lỗi khi thiếu cấu hình bắt buộc');
    } catch (error) {
        assert.match(error.message, /DB_HOST/);
        assert.match(error.message, /DB_NAME/);
        assert.match(error.message, /DB_USER/);
    }
});

test('NODE_ENV sai giá trị thì chặn, nhưng thiếu hẳn thì chỉ cảnh báo', () => {
    assert.throws(
        () => validateEnv({ ...VALID_ENV, NODE_ENV: 'prod' }, { logger: silentLogger }),
        /NODE_ENV/
    );

    // Thiếu NODE_ENV/FRONTEND_URL KHÔNG được chặn khởi động: cả hai đã có mặc
    // định hợp lý trong mã, và bắt buộc chúng sẽ làm hỏng những bản cài đặt
    // đang chạy tốt — đúng tình huống đã xảy ra khi ràng buộc này quá chặt.
    const warnings = [];
    const result = validateEnv(
        { ...VALID_ENV, NODE_ENV: undefined, FRONTEND_URL: undefined },
        { logger: { warn: (message) => warnings.push(message) } }
    );

    assert.equal(result.warnings.length, 2);
    assert.ok(warnings.some((message) => message.includes('NODE_ENV')));
    assert.ok(warnings.some((message) => message.includes('FRONTEND_URL')));
    assert.ok(
        warnings.some((message) => message.includes('Secure')),
        'phải nói rõ hệ quả bảo mật khi deploy mà thiếu NODE_ENV'
    );
});

test('thiếu dịch vụ ngoài chỉ cảnh báo, không chặn khởi động', () => {
    const warnings = [];
    const result = validateEnv(
        { ...VALID_ENV, GEMINI_API_KEY: '', ZALOPAY_KEY2: 'your_zalopay_key2' },
        { logger: { warn: (message) => warnings.push(message) } }
    );

    assert.equal(result.warnings.length, 2);
    assert.ok(warnings.some((message) => message.includes('Gemini')));
    assert.ok(warnings.some((message) => message.includes('ZaloPay')));
});
