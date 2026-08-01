const notificationsService = require('./notifications.service');
const {
    keepAlive,
    prepareStream,
    subscribe,
    writeEvent,
} = require('../../shared/sse');

// Controller chỉ chuyển đổi HTTP input/output (ADR-0001) — status code và
// message tiếng Việt giữ nguyên văn từ controllers/notificationController.js cũ.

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

        const [notifications, unreadCount] = await Promise.all([
            notificationsService.listForUser(userId, limit),
            notificationsService.countUnread(userId),
        ]);

        res.json({
            success: true,
            data: notifications.map(mapNotification),
            unreadCount,
        });
    } catch (error) {
        next(error);
    }
};

exports.getUnreadCount = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        const unreadCount = await notificationsService.countUnread(userId);

        res.json({ success: true, unreadCount });
    } catch (error) {
        next(error);
    }
};

exports.streamNotifications = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        prepareStream(res);
        const [notifications, unreadCount] = await Promise.all([
            notificationsService.listForUser(userId, 8),
            notificationsService.countUnread(userId),
        ]);
        writeEvent(res, 'snapshot', {
            notifications: notifications.map(mapNotification),
            unreadCount,
        });

        const unsubscribe = subscribe(`notifications:${userId}`, res);
        const stopHeartbeat = keepAlive(res);
        req.on('close', () => {
            stopHeartbeat();
            unsubscribe();
        });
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

        const affectedRows = await notificationsService.markRead(userId, notificationId);
        if (affectedRows === 0) {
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
        await notificationsService.markAllRead(userId);

        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};
