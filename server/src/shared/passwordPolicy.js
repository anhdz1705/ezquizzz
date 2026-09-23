const Joi = require('joi');

// SEC-001: trước bản vá có 5 điểm nhập mật khẩu với 3 ngưỡng khác nhau (6 ký tự
// ở đăng ký, 8 ở đổi mật khẩu, và resetPassword thì KHÔNG kiểm gì — đặt được
// mật khẩu 1 ký tự, phá vỡ policy của mọi luồng còn lại). Module này là nguồn
// sự thật duy nhất cho cả 5 điểm đó.

const MIN_LENGTH = 8;
// bcrypt chỉ dùng 72 byte đầu; chặn ở đây để người dùng không hiểu nhầm rằng
// phần đuôi dài thêm có tác dụng.
const MAX_LENGTH = 72;

// Danh sách rút gọn: chặn những mật khẩu bị thử đầu tiên trong mọi đợt dò.
// Đủ cho phạm vi đồ án; hệ thống thật nên dùng bộ dữ liệu rò rỉ đầy đủ.
const COMMON_PASSWORDS = new Set([
    '12345678', '123456789', '1234567890', 'password', 'password1', 'password123',
    'qwertyui', 'qwerty123', 'abc12345', 'abcd1234', '11111111', '00000000',
    'iloveyou', 'sunshine', 'princess', 'football', 'baseball', 'welcome1',
    'admin123', 'letmein1', 'monkey12', 'dragon12', 'trustno1', 'superman',
    'matkhau1', 'matkhau123', 'vietnam1', 'vietnam123', 'hanoi123', 'saigon123',
]);

const MESSAGES = {
    required: 'Vui lòng nhập mật khẩu.',
    min: `Mật khẩu phải có ít nhất ${MIN_LENGTH} ký tự.`,
    max: `Mật khẩu không được vượt quá ${MAX_LENGTH} ký tự.`,
    pattern: 'Mật khẩu phải chứa cả chữ và số.',
    common: 'Mật khẩu này quá phổ biến và dễ bị dò. Vui lòng chọn mật khẩu khác.',
};

function isCommonPassword(password) {
    return COMMON_PASSWORDS.has(String(password || '').toLowerCase());
}

const passwordSchema = Joi.string()
    .min(MIN_LENGTH)
    .max(MAX_LENGTH)
    .pattern(/[A-Za-z]/, 'chữ')
    .pattern(/[0-9]/, 'số')
    .custom((value, helpers) => (isCommonPassword(value) ? helpers.error('password.common') : value))
    .required()
    .messages({
        'string.base': MESSAGES.required,
        'string.empty': MESSAGES.required,
        'any.required': MESSAGES.required,
        'string.min': MESSAGES.min,
        'string.max': MESSAGES.max,
        'string.pattern.name': MESSAGES.pattern,
        'password.common': MESSAGES.common,
    });

/**
 * Kiểm tra mật khẩu theo policy chung.
 * @returns {{ valid: boolean, message: string|null }}
 */
function validatePassword(password) {
    const { error } = passwordSchema.validate(password);
    return error
        ? { valid: false, message: error.details[0].message }
        : { valid: true, message: null };
}

module.exports = {
    MAX_LENGTH,
    MESSAGES,
    MIN_LENGTH,
    isCommonPassword,
    passwordSchema,
    validatePassword,
};
