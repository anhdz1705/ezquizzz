import Joi from 'joi';

export const studentProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ và tên.',
        'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ và tên.',
    }),
    email: Joi.string().trim().email({ tlds: { allow: false } }).required().messages({
        'string.empty': 'Vui lòng nhập email.',
        'string.email': 'Email không hợp lệ.',
        'any.required': 'Vui lòng nhập email.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('').messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    school: Joi.string().trim().max(150).allow('').messages({
        'string.max': 'Trường/Lớp không được vượt quá 150 ký tự.',
    }),
    major: Joi.string().trim().max(120).allow('').messages({
        'string.max': 'Chuyên ngành không được vượt quá 120 ký tự.',
    }),
    bio: Joi.string().trim().max(500).allow('').messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
});

export const studentPasswordSchema = Joi.object({
    currentPassword: Joi.string().required().messages({
        'string.empty': 'Vui lòng nhập mật khẩu hiện tại.',
        'any.required': 'Vui lòng nhập mật khẩu hiện tại.',
    }),
    newPassword: Joi.string().min(8).max(72).required().messages({
        'string.empty': 'Vui lòng nhập mật khẩu mới.',
        'string.min': 'Mật khẩu mới cần tối thiểu 8 ký tự.',
        'string.max': 'Mật khẩu mới không được vượt quá 72 ký tự.',
        'any.required': 'Vui lòng nhập mật khẩu mới.',
    }),
    confirmPassword: Joi.any().valid(Joi.ref('newPassword')).required().messages({
        'any.only': 'Mật khẩu xác nhận không khớp.',
        'any.required': 'Vui lòng xác nhận mật khẩu mới.',
    }),
});
