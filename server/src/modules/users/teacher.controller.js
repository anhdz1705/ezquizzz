const Joi = require('joi');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { writeAvatarFile } = require('../../infrastructure/storage/avatarStorage');
const profileService = require('./profile.service');
const { MESSAGES, passwordSchema } = require('../../shared/passwordPolicy');
const { verifyImageUpload } = require('../../shared/imageSignature');

// HTTP shell hồ sơ Giảng viên — flow, status code và message tiếng Việt giữ
// nguyên văn từ teacherController cũ. Multipart parser là BIẾN THỂ TEACHER
// (decode UTF-8 filename + lowercase mimeType) — khác bản student, giữ riêng.

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const teacherProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ tên.',
        'string.min': 'Họ tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ tên.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('', null).messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập số 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    bio: Joi.string().trim().max(500).allow('', null).messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
    department: Joi.string().trim().max(150).allow('', null),
    password: Joi.string().allow('', null),
    // SEC-001: dùng chung policy với đăng ký/đặt lại mật khẩu. Vẫn cho phép
    // rỗng/null vì đây là form hồ sơ, đổi mật khẩu là tùy chọn.
    newPassword: Joi.alternatives().try(
        Joi.string().valid('').allow(null),
        passwordSchema
    ).messages({
        'alternatives.match': MESSAGES.min,
    }),
}).unknown(false);

async function readRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('File ảnh vượt quá dung lượng 2MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartBody(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
    const fields = {};
    let file = null;

    parts.forEach((part) => {
        if (!part || part === '--\r\n' || part === '--') return;
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        const rawHeaders = part.slice(0, headerEnd);
        let content = part.slice(headerEnd + 4);
        if (content.endsWith('\r\n')) content = content.slice(0, -2);
        if (content.endsWith('--')) content = content.slice(0, -2);

        const nameMatch = rawHeaders.match(/name="([^"]+)"/);
        if (!nameMatch) return;

        const fieldName = nameMatch[1];
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName,
                originalName: Buffer.from(fileNameMatch[1], 'latin1').toString('utf8'),
                mimeType: typeMatch?.[1]?.trim().toLowerCase() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

exports.getProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const profile = await profileService.getTeacherProfileData(teacherId, req.user, req);
        res.json({ success: true, data: profile });
    } catch (error) { next(error); }
};

exports.uploadAvatar = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1]
            || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readRequestBody(req, MAX_AVATAR_SIZE + 1024 * 128);
        const { file } = parseMultipartBody(body, boundary);

        if (!file || file.fieldName !== 'avatar') {
            return res.status(400).json({ message: 'Vui lòng chọn ảnh đại diện.' });
        }

        if (file.buffer.length > MAX_AVATAR_SIZE) {
            return res.status(413).json({ message: 'Dung lượng ảnh tối đa là 2MB.' });
        }

        // SEC-001: nội dung thật quyết định, không tin Content-Type client khai.
        const imageCheck = verifyImageUpload(file.buffer, file.mimeType);
        if (!imageCheck.valid) {
            return res.status(400).json({ message: imageCheck.message });
        }

        const filename = `teacher-${teacherId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${imageCheck.extension}`;
        const { publicPath } = await writeAvatarFile(filename, file.buffer);
        await profileService.saveTeacherAvatar(teacherId, publicPath);

        const profile = await profileService.getTeacherProfileData(teacherId, req.user, req);
        res.json({
            success: true,
            message: 'Cập nhật ảnh đại diện thành công.',
            avatarUrl: profileService.getPublicAvatarUrl(req, publicPath),
            data: profile,
            profile,
        });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { error, value } = teacherProfileSchema.validate(req.body || {}, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }

        const { name, phone, bio, department, password, newPassword } = value;
        let hashedPassword = null;

        if (newPassword) {
            if (!password) {
                return res.status(400).json({ message: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.' });
            }

            const user = await profileService.getUserAuthInfo(teacherId);
            if (!user?.password || user?.provider === 'google') {
                return res.status(403).json({ message: 'Tai khoan chua thiet lap mat khau local. Vui long dung lien ket dat lai mat khau mot lan.' });
            }
            if (user?.password) {
                const isMatch = await bcrypt.compare(password, user.password);
                if (!isMatch) return res.status(400).json({ message: 'Mật khẩu cũ không đúng.' });
            }
            hashedPassword = await bcrypt.hash(newPassword, 10);
        }

        await profileService.applyTeacherProfileUpdate(teacherId, { name, phone, bio, department, hashedPassword }, req.user?.sessionId);

        const profile = await profileService.getTeacherProfileData(teacherId, req.user, req);
        res.json({ success: true, message: 'Cập nhật hồ sơ thành công.', data: profile, profile });
    } catch (error) { next(error); }
};
