const db = require('../../infrastructure/database/pool');

function parseDetails(value) {
    if (!value) return {};
    if (typeof value === 'object') return value;
    try {
        return JSON.parse(value);
    } catch {
        return {};
    }
}

exports.getActivityLogs = async (req, res, next) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
        const offset = (page - 1) * limit;
        const action = String(req.query.action || '').trim();
        const search = String(req.query.search || '').trim();
        const clauses = ['1 = 1'];
        const parameters = [];
        if (action) {
            clauses.push('al.action = ?');
            parameters.push(action);
        }
        if (search) {
            clauses.push(`(LOWER(COALESCE(u.name, '')) LIKE ? OR LOWER(COALESCE(u.email, '')) LIKE ?
                OR LOWER(COALESCE(target_user.name, '')) LIKE ? OR LOWER(COALESCE(target_user.email, '')) LIKE ?
                OR LOWER(COALESCE(target_quiz.title, '')) LIKE ? OR LOWER(COALESCE(target_category.name, '')) LIKE ?
                OR LOWER(COALESCE(al.action, '')) LIKE ? OR LOWER(COALESCE(al.target_type, '')) LIKE ?)`);
            const keyword = `%${search.slice(0, 100).toLowerCase()}%`;
            parameters.push(keyword, keyword, keyword, keyword, keyword, keyword, keyword, keyword);
        }
        const where = clauses.join(' AND ');
        const [[countRows], [rows], [actionRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS total
                 FROM activity_logs al
                 LEFT JOIN users u ON u.id = al.user_id
                 LEFT JOIN users target_user ON al.target_type = 'user' AND target_user.id = al.target_id
                 LEFT JOIN quizzes target_quiz ON al.target_type = 'quiz' AND target_quiz.id = al.target_id
                 LEFT JOIN quiz_categories target_category ON al.target_type = 'category' AND target_category.id = al.target_id
                 WHERE ${where}`,
                parameters
            ),
            db.query(
                `SELECT al.id, al.action, al.target_type AS targetType,
                        al.target_id AS targetId, al.details,
                        al.ip_address AS ipAddress, al.user_agent AS userAgent,
                        al.created_at AS createdAt,
                        u.id AS userId, u.name AS userName, u.email AS userEmail, u.role AS userRole,
                        COALESCE(target_user.name, target_quiz.title, target_category.name) AS targetName,
                        target_user.email AS targetEmail
                 FROM activity_logs al
                 LEFT JOIN users u ON u.id = al.user_id
                 LEFT JOIN users target_user ON al.target_type = 'user' AND target_user.id = al.target_id
                 LEFT JOIN quizzes target_quiz ON al.target_type = 'quiz' AND target_quiz.id = al.target_id
                 LEFT JOIN quiz_categories target_category ON al.target_type = 'category' AND target_category.id = al.target_id
                 WHERE ${where}
                 ORDER BY al.created_at DESC, al.id DESC
                 LIMIT ? OFFSET ?`,
                [...parameters, limit, offset]
            ),
            db.query(
                `SELECT action, COUNT(*) AS total
                 FROM activity_logs
                 GROUP BY action
                 ORDER BY total DESC, action ASC
                 LIMIT 50`
            ),
        ]);
        const total = Number(countRows[0]?.total || 0);
        res.json({
            success: true,
            data: rows.map((row) => ({ ...row, details: parseDetails(row.details) })),
            actions: actionRows.map((row) => ({
                action: row.action,
                total: Number(row.total),
            })),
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
