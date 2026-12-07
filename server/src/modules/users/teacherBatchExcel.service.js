const crypto = require('crypto');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const db = require('../../infrastructure/database/pool');

const MAX_BATCH_FILE_BYTES = 10 * 1024 * 1024; // 10MB
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeKey(str = '') {
    return String(str || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]/g, '');
}

function getCellValueAsString(cell) {
    if (cell === null || cell === undefined) return '';
    const val = cell.value;
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (val instanceof Date) {
            return val.toISOString().split('T')[0];
        }
        if (val.text) return String(val.text).trim();
        if (val.result !== undefined) return String(val.result).trim();
        if (Array.isArray(val.richText)) {
            return val.richText.map((t) => t.text || '').join('').trim();
        }
    }
    return String(val).trim();
}

/**
 * Tạo file Excel mẫu chuẩn (.xlsx) để Admin tải về nạp danh sách giảng viên.
 */
async function generateTeacherTemplateWorkbook() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Danh sách giảng viên', {
        views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    });

    const indigoHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF312E81' },
    };

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    ws.mergeCells('A1:F1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'DANH SÁCH CẤP TÀI KHOẢN GIẢNG VIÊN HỆ THỐNG (MẪU DÀNH CHO QUẢN TRỊ VIÊN)';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF312E81' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    ws.mergeCells('A2:F2');
    const subCell = ws.getCell('A2');
    subCell.value = 'Hệ thống Khảo thí & Đánh giá Chuẩn đầu ra OBE  •  Mẫu nạp tài khoản giảng viên hàng loạt cho Phòng Đào tạo & Khảo thí';
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 24;

    ws.mergeCells('A3:F3');
    const noteCell = ws.getCell('A3');
    noteCell.value = 'Hướng dẫn: Cột có dấu (*) là bắt buộc. Email công vụ là duy nhất để giảng viên đăng nhập (VD: an.nv@dau.edu.vn). Hệ thống sẽ cấp mật khẩu tạm thời và yêu cầu đổi ở lần đăng nhập đầu tiên.';
    noteCell.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
    noteCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.getRow(4).height = 10;

    const headers = [
        'STT',
        'Họ và tên giảng viên *',
        'Email công vụ *',
        'Khoa / Bộ môn',
        'Số điện thoại (Tùy chọn)',
        'Ghi chú',
    ];

    const headerRow = ws.getRow(5);
    headerRow.values = headers;
    headerRow.height = 30;

    headers.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = indigoHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const sampleData = [
        [1, 'TS. Nguyễn Văn An', 'an.nv@dau.edu.vn', 'Khoa Công nghệ Thông tin', '0905123456', 'Giảng viên cơ hữu'],
        [2, 'ThS. Trần Thị Bình', 'binh.tt@dau.edu.vn', 'Khoa Công nghệ Thông tin', '0914234567', 'Phụ trách phản biện'],
        [3, 'ThS. Lê Minh Cường', 'cuong.lm@dau.edu.vn', 'Khoa Kỹ thuật Phần mềm', '0935345678', 'Biên soạn ngân hàng câu hỏi'],
    ];

    sampleData.forEach((row, rowIdx) => {
        const dataRow = ws.getRow(6 + rowIdx);
        dataRow.values = row;
        dataRow.height = 24;
        const rowBg = rowIdx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

        row.forEach((_, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
            cell.border = thinBorder;
            if (colIdx === 0 || colIdx === 4) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
        });
    });

    ws.columns = [
        { width: 8 },  // STT
        { width: 28 }, // Họ tên
        { width: 32 }, // Email
        { width: 30 }, // Khoa / Bộ môn
        { width: 22 }, // SĐT
        { width: 30 }, // Ghi chú
    ];

    const guideSheet = workbook.addWorksheet('Hướng dẫn quy cách', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });
    guideSheet.getColumn(1).width = 26;
    guideSheet.getColumn(2).width = 18;
    guideSheet.getColumn(3).width = 56;
    guideSheet.getColumn(4).width = 28;

    guideSheet.mergeCells('A1:D1');
    const gTitle = guideSheet.getCell('A1');
    gTitle.value = 'HƯỚNG DẪN QUY CÁCH NẠP DANH SÁCH GIẢNG VIÊN HỆ THỐNG';
    gTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF312E81' } };
    gTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(1).height = 34;

    guideSheet.mergeCells('A2:D2');
    const gSub = guideSheet.getCell('A2');
    gSub.value = 'Hệ thống tự động kiểm tra định dạng Email công vụ, khởi tạo mật khẩu tạm thời (GV@xxxxxx) và xuất phiếu bàn giao tài khoản.';
    gSub.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
    gSub.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(2).height = 22;

    guideSheet.getRow(3).height = 8;

    const gHeaders = ['Tên cột trong Excel', 'Mức độ yêu cầu', 'Quy cách nhập liệu hợp lệ', 'Ví dụ minh họa'];
    const gHeaderRow = guideSheet.getRow(4);
    gHeaderRow.values = gHeaders;
    gHeaderRow.height = 28;
    gHeaders.forEach((_, idx) => {
        const cell = gHeaderRow.getCell(idx + 1);
        cell.fill = indigoHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const guideItems = [
        ['Họ và tên giảng viên *', 'Bắt buộc (*)', 'Họ và tên đầy đủ của giảng viên (có thể kèm học hàm, học vị TS., ThS.).', 'TS. Nguyễn Văn An'],
        ['Email công vụ *', 'Bắt buộc (*)', 'Địa chỉ Email duy nhất dùng làm tên đăng nhập vào Cổng Giảng viên.', 'an.nv@dau.edu.vn'],
        ['Khoa / Bộ môn', 'Tùy chọn', 'Tên Khoa hoặc Bộ môn quản lý chuyên môn của giảng viên.', 'Khoa Công nghệ Thông tin'],
        ['Số điện thoại (Tùy chọn)', 'Tùy chọn', 'Số điện thoại liên hệ của giảng viên (9 - 15 chữ số).', '0905123456'],
        ['Ghi chú', 'Tùy chọn', 'Ghi chú nhiệm vụ chuyên môn (GV cơ hữu, Biên soạn đề, Phản biện...).', 'Giảng viên cơ hữu'],
    ];

    guideItems.forEach((item, index) => {
        const row = guideSheet.getRow(5 + index);
        row.values = item;
        row.height = 30;
        const isReq = item[1].includes('Bắt buộc');
        const rowBg = index % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
        item.forEach((_, colIdx) => {
            const cell = row.getCell(colIdx + 1);
            cell.border = thinBorder;
            cell.alignment = {
                horizontal: colIdx === 1 ? 'center' : 'left',
                vertical: 'middle',
                wrapText: true,
            };
            cell.font = {
                name: 'Arial',
                size: 10,
                bold: colIdx === 0 || colIdx === 1,
                color: { argb: colIdx === 1 && isReq ? 'FFB91C1C' : 'FF1E293B' },
            };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: colIdx === 1 && isReq ? 'FFFEF2F2' : rowBg },
            };
        });
    });

    return workbook;
}

