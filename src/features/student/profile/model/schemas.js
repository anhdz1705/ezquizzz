import Joi from 'joi';
import { passwordField } from '@/shared/validation/passwordPolicy';

export const studentProfileSchema = Joi.object({
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('').messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
});

export const studentPasswordSchema = Joi.object({
    currentPassword: Joi.string().required().messages({
        'string.empty': 'Vui lòng nhập mật khẩu hiện tại.',
        'any.required': 'Vui lòng nhập mật khẩu hiện tại.',
    }),
    newPassword: passwordField,
    confirmPassword: Joi.any().valid(Joi.ref('newPassword')).required().messages({
        'any.only': 'Mật khẩu xác nhận không khớp.',
        'any.required': 'Vui lòng xác nhận mật khẩu mới.',
    }),
});
