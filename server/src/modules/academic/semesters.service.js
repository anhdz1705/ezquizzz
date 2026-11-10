const db = require('../../infrastructure/database/pool');

/**
 * Lấy danh sách các học kỳ / năm học.
 * @param {Object} options
 * @param {boolean} [options.activeOnly=false]
 */
async function listSemesters({ activeOnly = false } = {}) {
    let sql = `
        SELECT s.*,
               (SELECT COUNT(*) FROM course_classes WHERE semester_id = s.id) AS classes_count,
               (SELECT COUNT(*) FROM course_teacher_assignments WHERE semester_id = s.id) AS assignments_count
        FROM academic_semesters s
    `;
    const params = [];

    if (activeOnly) {
        sql += ' WHERE s.is_active = TRUE';
    }

    sql += ' ORDER BY s.academic_year DESC, s.code ASC';

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        classes_count: Number(r.classes_count || 0),
        class_count: Number(r.classes_count || 0),
        assignments_count: Number(r.assignments_count || 0),
        assignment_count: Number(r.assignments_count || 0),
        is_active: Boolean(r.is_active),
    }));
}

/**
 * Lấy chi tiết một học kỳ.
 */
async function getSemesterById(id) {
    const [rows] = await db.query(
        'SELECT * FROM academic_semesters WHERE id = ? LIMIT 1',
        [id]
    );
    if (!rows.length) {
        const error = new Error('Học kỳ không tồn tại.');
        error.statusCode = 404;
        error.code = 'SEMESTER_NOT_FOUND';
        throw error;
    }
    const semester = rows[0];
    return {
        ...semester,
        is_active: Boolean(semester.is_active),
    };
}

function assertValidSemesterDates(startDate, endDate) {
    if (!startDate || !endDate) return;
    const startTs = new Date(startDate).getTime();
    const endTs = new Date(endDate).getTime();
    if (Number.isNaN(startTs) || Number.isNaN(endTs) || endTs <= startTs) {
        const error = new Error('Ngày kết thúc học kỳ phải lớn hơn ngày bắt đầu.');
        error.statusCode = 400;
        error.code = 'INVALID_SEMESTER_DATES';
        throw error;
    }
}

/**
 * Tạo học kỳ mới.
 */
async function createSemester(data) {
    const { code, name, academic_year, start_date = null, end_date = null, is_active = true } = data;

    assertValidSemesterDates(start_date, end_date);

    // Kiểm tra trùng mã học kỳ
    const [existing] = await db.query(
        'SELECT id FROM academic_semesters WHERE LOWER(code) = LOWER(?) LIMIT 1',
        [code]
    );
    if (existing.length > 0) {
        const error = new Error(`Mã học kỳ "${code}" đã tồn tại trên hệ thống.`);
        error.statusCode = 409;
        error.code = 'SEMESTER_CODE_EXISTS';
        throw error;
    }

    const [result] = await db.query(
        `INSERT INTO academic_semesters (code, name, academic_year, start_date, end_date, is_active)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING *`,
        [code.trim(), name.trim(), academic_year.trim(), start_date || null, end_date || null, Boolean(is_active)]
    );

    const inserted = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId, ...data };
    return {
        ...inserted,
        is_active: Boolean(inserted.is_active),
    };
}

/**
 * Cập nhật thông tin học kỳ.
 */
async function updateSemester(id, data) {
    const currentSemester = await getSemesterById(id);

    const nextStartDate = data.start_date !== undefined ? data.start_date : currentSemester.start_date;
    const nextEndDate = data.end_date !== undefined ? data.end_date : currentSemester.end_date;
    assertValidSemesterDates(nextStartDate, nextEndDate);

    const updates = [];
    const params = [];

    if (data.code !== undefined) {
        // Kiểm tra trùng mã
        const [duplicate] = await db.query(
            'SELECT id FROM academic_semesters WHERE LOWER(code) = LOWER(?) AND id <> ? LIMIT 1',
            [data.code, id]
        );
        if (duplicate.length > 0) {
            const error = new Error(`Mã học kỳ "${data.code}" đã được sử dụng.`);
            error.statusCode = 409;
            error.code = 'SEMESTER_CODE_EXISTS';
            throw error;
        }
        updates.push('code = ?');
        params.push(data.code.trim());
    }

    if (data.name !== undefined) {
        updates.push('name = ?');
        params.push(data.name.trim());
    }

    if (data.academic_year !== undefined) {
        updates.push('academic_year = ?');
        params.push(data.academic_year.trim());
    }

    if (data.start_date !== undefined) {
        updates.push('start_date = ?');
        params.push(data.start_date || null);
    }

    if (data.end_date !== undefined) {
        updates.push('end_date = ?');
        params.push(data.end_date || null);
    }

    if (data.is_active !== undefined) {
        updates.push('is_active = ?');
        params.push(Boolean(data.is_active));
    }

    if (updates.length === 0) {
        return getSemesterById(id);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await db.query(
        `UPDATE academic_semesters SET ${updates.join(', ')} WHERE id = ?`,
        params
    );

    return getSemesterById(id);
}

/**
 * Xóa học kỳ (nếu chưa có lớp học phần hoặc phân công giảng dạy).
 */
async function deleteSemester(id) {
    const semester = await getSemesterById(id);

    const [classes] = await db.query(
        'SELECT COUNT(*) as count FROM course_classes WHERE semester_id = ?',
        [id]
    );
    if (Number(classes[0]?.count || 0) > 0) {
        const error = new Error('Không thể xóa học kỳ đang có lớp học phần trực thuộc. Hãy lưu trữ hoặc chuyển lớp sang kỳ khác.');
        error.statusCode = 400;
        error.code = 'SEMESTER_HAS_CLASSES';
        throw error;
    }

    await db.query('DELETE FROM academic_semesters WHERE id = ?', [id]);
    return { success: true, message: `Đã xóa học kỳ ${semester.name}.` };
}

module.exports = {
    listSemesters,
    getSemesterById,
    createSemester,
    updateSemester,
    deleteSemester,
};
