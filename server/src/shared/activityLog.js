const db = require('../infrastructure/database/pool');

/**
 * Ghi activity_logs — dùng chung bởi các module admin-facing
 * (categories, users, community-moderation...). Chuyển nguyên văn từ
 * controllers/adminController.js (ARCH-014). Nuốt lỗi có chủ đích:
 * ghi log không được phép làm hỏng request chính.
 */
async function logActivity(req, action, targetType, targetId, details = {}) {
    try {
        await db.query(
            `INSERT INTO activity_logs (user_id, action, target_type, target_id, details, ip_address, user_agent)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user?.id || null,
                action,
                targetType,
                targetId || null,
                JSON.stringify(details),
                req.ip || null,
                req.get('user-agent')?.slice(0, 500) || null,
            ]
        );
    } catch (error) {
        console.error('Activity log error:', error.message);
    }
}

module.exports = { logActivity };
