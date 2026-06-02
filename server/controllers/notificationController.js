const db = require('../db');

function getUserId(req) {
    const userId = Number(req.user?.id);
    if (!userId) {
        const error = new Error('Bạn cần đăng nhập để xem thông báo.');
        error.statusCode = 401;
        throw error;
    }
    return userId;
}

function mapNotification(row) {
    return {
        id: row.id,
        title: row.title,
        message: row.message,
        type: row.type,
        link: row.link,
        isRead: !!row.is_read,
        createdAt: row.created_at,
    };
}

exports.getNotifications = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        const limit = Math.min(Math.max(Number(req.query.limit) || 8, 1), 30);

        const [[notifications], [unreadRows]] = await Promise.all([
            db.query(
                `SELECT id, title, message, type, link, is_read, created_at
                 FROM notifications
                 WHERE user_id = ?
                 ORDER BY created_at DESC
                 LIMIT ?`,
                [userId, limit]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM notifications
                 WHERE user_id = ? AND is_read = FALSE`,
                [userId]
            ),
        ]);

        res.json({
            success: true,
            data: notifications.map(mapNotification),
            unreadCount: Number(unreadRows[0]?.total || 0),
        });
    } catch (error) {
        next(error);
    }
};

exports.getUnreadCount = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        const [rows] = await db.query(
            `SELECT COUNT(*) AS total
             FROM notifications
             WHERE user_id = ? AND is_read = FALSE`,
            [userId]
        );

        res.json({ success: true, unreadCount: Number(rows[0]?.total || 0) });
    } catch (error) {
        next(error);
    }
};

exports.markAsRead = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        const notificationId = Number(req.params.id);

        if (!notificationId) {
            return res.status(400).json({ message: 'Mã thông báo không hợp lệ.' });
        }

        const [result] = await db.query(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE id = ? AND user_id = ?`,
            [notificationId, userId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Không tìm thấy thông báo.' });
        }

        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};

exports.markAllAsRead = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        await db.query(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE user_id = ? AND is_read = FALSE`,
            [userId]
        );

        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};
