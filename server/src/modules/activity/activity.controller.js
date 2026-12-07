const ExcelJS = require('exceljs');
const db = require('../../infrastructure/database/pool');

const AUDIT_ACTION_LABELS = {
    admin_2fa_setup_started: 'Bắt đầu thiết lập 2FA',
    admin_2fa_enabled: 'Kích hoạt 2FA',
    admin_2fa_disabled: 'Vô hiệu hóa 2FA',
    user_created: 'Tạo người dùng',
    user_locked: 'Khóa tài khoản',
    user_status_updated: 'Cập nhật trạng thái tài khoản',
    category_created: 'Tạo danh mục',
    category_updated: 'Cập nhật danh mục',
    category_archived: 'Ẩn danh mục',
    category_deleted: 'Xóa danh mục',
    quiz_created: 'Tạo bài thi',
    attempt_submitted: 'Nộp bài thi',
    admin_course_created: 'Tạo học phần',
    admin_semester_created: 'Tạo học kỳ',
    admin_semester_status_updated: 'Cập nhật trạng thái học kỳ',
    admin_semester_deleted: 'Xóa học kỳ',
    admin_assignment_created: 'Phân công giảng dạy',
    admin_assignment_removed: 'Gỡ phân công giảng dạy',
    admin_class_reassigned: 'Điều chuyển giảng viên lớp',
    admin_created_user: 'Tạo tài khoản người dùng',
    admin_reset_user_password: 'Cấp lại mật khẩu người dùng',
    admin_batch_import_students: 'Nạp danh sách sinh viên (Excel)',
    admin_batch_import_teachers: 'Nạp danh sách giảng viên (Excel)',
    proctor_unlock_resume: 'Mở khóa máy thí sinh',
    proctor_unlock_attempt: 'Mở khóa máy thí sinh',
    proctor_extend_time: 'Cộng thêm giờ thi',
    proctor_force_submit: 'Thu bài cưỡng bức',
    proctor_invalidate_attempt: 'Vô hiệu hóa lượt thi',
    proctor_issue_bypass_code: 'Cấp mã cứu hộ phòng thi',
};

const ROLE_LABELS = {
    admin: 'Quản trị viên',
    teacher: 'Giảng viên',
    student: 'Sinh viên',
};

function parseDetails(value) {
    if (!value) return {};
    if (typeof value === 'object') return value;
    try {
        return JSON.parse(value);
    } catch {
        return {};
    }
}

function buildActivityQueryParts(query = {}) {
    const action = String(query.action || '').trim();
    const search = String(query.search || '').trim();
    const startDate = String(query.startDate || '').trim();
    const endDate = String(query.endDate || '').trim();
    const clauses = ['1 = 1'];
    const parameters = [];
    if (action) {
        clauses.push('al.action = ?');
        parameters.push(action);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        clauses.push('al.created_at >= ?');
        parameters.push(`${startDate} 00:00:00`);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        clauses.push('al.created_at <= ?');
        parameters.push(`${endDate} 23:59:59`);
    }
    if (search) {
        clauses.push(`(LOWER(COALESCE(u.name, '')) LIKE ? OR LOWER(COALESCE(u.email, '')) LIKE ?
            OR LOWER(COALESCE(target_user.name, '')) LIKE ? OR LOWER(COALESCE(target_user.email, '')) LIKE ?
            OR LOWER(COALESCE(target_quiz.title, '')) LIKE ? OR LOWER(COALESCE(target_category.name, '')) LIKE ?
            OR LOWER(COALESCE(target_course.name, '')) LIKE ? OR LOWER(COALESCE(target_course.code, '')) LIKE ?
            OR LOWER(COALESCE(target_class.class_code, '')) LIKE ? OR LOWER(COALESCE(target_semester.name, '')) LIKE ?
            OR LOWER(COALESCE(al.action, '')) LIKE ? OR LOWER(COALESCE(al.target_type, '')) LIKE ?)`);
        const keyword = `%${search.slice(0, 100).toLowerCase()}%`;
        parameters.push(
            keyword, keyword, keyword, keyword, keyword, keyword,
            keyword, keyword, keyword, keyword, keyword, keyword
        );
    }
    const where = clauses.join(' AND ');
    const targetJoins = `
        LEFT JOIN users u ON u.id = al.user_id
        LEFT JOIN users target_user ON al.target_type = 'user' AND target_user.id = al.target_id
        LEFT JOIN quizzes target_quiz ON al.target_type = 'quiz' AND target_quiz.id = al.target_id
        LEFT JOIN quiz_categories target_category ON al.target_type = 'category' AND target_category.id = al.target_id
        LEFT JOIN courses target_course ON al.target_type = 'course' AND target_course.id = al.target_id
        LEFT JOIN course_classes target_class ON al.target_type IN ('class', 'course_class') AND target_class.id = al.target_id
        LEFT JOIN academic_semesters target_semester ON al.target_type = 'semester' AND target_semester.id = al.target_id
    `;
    return { where, targetJoins, parameters, action, search, startDate, endDate };
}