/**
 * Đọc buffer từ stream upload file Excel giảng viên.
 */
async function readBatchBuffer(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BATCH_FILE_BYTES) {
            const error = new Error('File danh sách giảng viên vượt quá giới hạn 10MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/**
 * Phân tích và xem trước file nạp danh sách giảng viên (Preview & Validate).
 */
async function parseAndPreviewTeachers(fileBuffer) {
    if (!fileBuffer || fileBuffer.length === 0) {
        const error = new Error('File nạp danh sách không có dữ liệu hoặc định dạng không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    const workbook = new ExcelJS.Workbook();
    try {
        await workbook.xlsx.load(fileBuffer);
    } catch (_err) {
        const error = new Error('Không thể đọc file Excel. Vui lòng đảm bảo file có định dạng .xlsx hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    const ws = workbook.worksheets[0];
    if (!ws) {
        const error = new Error('File Excel không có trang tính (worksheet) nào.');
        error.statusCode = 400;
        throw error;
    }

    // 1. Tìm dòng header hợp lệ
    let headerRowIndex = -1;
    let colMap = {};

    ws.eachRow((row, rowNumber) => {
        if (headerRowIndex !== -1) return;
        const normalizedValues = [];
        row.eachCell((cell, colNumber) => {
            const text = getCellValueAsString(cell);
            const key = normalizeKey(text);
            if (key) {
                normalizedValues.push({ colNumber, key, raw: text });
            }
        });

        const uniqueKeys = new Set(normalizedValues.map((v) => v.key));
        if (uniqueKeys.size < 2) return;

        const candidateMap = {};
        normalizedValues.forEach((v) => {
            if (!candidateMap.name && (['hovaten', 'hoten', 'tengiangvien', 'giangvien', 'fullname', 'tengv'].some((k) => v.key.includes(k)) || v.key === 'name')) {
                candidateMap.name = v.colNumber;
            } else if (!candidateMap.email && ['email', 'mail', 'thudientu'].some((k) => v.key.includes(k))) {
                candidateMap.email = v.colNumber;
            } else if (!candidateMap.department && ['khoabomon', 'khoa', 'bomon', 'donvi', 'department', 'faculty'].some((k) => v.key.includes(k))) {
                candidateMap.department = v.colNumber;
            } else if (!candidateMap.phone && ['sodienthoai', 'sdt', 'phone', 'dienthoai'].some((k) => v.key.includes(k))) {
                candidateMap.phone = v.colNumber;
            } else if (!candidateMap.note && ['ghichu', 'note'].some((k) => v.key.includes(k))) {
                candidateMap.note = v.colNumber;
            }
        });

        if (candidateMap.name && candidateMap.email && candidateMap.name !== candidateMap.email) {
            headerRowIndex = rowNumber;
            colMap = candidateMap;
        }
    });

    if (headerRowIndex === -1 || !colMap.name || !colMap.email) {
        const error = new Error(
            'Không tìm thấy dòng tiêu đề hợp lệ trong file Excel. Vui lòng đảm bảo bảng có ít nhất 2 cột: "Họ và tên" và "Email".'
        );
        error.statusCode = 400;
        throw error;
    }

    // 2. Đọc các dòng dữ liệu
    const parsedRows = [];
    const seenEmails = new Set();
    const departmentSet = new Set();

    ws.eachRow((row, rowNumber) => {
        if (rowNumber <= headerRowIndex) return;

        const nameRaw = colMap.name ? getCellValueAsString(row.getCell(colMap.name)) : '';
        const emailRaw = colMap.email ? getCellValueAsString(row.getCell(colMap.email)) : '';
        const deptRaw = colMap.department ? getCellValueAsString(row.getCell(colMap.department)) : '';
        const phoneRaw = colMap.phone ? getCellValueAsString(row.getCell(colMap.phone)) : '';
        const noteRaw = colMap.note ? getCellValueAsString(row.getCell(colMap.note)) : '';

        if (!nameRaw && !emailRaw && !deptRaw) return;

        const name = nameRaw.trim();
        const email = emailRaw.trim().toLowerCase();
        const department = deptRaw.trim();
        const phone = phoneRaw.trim();
        const note = noteRaw.trim();

        if (department) {
            departmentSet.add(department);
        }

        const item = {
            rowIndex: rowNumber,
            name,
            email,
            department,
            phone,
            note,
            status: 'valid',
            message: 'Hợp lệ',
        };

        if (!name) {
            item.status = 'invalid';
            item.message = 'Thiếu Họ và tên giảng viên';
        } else if (!email) {
            item.status = 'invalid';
            item.message = 'Thiếu địa chỉ Email đăng nhập';
        } else if (!EMAIL_REGEX.test(email)) {
            item.status = 'invalid';
            item.message = `Định dạng Email không hợp lệ (${email})`;
        } else if (seenEmails.has(email)) {
            item.status = 'duplicate_in_file';
            item.message = `Email [${email}] bị lặp lại trong file tải lên`;
        } else {
            seenEmails.add(email);
        }

        parsedRows.push(item);
    });

    if (parsedRows.length === 0) {
        const error = new Error('File Excel không có dòng dữ liệu giảng viên nào dưới dòng tiêu đề.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Đối chiếu CSDL phát hiện trùng Email
    const validEmails = parsedRows
        .filter((r) => r.status === 'valid')
        .map((r) => r.email);

    const existingByEmail = new Map();
    if (validEmails.length > 0) {
        const [rowsEmail] = await db.query(
            `SELECT u.id, u.email, u.name, u.role, u.status, tp.department
             FROM users u
             LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
             WHERE LOWER(u.email) IN (?)`,
            [validEmails]
        );
        rowsEmail.forEach((u) => {
            if (u.email) existingByEmail.set(u.email.toLowerCase(), u);
        });
    }

    parsedRows.forEach((r) => {
        if (r.status !== 'valid') return;
        if (!existingByEmail.has(r.email)) return;

        const existing = existingByEmail.get(r.email);
        if (existing.role === 'teacher') {
            r.status = 'conflict_email';
            r.existingUser = {
                id: existing.id,
                name: existing.name,
                email: existing.email,
                department: existing.department,
            };
            r.message = `Email giảng viên đã tồn tại (${existing.name}${existing.department ? ` - ${existing.department}` : ''})`;
        } else {
            r.status = 'conflict_role';
            r.existingUser = {
                id: existing.id,
                name: existing.name,
                role: existing.role,
            };
            r.message = `Email đang thuộc tài khoản vai trò ${existing.role === 'admin' ? 'Quản trị viên' : 'Sinh viên'} (Không thể ghi đè)`;
        }
    });

    const summary = {
        total: parsedRows.length,
        valid: parsedRows.filter((r) => r.status === 'valid').length,
        conflict: parsedRows.filter((r) => r.status === 'conflict_email').length,
        invalid: parsedRows.filter((r) => ['invalid', 'duplicate_in_file', 'conflict_role'].includes(r.status)).length,
    };

    return {
        success: true,
        summary,
        departments: Array.from(departmentSet).sort(),
        rows: parsedRows,
    };
}

/**
 * Thực thi nạp hàng loạt giảng viên vào cơ sở dữ liệu.
 */
async function executeTeacherBatchImport({ rows = [], onConflict = 'skip', defaultDepartment = '' }, adminId) {
    if (!Array.isArray(rows) || rows.length === 0) {
        const error = new Error('Danh sách giảng viên cần nạp rỗng.');
        error.statusCode = 400;
        throw error;
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const credentials = [];

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        for (const row of rows) {
            const name = String(row.name || '').trim();
            const email = String(row.email || '').trim().toLowerCase();
            const department = String(row.department || defaultDepartment || '').trim() || null;
            const phone = String(row.phone || '').trim() || null;

            if (!name || !email || !EMAIL_REGEX.test(email)) {
                skippedCount += 1;
                continue;
            }

            const [existing] = await connection.query(
                `SELECT u.id, u.name, u.email, u.role, tp.department
                 FROM users u
                 LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
                 WHERE LOWER(u.email) = ?
                 LIMIT 1`,
                [email]
            );

            if (existing.length > 0) {
                const user = existing[0];
                if (user.role !== 'teacher') {
                    skippedCount += 1;
                    credentials.push({
                        name: user.name,
                        department: '—',
                        email: user.email,
                        temporary_password: '(Bỏ qua - Email thuộc vai trò khác)',
                        status: 'skipped',
                    });
                    continue;
                }

                if (onConflict === 'update') {
                    await connection.query(
                        `UPDATE users
                         SET name = ?,
                             updated_at = NOW()
                         WHERE id = ?`,
                        [name, user.id]
                    );
                    await connection.query(
                        `INSERT INTO teacher_profiles (user_id, department, phone)
                         VALUES (?, ?, ?)
                         ON CONFLICT (user_id) DO UPDATE SET
                             department = COALESCE(EXCLUDED.department, teacher_profiles.department),
                             phone = COALESCE(EXCLUDED.phone, teacher_profiles.phone)`,
                        [user.id, department, phone]
                    );
                    updatedCount += 1;
                    credentials.push({
                        name,
                        department: department || user.department || '—',
                        email: user.email,
                        temporary_password: '(Mật khẩu hiện tại không đổi)',
                        status: 'updated',
                    });
                } else {
                    skippedCount += 1;
                    credentials.push({
                        name: user.name,
                        department: user.department || '—',
                        email: user.email,
                        temporary_password: '(Bỏ qua - Đã có sẵn)',
                        status: 'skipped',
                    });
                }
                continue;
            }

            const randomDigits = crypto.randomInt(100000, 1000000);
            const plainPassword = `GV@${randomDigits}`;
            const hashedPassword = await bcrypt.hash(plainPassword, 10);

            const [insertRes] = await connection.query(
                `INSERT INTO users (
                    name, email, password, role, status,
                    must_change_password, email_verified_at, created_by, created_at, updated_at
                 ) VALUES (?, ?, ?, 'teacher', 'active', TRUE, NOW(), ?, NOW(), NOW())
                 RETURNING id`,
                [name, email, hashedPassword, adminId]
            );

            const newUserId = Array.isArray(insertRes) && insertRes[0] ? insertRes[0].id : insertRes.insertId;

            await connection.query(
                `INSERT INTO teacher_profiles (user_id, department, phone)
                 VALUES (?, ?, ?)
                 ON CONFLICT (user_id) DO UPDATE SET
                     department = EXCLUDED.department,
                     phone = COALESCE(EXCLUDED.phone, teacher_profiles.phone)`,
                [newUserId, department, phone]
            );

            createdCount += 1;
            credentials.push({
                name,
                department: department || '—',
                email,
                temporary_password: plainPassword,
                status: 'created',
            });
        }

        await connection.commit();
    } catch (err) {
        if (connection) await connection.rollback();
        throw err;
    } finally {
        if (connection) connection.release();
    }

    return {
        success: true,
        message: `Đã nạp ${createdCount} tài khoản giảng viên mới${updatedCount > 0 ? `, cập nhật ${updatedCount} giảng viên` : ''}${skippedCount > 0 ? `, bỏ qua ${skippedCount} dòng` : ''}.`,
        stats: {
            createdCount,
            updatedCount,
            skippedCount,
            total: rows.length,
        },
        credentials,
    };
}

/**
 * Xuất file Excel Phiếu cấp tài khoản & Mật khẩu (.xlsx) bàn giao cho Giảng viên.
 */
async function generateTeacherVouchersWorkbook(credentials = [], options = {}) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Phiếu cấp tài khoản GV', {
        views: [{ showGridLines: true }],
    });

    const indigoHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF312E81' },
    };

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    ws.mergeCells('A1:G1');
    const titleCell = ws.getCell('A1');
    titleCell.value = options.title || 'PHIẾU BÀN GIAO TÀI KHOẢN VÀ MẬT KHẨU GIẢNG VIÊN';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF312E81' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    ws.mergeCells('A2:G2');
    const subCell = ws.getCell('A2');
    const dateStr = new Date().toLocaleDateString('vi-VN');
    subCell.value = `Đơn vị cấp: Phòng Đào tạo & Khảo thí  •  Ngày xuất phiếu: ${dateStr}  •  Người thực hiện: ${options.adminName || 'Quản trị viên'}`;
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 24;

    ws.mergeCells('A3:G3');
    const noteCell = ws.getCell('A3');
    noteCell.value = 'LƯU Ý BẢO MẬT: Giảng viên sử dụng Email công vụ để đăng nhập và BẮT BUỘC đổi mật khẩu cá nhân ở lần đăng nhập đầu tiên.';
    noteCell.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FFDC2626' } };
    noteCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.getRow(4).height = 8;

    const headers = [
        'STT',
        'Họ và tên giảng viên',
        'Khoa / Bộ môn',
        'Tên đăng nhập / Email',
        'Mật khẩu tạm thời',
        'Trạng thái',
        'Ghi chú',
    ];

    const headerRow = ws.getRow(5);
    headerRow.values = headers;
    headerRow.height = 28;

    headers.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = indigoHeaderFill;
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    credentials.forEach((c, idx) => {
        const rIndex = 6 + idx;
        const row = ws.getRow(rIndex);
        const statusText = c.status === 'created' ? 'Cấp mới' : (c.status === 'updated' ? 'Cập nhật' : 'Đã có sẵn');

        row.values = [
            idx + 1,
            c.name,
            c.department || '—',
            c.email,
            c.temporary_password,
            statusText,
            c.status === 'created' ? 'Bắt buộc đổi mật khẩu khi đăng nhập' : '',
        ];
        row.height = 24;

        for (let colIdx = 1; colIdx <= 7; colIdx += 1) {
            const cell = row.getCell(colIdx);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;

            if (colIdx === 1 || colIdx === 6) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIdx === 5) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.font = { name: 'Courier New', size: 10.5, bold: true, color: { argb: 'FF312E81' } };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }

            if (idx % 2 === 1) {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FFF8FAFC' },
                };
            }
        }
    });

    ws.columns = [
        { width: 7 },  // STT
        { width: 28 }, // Họ tên
        { width: 28 }, // Khoa / Bộ môn
        { width: 32 }, // Email
        { width: 22 }, // Mật khẩu
        { width: 16 }, // Trạng thái
        { width: 34 }, // Ghi chú
    ];

    return workbook;
}

module.exports = {
    generateTeacherTemplateWorkbook,
    readBatchBuffer,
    parseAndPreviewTeachers,
    executeTeacherBatchImport,
    generateTeacherVouchersWorkbook,
};
