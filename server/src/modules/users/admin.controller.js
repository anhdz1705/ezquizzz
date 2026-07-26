const usersService = require('./users.service');
const { USER_STATUSES } = usersService;
const { logActivity } = require('../../shared/activityLog');
const { safeCreateNotification } = require('../notifications/notifications.service');

// HTTP shell quản lý người dùng (Admin) — flow, status code và message tiếng
// Việt giữ nguyên văn từ adminController cũ.

function toNumber(value) {
    return Number(value || 0);
}

exports.getUsers = async (req, res, next) => {
    try {
        const {
            search = '',
            role = 'all',
            status = 'all',
        } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 100);
        const offset = (page - 1) * limit;

        const { total, users, summaryRows } = await usersService.listUsers({
            search, role, status, limit, offset,
        });

        const summary = summaryRows.reduce((acc, row) => {
            acc.all += toNumber(row.total);
            acc[row.role] = (acc[row.role] || 0) + toNumber(row.total);
            acc[row.status] = (acc[row.status] || 0) + toNumber(row.total);
            return acc;
        }, { all: 0, active: 0, locked: 0, inactive: 0, admin: 0, teacher: 0, student: 0 });

        res.json({
            success: true,
            data: users.map((user) => ({
                ...user,
                quiz_count: toNumber(user.quiz_count),
                attempt_count: toNumber(user.attempt_count),
            })),
            summary,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.updateUserStatus = async (req, res, next) => {
    try {
        const userId = Number(req.params.id);
        const { status } = req.body;

        if (!USER_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Trạng thái tài khoản không hợp lệ.' });
        }

        const user = await usersService.getUserBasic(userId);
        if (!user) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
        }

        if (user.role === 'admin') {
            return res.status(400).json({ message: 'Không thể khóa hoặc mở tài khoản quản trị viên tại màn hình này.' });
        }

        if (user.id === req.user.id) {
            return res.status(400).json({ message: 'Không thể tự thay đổi trạng thái tài khoản của chính bạn.' });
        }

        await usersService.setUserStatus(userId, status);
        await logActivity(req, status === 'locked' ? 'user_locked' : 'user_status_updated', 'user', userId, {
            from: user.status,
            to: status,
            email: user.email,
        });
        await safeCreateNotification(userId, {
            title: status === 'locked' ? 'Tài khoản đã bị khóa' : 'Trạng thái tài khoản đã được cập nhật',
            message: status === 'locked'
                ? 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên nếu cần hỗ trợ.'
                : `Tài khoản của bạn đã được chuyển sang trạng thái ${status}.`,
            type: status === 'locked' ? 'warning' : 'system',
            link: '/',
        });

        res.json({
            success: true,
            message: status === 'locked' ? 'Đã khóa tài khoản.' : 'Đã cập nhật trạng thái tài khoản.',
            data: { ...user, status },
        });
    } catch (error) {
        next(error);
    }
};