exports.getActivityLogs = async (req, res, next) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
        const offset = (page - 1) * limit;
        const { where, targetJoins, parameters } = buildActivityQueryParts(req.query);
        const [[countRows], [rows], [actionRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS total
                 FROM activity_logs al
                 ${targetJoins}
                 WHERE ${where}`,
                parameters
            ),
            db.query(
                `SELECT al.id, al.action, al.target_type AS targetType,
                        al.target_id AS targetId, al.details,
                        al.ip_address AS ipAddress, al.user_agent AS userAgent,
                        al.created_at AS createdAt,
                        u.id AS userId, u.name AS userName, u.email AS userEmail, u.role AS userRole,
                        COALESCE(
                            target_user.name,
                            target_quiz.title,
                            target_category.name,
                            CASE WHEN target_course.id IS NOT NULL THEN CONCAT('[', target_course.code, '] ', target_course.name) END,
                            target_class.class_code,
                            target_semester.name
                        ) AS targetName,
                        target_user.email AS targetEmail
                 FROM activity_logs al
                 ${targetJoins}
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

exports.exportActivityLogs = async (req, res, next) => {
    try {
        const { where, targetJoins, parameters, startDate, endDate, action } = buildActivityQueryParts(req.query);
        const [rows] = await db.query(
            `SELECT al.id, al.action, al.target_type AS targetType,
                    al.target_id AS targetId, al.details,
                    al.ip_address AS ipAddress, al.created_at AS createdAt,
                    u.name AS userName, u.email AS userEmail, u.role AS userRole,
                    COALESCE(
                        target_user.name,
                        target_quiz.title,
                        target_category.name,
                        CASE WHEN target_course.id IS NOT NULL THEN CONCAT('[', target_course.code, '] ', target_course.name) END,
                        target_class.class_code,
                        target_semester.name
                    ) AS targetName,
                    target_user.email AS targetEmail
             FROM activity_logs al
             ${targetJoins}
             WHERE ${where}
             ORDER BY al.created_at DESC, al.id DESC
             LIMIT 5000`,
            parameters
        );

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Hệ thống Quản lý Khảo thí';
        workbook.created = new Date();
        const ws = workbook.addWorksheet('Nhật ký kiểm toán', {
            views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
        });

        const columns = [
            { header: 'STT', width: 7, align: 'center' },
            { header: 'Thời gian', width: 20, align: 'center' },
            { header: 'Người thực hiện', width: 24, align: 'left' },
            { header: 'Email', width: 26, align: 'left' },
            { header: 'Vai trò', width: 15, align: 'center' },
            { header: 'Hành động', width: 28, align: 'left' },
            { header: 'Đối tượng', width: 32, align: 'left' },
            { header: 'Địa chỉ IP', width: 18, align: 'center' },
        ];
        ws.columns = columns.map((c) => ({ width: c.width }));

        const thinBorder = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        ws.mergeCells(1, 1, 1, columns.length);
        ws.getCell(1, 1).value = 'NHẬT KÝ KIỂM TOÁN & VẬN HÀNH HỆ THỐNG';
        ws.getCell(1, 1).font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF0F172A' } };
        ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(1).height = 28;

        const filterParts = [`Tổng số dòng xuất: ${rows.length}`];
        if (startDate || endDate) filterParts.push(`Khoảng ngày: ${startDate || '...'} → ${endDate || '...'}`);
        if (action) filterParts.push(`Hành động: ${AUDIT_ACTION_LABELS[action] || action}`);
        filterParts.push(`Xuất lúc: ${new Date().toLocaleString('vi-VN')}`);

        ws.mergeCells(2, 1, 2, columns.length);
        ws.getCell(2, 1).value = filterParts.join('  •  ');
        ws.getCell(2, 1).font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
        ws.getCell(2, 1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(2).height = 20;

        ws.getRow(3).height = 8;

        const headerRow = ws.getRow(4);
        headerRow.values = columns.map((c) => c.header);
        headerRow.height = 24;
        columns.forEach((colDef, idx) => {
            const cell = headerRow.getCell(idx + 1);
            cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.border = thinBorder;
        });

        rows.forEach((row, idx) => {
            const details = parseDetails(row.details);
            const normalizedAction = String(row.action || '').trim().toLowerCase();
            const actionLabel = AUDIT_ACTION_LABELS[normalizedAction] || row.action || 'Hoạt động hệ thống';
            const roleLabel = ROLE_LABELS[String(row.userRole || '').toLowerCase()] || row.userRole || 'Hệ thống';
            const targetLabel = row.targetName || details.name || details.title || details.email || (row.targetId ? `${row.targetType || 'Đối tượng'} #${row.targetId}` : (row.targetType || '—'));
            const ipRaw = String(row.ipAddress || '').trim();
            const ipDisplay = ['::1', '0:0:0:0:0:0:0:1', '127.0.0.1', '::ffff:127.0.0.1'].includes(ipRaw.toLowerCase())
                ? 'Thiết bị cục bộ'
                : (ipRaw.replace(/^::ffff:/i, '') || 'Không xác định');
            const createdStr = row.createdAt ? new Date(row.createdAt).toLocaleString('vi-VN') : '—';

            const excelRow = ws.getRow(5 + idx);
            excelRow.values = [
                idx + 1,
                createdStr,
                row.userName || 'Hệ thống',
                row.userEmail || '—',
                roleLabel,
                actionLabel,
                targetLabel,
                ipDisplay,
            ];
            excelRow.height = 20;
            columns.forEach((colDef, cIdx) => {
                const cell = excelRow.getCell(cIdx + 1);
                cell.font = { name: 'Arial', size: 9.5, color: { argb: 'FF1E293B' } };
                cell.alignment = { horizontal: colDef.align, vertical: 'middle', wrapText: cIdx === 5 || cIdx === 6 };
                cell.border = thinBorder;
                if (idx % 2 === 1) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                }
            });
        });

        ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: columns.length } };

        const fileName = `Nhat_ky_kiem_toan_${new Date().toISOString().slice(0, 10)}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        next(error);
    }
};
