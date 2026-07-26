const contactService = require('./contact.service');

// Controller chỉ làm HTTP: chuẩn hóa input, validate, map response.
// Toàn bộ message tiếng Việt giữ nguyên văn từ controllers/contactController.js cũ.

function clean(value) {
    return typeof value === 'string' ? value.trim() : value;
}

function normalizeContactBody(body = {}) {
    return {
        full_name: clean(body.full_name || body.fullName || body.name),
        email: clean(body.email)?.toLowerCase(),
        phone: clean(body.phone),
        organization: clean(body.organization || body.company || body.school),
        role: clean(body.role),
        subject: clean(body.subject),
        message: clean(body.message),
    };
}

function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '');
}

exports.submitContactMessage = async (req, res, next) => {
    const contact = normalizeContactBody(req.body);

    try {
        if (!contact.full_name || !contact.email || !contact.subject || !contact.message) {
            return res.status(400).json({ message: 'Vui lòng nhập họ tên, email, chủ đề và nội dung cần hỗ trợ.' });
        }

        if (!isEmail(contact.email)) {
            return res.status(400).json({ message: 'Email không hợp lệ.' });
        }

        if (contact.full_name.length > 255) {
            return res.status(400).json({ message: 'Họ tên không được vượt quá 255 ký tự.' });
        }

        if (contact.subject.length > 255) {
            return res.status(400).json({ message: 'Chủ đề không được vượt quá 255 ký tự.' });
        }

        if (contact.message.length < 10) {
            return res.status(400).json({ message: 'Nội dung liên hệ cần ít nhất 10 ký tự.' });
        }

        const contactId = await contactService.createContactMessage(contact, {
            ipAddress: req.ip || null,
            userAgent: req.get('user-agent')?.slice(0, 500) || null,
        });

        res.status(201).json({
            success: true,
            message: 'Cảm ơn bạn đã liên hệ. EzQuizzz đã ghi nhận thông tin và sẽ phản hồi sớm.',
            contactId,
        });
    } catch (error) {
        next(error);
    }
};
