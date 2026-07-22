const db = require('../db');
const { safeCreateNotification } = require('../utils/notifications');
const authSessionService = require('../services/authSessionService');

const USER_STATUSES = ['active', 'locked', 'inactive'];
const USER_ROLES = ['admin', 'teacher', 'student'];

function toNumber(value) {
    return Number(value || 0);
}

function slugify(value = '') {
    const slug = String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50);

    return slug || `category-${Date.now()}`;
}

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

exports.getDashboard = async (req, res, next) => {
    try {
        const [
            [userRows],
            [contentRows],
            [roleRows],
            [statusRows],
            [categoryRows],
            [requestRows],
            [trendRows],
            [activityRows],
            [revenueTrendRows],
        ] = await Promise.all([
            db.query(`
                SELECT
                    COUNT(*) AS totalUsers,
                    SUM(role = 'student') AS totalStudents,
                    SUM(role = 'teacher') AS totalTeachers,
                    SUM(role = 'admin') AS totalAdmins,
                    SUM(status = 'active') AS activeUsers,
                    SUM(status = 'locked') AS lockedUsers,
                    SUM(created_at >= CURDATE()) AS newUsersToday
                FROM users
            `),
            db.query(`
                SELECT
                    (SELECT COUNT(*) FROM quizzes) AS totalQuizzes,
                    (SELECT COUNT(*) FROM quizzes WHERE status = 'published') AS publishedQuizzes,
                    (SELECT COUNT(*) FROM questions WHERE status = 'active') AS activeQuestions,
                    (SELECT COUNT(*) FROM quiz_categories WHERE is_active = TRUE) AS activeCategories,
                    (SELECT COUNT(*) FROM teacher_requests WHERE status IN ('pending', 'under_review', 'need_more_info')) AS pendingTeacherRequests,
                    (SELECT COUNT(*) FROM quizzes WHERE community_status = 'pending') AS pendingCommunityContributions,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted') AS submittedAttempts,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = CURDATE()) AS attemptsToday,
                    (SELECT COUNT(*) FROM quiz_attempts WHERE DATE(started_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)) AS attemptsYesterday,
                    (SELECT COALESCE(ROUND(AVG(score), 1), 0) FROM quiz_attempts WHERE status = 'submitted') AS avgScore
            `),
            db.query(`
                SELECT role, COUNT(*) AS total,
                       SUM(status = 'active') AS active,
                       SUM(status = 'locked') AS locked
                FROM users
                GROUP BY role
                ORDER BY FIELD(role, 'admin', 'teacher', 'student')
            `),
            db.query(`
                SELECT status, COUNT(*) AS total
                FROM users
                GROUP BY status
            `),
            db.query(`
                SELECT c.id, c.slug, c.name, c.color, c.icon, c.scope, c.is_active,
                       COUNT(DISTINCT q.id) AS quizCount,
                       COUNT(DISTINCT ques.id) AS questionCount,
                       COUNT(DISTINCT qa.id) AS attemptCount
                FROM quiz_categories c
                LEFT JOIN quizzes q ON q.category_id = c.id
                LEFT JOIN questions ques ON ques.category_id = c.id
                LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
                GROUP BY c.id
                ORDER BY c.sort_order ASC, c.name ASC
                LIMIT 8
            `),
            db.query(`
                SELECT status, COUNT(*) AS total
                FROM teacher_requests
                GROUP BY status
            `),
            db.query(`
                SELECT DATE_FORMAT(started_at, '%Y-%m-%d') AS date, COUNT(*) AS total
                FROM quiz_attempts
                WHERE started_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                GROUP BY DATE(started_at)
                ORDER BY DATE(started_at) ASC
            `),
            db.query(`
                SELECT action, targetType, targetId, title, subtitle, createdAt
                FROM (
                    SELECT al.action AS action,
                           al.target_type AS targetType,
                           al.target_id AS targetId,
                           COALESCE(actor.name, 'Hệ thống') AS title,
                           al.action AS subtitle,
                           al.created_at AS createdAt
                    FROM activity_logs al
                    LEFT JOIN users actor ON actor.id = al.user_id

                    UNION ALL

                    SELECT 'user_created' AS action,
                           'user' AS targetType,
                           u.id AS targetId,
                           u.name AS title,
                           u.email AS subtitle,
                           u.created_at AS createdAt
                    FROM users u

                    UNION ALL

                    SELECT 'quiz_created' AS action,
                           'quiz' AS targetType,
                           q.id AS targetId,
                           q.title AS title,
                           COALESCE(c.name, 'Chưa phân loại') AS subtitle,
                           q.created_at AS createdAt
                    FROM quizzes q
                    LEFT JOIN quiz_categories c ON c.id = q.category_id

                    UNION ALL

                    SELECT 'attempt_submitted' AS action,
                           'attempt' AS targetType,
                           qa.id AS targetId,
                           q.title AS title,
                           CONCAT(u.name, ' - ', COALESCE(qa.score, 0), '%') AS subtitle,
                           COALESCE(qa.submitted_at, qa.started_at) AS createdAt
                    FROM quiz_attempts qa
                    JOIN quizzes q ON q.id = qa.quiz_id
                    JOIN users u ON u.id = qa.user_id
                    WHERE qa.status = 'submitted'

                    UNION ALL

                    SELECT CONCAT('teacher_request_', tr.status) AS action,
                           'teacher_request' AS targetType,
                           tr.id AS targetId,
                           tr.full_name AS title,
                           COALESCE(tr.work_email, tr.email) AS subtitle,
                           COALESCE(tr.created_at, tr.submitted_at) AS createdAt
                    FROM teacher_requests tr
                ) recent
                ORDER BY createdAt DESC
                LIMIT 10
            `),
            db.query(`
                WITH RECURSIVE dates AS (
                    SELECT DATE_SUB(CURRENT_DATE, INTERVAL 29 DAY) AS date
                    UNION ALL
                    SELECT DATE_ADD(date, INTERVAL 1 DAY)
                    FROM dates
                    WHERE date < CURRENT_DATE
                )
                SELECT DATE_FORMAT(d.date, '%Y-%m-%d') AS date,
                       COALESCE(SUM(pt.amount), 0) AS totalRevenue
                FROM dates d
                LEFT JOIN payment_transactions pt
                    ON DATE(COALESCE(pt.paid_at, pt.created_at)) = d.date
                    AND pt.status = 'success'
                GROUP BY d.date
                ORDER BY d.date ASC
            `),
        ]);

        const userStats = userRows[0] || {};
        const contentStats = contentRows[0] || {};
        const attemptsToday = toNumber(contentStats.attemptsToday);
        const attemptsYesterday = toNumber(contentStats.attemptsYesterday);

        const requestStats = requestRows.reduce((acc, row) => {
            acc[row.status] = toNumber(row.total);
            return acc;
        }, { pending: 0, under_review: 0, need_more_info: 0, approved: 0, rejected: 0 });

        res.json({
            success: true,
            generatedAt: new Date().toISOString(),
            stats: {
                totalUsers: toNumber(userStats.totalUsers),
                totalStudents: toNumber(userStats.totalStudents),
                totalTeachers: toNumber(userStats.totalTeachers),
                totalAdmins: toNumber(userStats.totalAdmins),
                activeUsers: toNumber(userStats.activeUsers),
                lockedUsers: toNumber(userStats.lockedUsers),
                newUsersToday: toNumber(userStats.newUsersToday),
                totalQuizzes: toNumber(contentStats.totalQuizzes),
                publishedQuizzes: toNumber(contentStats.publishedQuizzes),
                activeQuestions: toNumber(contentStats.activeQuestions),
                activeCategories: toNumber(contentStats.activeCategories),
                pendingTeacherRequests: toNumber(contentStats.pendingTeacherRequests),
                pendingCommunityContributions: toNumber(contentStats.pendingCommunityContributions),
                submittedAttempts: toNumber(contentStats.submittedAttempts),
                attemptsToday,
                attemptsYesterday,
                attemptsTodayDelta: attemptsToday - attemptsYesterday,
                avgScore: toNumber(contentStats.avgScore),
            },
            roleDistribution: roleRows.map((row) => ({
                role: row.role,
                total: toNumber(row.total),
                active: toNumber(row.active),
                locked: toNumber(row.locked),
            })),
            statusDistribution: statusRows.map((row) => ({
                status: row.status,
                total: toNumber(row.total),
            })),
            categoryStats: categoryRows.map((row) => ({
                ...row,
                is_active: !!row.is_active,
                quizCount: toNumber(row.quizCount),
                questionCount: toNumber(row.questionCount),
                attemptCount: toNumber(row.attemptCount),
            })),
            requestStats,
            attemptTrend: trendRows.map((row) => ({
                date: row.date,
                total: toNumber(row.total),
            })),
            revenueTrend: revenueTrendRows.map((row) => ({
                date: row.date,
                total: toNumber(row.totalRevenue),
            })),
            recentActivities: activityRows,
        });
    } catch (error) {
        next(error);
    }
};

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
        const conditions = [];
        const values = [];

        if (search.trim()) {
            const keyword = `%${search.trim()}%`;
            conditions.push('(u.name LIKE ? OR u.email LIKE ? OR tp.institution LIKE ? OR sp.school LIKE ?)');
            values.push(keyword, keyword, keyword, keyword);
        }

        if (role !== 'all' && USER_ROLES.includes(role)) {
            conditions.push('u.role = ?');
            values.push(role);
        }

        if (status !== 'all' && USER_STATUSES.includes(status)) {
            conditions.push('u.status = ?');
            values.push(status);
        }

        const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const [countRows, userRows, summaryRows] = await Promise.all([
            db.query(`
                SELECT COUNT(*) AS total
                FROM users u
                LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
                LEFT JOIN student_profiles sp ON sp.user_id = u.id
                ${whereSql}
            `, values),
            db.query(`
                SELECT u.id, u.name, u.email, u.role, u.status, u.avatar, u.provider,
                       u.created_at, u.last_login_at,
                       COALESCE(tp.phone, sp.phone) AS phone,
                       tp.institution, tp.department, tp.title, tp.employee_id,
                       sp.school, sp.major,
                       (SELECT COUNT(*) FROM quizzes q WHERE q.created_by = u.id) AS quiz_count,
                       (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS attempt_count
                FROM users u
                LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
                LEFT JOIN student_profiles sp ON sp.user_id = u.id
                ${whereSql}
                ORDER BY u.created_at DESC
                LIMIT ? OFFSET ?
            `, [...values, limit, offset]),
            db.query(`
                SELECT role, status, COUNT(*) AS total
                FROM users
                GROUP BY role, status
            `),
        ]);

        const total = toNumber(countRows[0][0]?.total);
        const summary = summaryRows[0].reduce((acc, row) => {
            acc.all += toNumber(row.total);
            acc[row.role] = (acc[row.role] || 0) + toNumber(row.total);
            acc[row.status] = (acc[row.status] || 0) + toNumber(row.total);
            return acc;
        }, { all: 0, active: 0, locked: 0, inactive: 0, admin: 0, teacher: 0, student: 0 });

        res.json({
            success: true,
            data: userRows[0].map((user) => ({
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

        const [rows] = await db.query('SELECT id, name, email, role, status FROM users WHERE id = ? LIMIT 1', [userId]);
        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
        }

        const user = rows[0];
        if (user.role === 'admin') {
            return res.status(400).json({ message: 'Không thể khóa hoặc mở tài khoản quản trị viên tại màn hình này.' });
        }

        if (user.id === req.user.id) {
            return res.status(400).json({ message: 'Không thể tự thay đổi trạng thái tài khoản của chính bạn.' });
        }

        if (status === 'locked') {
            await db.query(
                'UPDATE users SET status = ?, token_version = token_version + 1 WHERE id = ?',
                [status, userId]
            );
            await authSessionService.revokeUserSessions(userId);
        } else {
            await db.query('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
        }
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

exports.getCategories = async (req, res, next) => {
    try {
        const includeInactive = req.query.includeInactive === 'true';
        const [rows] = await db.query(`
            SELECT c.id, c.slug, c.name, c.description, c.icon, c.color,
                   c.scope, c.created_by, creator.name AS creatorName,
                   c.parent_id, p.name AS parentName, c.sort_order, c.is_active, c.created_at,
                   COUNT(DISTINCT q.id) AS quiz_count,
                   COUNT(DISTINCT ques.id) AS question_count,
                   COUNT(DISTINCT qa.id) AS attempt_count
            FROM quiz_categories c
            LEFT JOIN quiz_categories p ON p.id = c.parent_id
            LEFT JOIN users creator ON creator.id = c.created_by
            LEFT JOIN quizzes q ON q.category_id = c.id
            LEFT JOIN questions ques ON ques.category_id = c.id
            LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
            WHERE c.scope = 'system' ${includeInactive ? '' : 'AND c.is_active = TRUE'}
            GROUP BY c.id
            ORDER BY c.sort_order ASC, c.name ASC
        `);

        res.json({
            success: true,
            data: rows.map((row) => ({
                ...row,
                is_active: !!row.is_active,
                quiz_count: toNumber(row.quiz_count),
                question_count: toNumber(row.question_count),
                attempt_count: toNumber(row.attempt_count),
            })),
        });
    } catch (error) {
        next(error);
    }
};

exports.createCategory = async (req, res, next) => {
    try {
        const {
            name,
            description,
            icon,
            color = '#2563eb',
            parent_id,
            sort_order = 0,
            is_active = true,
        } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const slug = slugify(req.body.slug || name);
        const [duplicated] = await db.query('SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1', [slug]);
        if (duplicated.length) {
            return res.status(409).json({ message: 'Slug danh mục đã tồn tại.' });
        }

        const [result] = await db.query(
            `INSERT INTO quiz_categories (slug, name, description, icon, color, scope, created_by, parent_id, sort_order, is_active)
             VALUES (?, ?, ?, ?, ?, 'system', ?, ?, ?, ?)`,
            [
                slug,
                name.trim(),
                description?.trim() || null,
                icon?.trim() || null,
                color || '#2563eb',
                req.user?.id || null,
                parent_id || null,
                Number(sort_order) || 0,
                is_active ? 1 : 0,
            ]
        );

        await logActivity(req, 'category_created', 'category', result.insertId, { slug, name: name.trim() });
        res.status(201).json({
            success: true,
            message: 'Đã thêm danh mục mới.',
            data: { id: result.insertId, slug },
        });
    } catch (error) {
        next(error);
    }
};

exports.updateCategory = async (req, res, next) => {
    try {
        const categoryId = Number(req.params.id);
        const [rows] = await db.query('SELECT * FROM quiz_categories WHERE id = ? AND scope = "system" LIMIT 1', [categoryId]);
        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        }

        const existing = rows[0];
        const name = req.body.name !== undefined ? req.body.name?.trim() : existing.name;
        if (!name) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const slug = req.body.slug !== undefined ? slugify(req.body.slug || name) : existing.slug;
        const [duplicated] = await db.query('SELECT id FROM quiz_categories WHERE slug = ? AND id <> ? LIMIT 1', [slug, categoryId]);
        if (duplicated.length) {
            return res.status(409).json({ message: 'Slug danh mục đã tồn tại.' });
        }

        const parentId = req.body.parent_id !== undefined ? (req.body.parent_id || null) : existing.parent_id;
        if (Number(parentId) === categoryId) {
            return res.status(400).json({ message: 'Danh mục cha không thể là chính danh mục hiện tại.' });
        }

        await db.query(
            `UPDATE quiz_categories
             SET slug = ?, name = ?, description = ?, icon = ?, color = ?,
                 parent_id = ?, sort_order = ?, is_active = ?
             WHERE id = ?`,
            [
                slug,
                name,
                req.body.description !== undefined ? (req.body.description?.trim() || null) : existing.description,
                req.body.icon !== undefined ? (req.body.icon?.trim() || null) : existing.icon,
                req.body.color || existing.color,
                parentId,
                req.body.sort_order !== undefined ? (Number(req.body.sort_order) || 0) : existing.sort_order,
                req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active,
                categoryId,
            ]
        );

        await logActivity(req, 'category_updated', 'category', categoryId, { slug, name });
        res.json({ success: true, message: 'Đã cập nhật danh mục.' });
    } catch (error) {
        next(error);
    }
};

exports.deleteCategory = async (req, res, next) => {
    try {
        const categoryId = Number(req.params.id);
        const [rows] = await db.query('SELECT id, name, slug FROM quiz_categories WHERE id = ? AND scope = "system" LIMIT 1', [categoryId]);
        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        }

        const [usageRows] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM quizzes WHERE category_id = ?) AS quiz_count,
                (SELECT COUNT(*) FROM questions WHERE category_id = ?) AS question_count
        `, [categoryId, categoryId]);
        const usage = usageRows[0] || {};
        const hasUsage = toNumber(usage.quiz_count) + toNumber(usage.question_count) > 0;

        if (hasUsage) {
            await db.query('UPDATE quiz_categories SET is_active = FALSE WHERE id = ?', [categoryId]);
            await logActivity(req, 'category_archived', 'category', categoryId, {
                name: rows[0].name,
                quiz_count: toNumber(usage.quiz_count),
                question_count: toNumber(usage.question_count),
            });
            return res.json({
                success: true,
                softDeleted: true,
                message: 'Danh mục đang có dữ liệu nên đã được chuyển sang trạng thái ẩn.',
            });
        }

        await db.query('DELETE FROM quiz_categories WHERE id = ?', [categoryId]);
        await logActivity(req, 'category_deleted', 'category', categoryId, { name: rows[0].name, slug: rows[0].slug });
        res.json({ success: true, softDeleted: false, message: 'Đã xóa danh mục.' });
    } catch (error) {
        next(error);
    }
};
