const db = require('../../infrastructure/database/pool');
const notificationsService = require('../notifications/notifications.service');

// Business + SQL của module contact (tách từ controllers/contactController.js).
// Gọi chéo module qua notifications.service — mẫu chuẩn cross-module (ADR-0001).

let tableReadyPromise;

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

async function createContactMessage(contact, { ipAddress = null, userAgent = null } = {}) {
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
            ipAddress,
            userAgent,
        ]
    );

    await notificationsService.safeNotifyAdmins({
        title: 'Tin nhắn liên hệ mới',
        message: `${contact.full_name} đã gửi yêu cầu hỗ trợ: ${contact.subject}`,
        type: 'system',
        link: '/admin/dashboard?tab=overview',
    });

    return result.insertId;
}

module.exports = {
    createContactMessage,
    ensureContactMessagesTable,
};
