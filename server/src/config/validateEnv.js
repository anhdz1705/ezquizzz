const Joi = require('joi');

// SEC-001: trước bản vá, thiếu JWT_SECRET vẫn khởi động được bình thường và mọi
// lần đăng nhập ném 500 khó truy vết. Kiểm tra ở đây để sai cấu hình dừng ngay
// lúc khởi động với thông báo rõ ràng, thay vì thành lỗi runtime mơ hồ.
//
// Chỉ gọi từ server.js — KHÔNG gọi trong app.js, vì test tích hợp dựng app trực
// tiếp và không cần đủ cấu hình của môi trường thật.

const PLACEHOLDER_PATTERN = /^your[_-]/i;

function rejectPlaceholder(value, helpers) {
    return PLACEHOLDER_PATTERN.test(String(value).trim())
        ? helpers.error('any.invalid')
        : value;
}

// Bắt buộc: thiếu là hệ thống KHÔNG THỂ hoạt động đúng hoặc mất an toàn, và
// không có giá trị mặc định nào hợp lý để đoán thay.
//
// NODE_ENV và FRONTEND_URL cố ý KHÔNG nằm ở đây: cả hai đã có mặc định hợp lý
// trong mã (app.js dùng 'http://localhost:5173'; errorHandler và cờ Secure của
// cookie coi mọi giá trị khác 'production' là môi trường phát triển). Bắt buộc
// chúng chỉ làm hỏng các bản cài đặt đang chạy tốt mà không đổi lại được gì về
// an toàn — thay vào đó chúng được cảnh báo ở dưới.
const requiredWhenNoDatabaseUrl = Joi.string().when('DATABASE_URL', {
    is: Joi.string().trim().min(1).required(),
    then: Joi.optional(),
    otherwise: Joi.required(),
});

const requiredSchema = Joi.object({
    NODE_ENV: Joi.string().valid('development', 'test', 'production').optional(),
    JWT_SECRET: Joi.string().min(32).custom(rejectPlaceholder).required().messages({
        'string.min': 'JWT_SECRET phải dài tối thiểu 32 ký tự.',
        'any.invalid': 'JWT_SECRET vẫn đang là giá trị mẫu trong .env.example.',
    }),
    DATABASE_URL: Joi.string().trim().optional(),
    DB_HOST: requiredWhenNoDatabaseUrl,
    DB_USER: requiredWhenNoDatabaseUrl,
    DB_NAME: requiredWhenNoDatabaseUrl,
    FRONTEND_URL: Joi.string().uri().optional(),
}).unknown(true);

// Tùy chọn: thiếu chỉ làm mất tính năng tương ứng, không chặn khởi động — để
// vẫn demo được khi chưa cấu hình đủ dịch vụ ngoài.
const OPTIONAL_FEATURES = [
    { keys: ['GEMINI_API_KEY'], feature: 'sinh câu hỏi bằng AI (Gemini)' },
    { keys: ['EMAIL_USER', 'EMAIL_PASS'], feature: 'gửi email (xác minh, đặt lại mật khẩu)' },
];

function isMissing(value) {
    const text = String(value || '').trim();
    return !text || PLACEHOLDER_PATTERN.test(text);
}

function collectFeatureWarnings(env) {
    return OPTIONAL_FEATURES
        .filter(({ keys }) => keys.some((key) => isMissing(env[key])))
        .map(({ keys, feature }) => {
            const missing = keys.filter((key) => isMissing(env[key]));
            return `Thiếu ${missing.join(', ')} — tính năng ${feature} sẽ không hoạt động.`;
        });
}

// Không chặn khởi động, nhưng phải nói rõ vì hai biến này quyết định hành vi
// bảo mật khi chạy thật.
function collectDeploymentWarnings(env) {
    const warnings = [];

    if (isMissing(env.NODE_ENV)) {
        warnings.push(
            'Thiếu NODE_ENV — hệ thống chạy ở chế độ phát triển. Khi deploy phải đặt '
            + "NODE_ENV=production, nếu không cookie phiên đăng nhập sẽ KHÔNG có cờ Secure."
        );
    }
    if (isMissing(env.FRONTEND_URL)) {
        warnings.push(
            'Thiếu FRONTEND_URL — CORS đang dùng mặc định http://localhost:5173. '
            + 'Khi deploy phải đặt đúng tên miền của giao diện.'
        );
    }

    return warnings;
}

/**
 * Kiểm tra biến môi trường. Ném lỗi nếu thiếu cấu hình bắt buộc.
 * @returns {{ warnings: string[] }}
 */
function validateEnv(env = process.env, { logger = console } = {}) {
    const { error } = requiredSchema.validate(env, { abortEarly: false });
    if (error) {
        const details = error.details.map((detail) => `  - ${detail.message}`).join('\n');
        throw new Error(`Cấu hình môi trường không hợp lệ:\n${details}`);
    }

    const warnings = [...collectDeploymentWarnings(env), ...collectFeatureWarnings(env)];
    warnings.forEach((warning) => logger.warn(`[cấu hình] ${warning}`));
    return { warnings };
}

module.exports = { validateEnv };
