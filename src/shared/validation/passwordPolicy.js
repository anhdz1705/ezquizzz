import Joi from 'joi';

/**
 * Policy mật khẩu phía client — phải khớp với `server/src/shared/passwordPolicy.js`.
 * Đây chỉ là lớp UX để báo lỗi sớm; backend mới là nơi enforce thật sự.
 *
 * Chỉ dùng cho các form ĐẶT mật khẩu (đăng ký, đặt lại, đổi mật khẩu).
 * KHÔNG dùng cho form đăng nhập: tài khoản tạo trước khi siết policy vẫn có
 * mật khẩu ngắn và phải đăng nhập được bình thường.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const PASSWORD_MESSAGES = {
    required: 'Vui lòng nhập mật khẩu.',
    min: `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`,
    max: `Mật khẩu không được vượt quá ${PASSWORD_MAX_LENGTH} ký tự.`,
    pattern: 'Mật khẩu phải chứa cả chữ và số.',
};

export const passwordField = Joi.string()
    .min(PASSWORD_MIN_LENGTH)
    .max(PASSWORD_MAX_LENGTH)
    .pattern(/[A-Za-z]/, 'chữ')
    .pattern(/[0-9]/, 'số')
    .required()
    .messages({
        'string.empty': PASSWORD_MESSAGES.required,
        'any.required': PASSWORD_MESSAGES.required,
        'string.min': PASSWORD_MESSAGES.min,
        'string.max': PASSWORD_MESSAGES.max,
        'string.pattern.name': PASSWORD_MESSAGES.pattern,
    });

/** Độ mạnh gợi ý cho thanh chỉ báo: 0-4. */
export function getPasswordStrength(password = '') {
    const value = String(password);
    if (!value) return 0;

    let score = 0;
    if (value.length >= PASSWORD_MIN_LENGTH) score += 1;
    if (value.length >= 12) score += 1;
    if (/[A-Za-z]/.test(value) && /[0-9]/.test(value)) score += 1;
    if (/[^A-Za-z0-9]/.test(value)) score += 1;
    return score;
}
