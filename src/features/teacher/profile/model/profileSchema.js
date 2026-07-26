import Joi from 'joi';
import { PASSWORD_MESSAGES, passwordField } from '@/shared/validation/passwordPolicy';

export const teacherProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ và tên.',
        'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ và tên.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('').messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    bio: Joi.string().trim().max(500).allow('').messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
    password: Joi.string().allow(''),
    // Đổi mật khẩu là tùy chọn trong form hồ sơ, nên vẫn cho phép để trống.
    newPassword: Joi.alternatives().try(Joi.string().valid(''), passwordField).messages({
        'alternatives.match': PASSWORD_MESSAGES.min,
    }),
    confirmPassword: Joi.any().valid(Joi.ref('newPassword')).when('newPassword', {
        is: Joi.string().min(1),
        then: Joi.required(),
        otherwise: Joi.allow(''),
    }).messages({
        'any.only': 'Mật khẩu xác nhận không khớp.',
        'any.required': 'Vui lòng xác nhận mật khẩu mới.',
    }),
});
