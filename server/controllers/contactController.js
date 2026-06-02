const db = require('../db');
const { safeNotifyAdmins } = require('../utils/notifications');

let tableReadyPromise;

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

async function ensureContactMessagesTable() {
    if (!tableReadyPromise) {
        tableReadyPromise = db.query(`
            CREATE TABLE IF NOT EXISTS contact_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                phone VARCHAR(20) DEFAULT NULL,
                organization VARCHAR(255) DEFAULT NULL,
                role VARCHAR(100) DEFAULT NULL,
                subject VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                status ENUM('new','in_progress','resolved','archived') NOT NULL DEFAULT 'new',
                source VARCHAR(50) NOT NULL DEFAULT 'website',
                ip_address VARCHAR(45) DEFAULT NULL,
                user_agent VARCHAR(500) DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_contact_email (email),
                INDEX idx_contact_status (status),
                INDEX idx_contact_created (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
    }

    return tableReadyPromise;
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

        await ensureContactMessagesTable();

        const [result] = await db.query(
            `INSERT INTO contact_messages
             (full_name, email, phone, organization, role, subject, message, ip_address, user_agent)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                contact.full_name,
                contact.email,
                contact.phone || null,
                contact.organization || null,
                contact.role || null,
                contact.subject,
                contact.message,
                req.ip || null,
                req.get('user-agent')?.slice(0, 500) || null,
            ]
        );

        await safeNotifyAdmins({
            title: 'Tin nhắn liên hệ mới',
            message: `${contact.full_name} đã gửi yêu cầu hỗ trợ: ${contact.subject}`,
            type: 'system',
            link: '/admin/dashboard?tab=overview',
        });

        res.status(201).json({
            success: true,
            message: 'Cảm ơn bạn đã liên hệ. EzQuizzz đã ghi nhận thông tin và sẽ phản hồi sớm.',
            contactId: result.insertId,
        });
    } catch (error) {
        next(error);
    }
};
