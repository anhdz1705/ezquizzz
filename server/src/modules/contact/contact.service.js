const db = require('../../infrastructure/database/pool');
const notificationsService = require('../notifications/notifications.service');

// Business + SQL của module contact (tách từ controllers/contactController.js).
// Gọi chéo module qua notifications.service — mẫu chuẩn cross-module (ADR-0001).

let tableReadyPromise;

async function ensureContactMessagesTable() {
    if (!tableReadyPromise) {
        tableReadyPromise = (async () => {
            await db.query(`
                CREATE TABLE IF NOT EXISTS contact_messages (
                    id SERIAL PRIMARY KEY,
                    full_name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) NOT NULL,
                    phone VARCHAR(20) DEFAULT NULL,
                    organization VARCHAR(255) DEFAULT NULL,
                    role VARCHAR(100) DEFAULT NULL,
                    subject VARCHAR(255) NOT NULL,
                    message TEXT NOT NULL,
                    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','resolved','archived')),
                    source VARCHAR(50) NOT NULL DEFAULT 'website',
                    ip_address VARCHAR(45) DEFAULT NULL,
                    user_agent VARCHAR(500) DEFAULT NULL,
                    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
                )
            `);
            await db.query(`CREATE INDEX IF NOT EXISTS idx_contact_email ON contact_messages (email)`);
            await db.query(`CREATE INDEX IF NOT EXISTS idx_contact_status ON contact_messages (status)`);
            await db.query(`CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages (created_at)`);
        })();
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
