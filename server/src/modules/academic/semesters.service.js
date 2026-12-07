const db = require('../../infrastructure/database/pool');

/**
 * Tự động suy diễn khung thời gian chuẩn (start_date, end_date) cho học kỳ nếu chưa được cấu hình.
 * Quy ước năm học YYYY-YYYY+1:
 *  - Học kỳ 1 (HK1): 01/09/YYYY -> 31/01/YYYY+1
 *  - Học kỳ 2 (HK2): 01/02/YYYY+1 -> 30/06/YYYY+1
 *  - Học kỳ Hè (HK3 / HE): 01/07/YYYY+1 -> 31/08/YYYY+1
 */
function inferSemesterDates({ code = '', name = '', academic_year = '' } = {}) {
    const yearMatch = String(academic_year || code || name).match(/(20\d{2})\s*[-–/]\s*(20\d{2})/);
    const singleYearMatch = String(academic_year || code || name).match(/(20\d{2})/);
    const startYear = yearMatch
        ? Number(yearMatch[1])
        : (singleYearMatch ? Number(singleYearMatch[1]) : new Date().getFullYear());
    const endYear = yearMatch ? Number(yearMatch[2]) : startYear + 1;

    const text = `${code} ${name}`.toLowerCase();
    if (text.includes('hk2') || text.includes('kỳ 2') || text.includes('ki 2') || text.includes('semester 2')) {
        return {
            start_date: `${endYear}-02-01`,
            end_date: `${endYear}-06-30`,
        };
    }
    if (text.includes('hk3') || text.includes('hè') || text.includes('he') || text.includes('summer')) {
        return {
            start_date: `${endYear}-07-01`,
            end_date: `${endYear}-08-31`,
        };
    }
    // Mặc định là Học kỳ 1
    return {
        start_date: `${startYear}-09-01`,
        end_date: `${endYear}-01-31`,
    };
}

let semesterDatesBackfilled = false;
async function ensureSemesterDatesBackfilled(connection = db) {
    if (semesterDatesBackfilled) return;
    try {
        const [missingRows] = await connection.query(
            `SELECT id, code, name, academic_year, start_date, end_date
             FROM academic_semesters
             WHERE start_date IS NULL OR end_date IS NULL`
        );
        for (const row of missingRows) {
            const inferred = inferSemesterDates(row);
            const nextStart = row.start_date || inferred.start_date;
            const nextEnd = row.end_date || inferred.end_date;
            await connection.query(
                `UPDATE academic_semesters
                 SET start_date = COALESCE(start_date, ?),
                     end_date = COALESCE(end_date, ?)
                 WHERE id = ?`,
                [nextStart, nextEnd, row.id]
            );
        }
        semesterDatesBackfilled = true;
    } catch (err) {
        console.warn('ensureSemesterDatesBackfilled warning:', err.message);
    }
}

/**
 * Xác định học kỳ hiện tại dựa trên thời gian thực (CURRENT_DATE nằm trong [start_date, end_date]).
 * Nếu không có học kỳ nào khớp đúng ngày hôm nay, lấy học kỳ đang kích hoạt có khoảng cách ngày gần nhất.
 */
async function getCurrentActiveSemester(connection = db) {
    await ensureSemesterDatesBackfilled(connection);
    const [rows] = await connection.query(`
        SELECT id, code, name, academic_year, start_date, end_date, is_active,
               CASE
                   WHEN start_date IS NOT NULL AND end_date IS NOT NULL
                        AND CURRENT_DATE BETWEEN DATE(start_date) AND DATE(end_date)
                   THEN TRUE
                   ELSE FALSE
               END AS is_current_by_date
        FROM academic_semesters
        WHERE is_active = TRUE
        ORDER BY
            CASE
                WHEN start_date IS NOT NULL AND end_date IS NOT NULL
                     AND CURRENT_DATE BETWEEN DATE(start_date) AND DATE(end_date)
                THEN 0
                ELSE 1
            END ASC,
            ABS(CURRENT_DATE - COALESCE(DATE(start_date), CURRENT_DATE)) ASC,
            academic_year DESC,
            code ASC
        LIMIT 1
    `);
    return rows[0] || null;
}

/**
 * Lấy danh sách các học kỳ / năm học.
 * @param {Object} options
 * @param {boolean} [options.activeOnly=false]
 */
async function listSemesters({ activeOnly = false } = {}) {
    await ensureSemesterDatesBackfilled();
    let sql = `
        SELECT s.*,
               CASE
                   WHEN s.start_date IS NOT NULL AND s.end_date IS NOT NULL
                        AND CURRENT_DATE BETWEEN DATE(s.start_date) AND DATE(s.end_date)
                   THEN TRUE
                   ELSE FALSE
               END AS is_current_by_date,
               (SELECT COUNT(*) FROM course_classes WHERE semester_id = s.id) AS classes_count,
               (SELECT COUNT(*) FROM course_teacher_assignments WHERE semester_id = s.id) AS assignments_count
        FROM academic_semesters s
    `;
    const params = [];

    if (activeOnly) {
        sql += ' WHERE s.is_active = TRUE';
    }

    sql += `
        ORDER BY
            CASE
                WHEN s.start_date IS NOT NULL AND s.end_date IS NOT NULL
                     AND CURRENT_DATE BETWEEN DATE(s.start_date) AND DATE(s.end_date)
                THEN 0
                ELSE 1
            END ASC,
            s.academic_year DESC,
            s.code ASC
    `;

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        classes_count: Number(r.classes_count || 0),
        class_count: Number(r.classes_count || 0),
        assignments_count: Number(r.assignments_count || 0),
        assignment_count: Number(r.assignments_count || 0),
        is_active: Boolean(r.is_active),
        is_current_by_date: Boolean(r.is_current_by_date),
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
    const inferred = inferSemesterDates({ code, name, academic_year });
    const resolvedStartDate = start_date || inferred.start_date;
    const resolvedEndDate = end_date || inferred.end_date;

    assertValidSemesterDates(resolvedStartDate, resolvedEndDate);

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
        [code.trim(), name.trim(), academic_year.trim(), resolvedStartDate, resolvedEndDate, Boolean(is_active)]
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

    const [assignments] = await db.query(
        'SELECT COUNT(*) as count FROM course_teacher_assignments WHERE semester_id = ?',
        [id]
    );
    if (Number(assignments[0]?.count || 0) > 0) {
        const error = new Error('Không thể xóa học kỳ đang có phân công hội đồng ngân hàng câu hỏi. Hãy gỡ phân công trước khi xóa.');
        error.statusCode = 400;
        error.code = 'SEMESTER_HAS_ASSIGNMENTS';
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
    inferSemesterDates,
    ensureSemesterDatesBackfilled,
    getCurrentActiveSemester,
};
