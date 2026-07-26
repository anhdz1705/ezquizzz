const crypto = require('crypto');
const { writeAvatarFile } = require('../../infrastructure/storage/avatarStorage');
const profileService = require('./profile.service');
const { validatePassword } = require('../../shared/passwordPolicy');
const { verifyImageUpload } = require('../../shared/imageSignature');

// HTTP shell hồ sơ Học viên — flow, status code và message tiếng Việt giữ
// nguyên văn từ studentDashboardController cũ. Multipart parser là BIẾN THỂ
// STUDENT (giữ filename thô, không lowercase mimeType) — khác bản teacher.

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản học viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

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
                originalName: fileNameMatch[1],
                mimeType: typeMatch?.[1]?.trim() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

exports.updateProfile = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { name, email, phone, school, major, bio } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Họ tên không được để trống.' });
        }

        if (!email?.trim()) {
            return res.status(400).json({ message: 'Email không được để trống.' });
        }

        if (await profileService.findStudentEmailConflict(studentId, email.trim())) {
            return res.status(409).json({ message: 'Email này đã được sử dụng bởi tài khoản khác.' });
        }

        await profileService.applyStudentProfileUpdate(studentId, {
            name: name.trim(),
            email: email.trim(),
            phone,
            school,
            major,
            bio,
        });

        res.json({
            success: true,
            message: 'Cập nhật hồ sơ thành công.',
            profile: await profileService.getStudentProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.uploadAvatar = async (req, res, next) => {
    try {
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1] || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readRequestBody(req, MAX_AVATAR_SIZE + 1024 * 128);
        const { file } = parseMultipartBody(body, boundary);
        const studentId = await getStudentId(req);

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

        const filename = `${studentId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${imageCheck.extension}`;
        const { publicPath } = await writeAvatarFile(filename, file.buffer);

        await profileService.saveStudentAvatar(studentId, publicPath);

        res.json({
            success: true,
            message: 'Cập nhật ảnh đại diện thành công.',
            avatarUrl: profileService.getStudentPublicAvatarUrl(req, publicPath),
            profile: await profileService.getStudentProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.updatePassword = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { currentPassword, newPassword } = req.body;

        // SEC-001: dùng chung policy với đăng ký/đặt lại mật khẩu.
        const passwordCheck = validatePassword(newPassword);
        if (!passwordCheck.valid) {
            return res.status(400).json({ message: passwordCheck.message });
        }

        await profileService.changeStudentPassword(studentId, { currentPassword, newPassword });

        res.json({
            success: true,
            message: 'Doi mat khau thanh cong.',
            profile: await profileService.getStudentProfile(studentId, req),
        });
    } catch (error) {
        if (error.statusCode && error.statusCode !== 401) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
