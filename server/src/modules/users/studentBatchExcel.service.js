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

/**
 * Chuẩn hóa email sinh viên theo định dạng trường Đại học Kiến trúc Đà Nẵng (DAU):
 * ten_mssv@dau.edu.vn (VD: "Lê Ngọc Ánh" + "2251220067" -> "anh_2251220067@dau.edu.vn")
 */
function buildStudentDauEmail(fullName = '', studentCode = '') {
    const code = String(studentCode || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const words = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    const rawGivenName = words.length > 0 ? words[words.length - 1] : '';
    const givenName = rawGivenName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (givenName && code) {
        return `${givenName}_${code}@dau.edu.vn`;
    }
    if (code) {
        return `${code}@dau.edu.vn`;
    }
    return '';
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
 * Tạo file Excel mẫu chuẩn (.xlsx) để Admin tải về nạp danh sách sinh viên.
 */
async function generateTemplateWorkbook() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Danh sách sinh viên', {
        views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    });

    const navyHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
    };

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    // Dòng 1: Tiêu đề lớn
    ws.mergeCells('A1:G1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'DANH SÁCH CẤP TÀI KHOẢN SINH VIÊN HỆ THỐNG (MẪU DÀNH CHO QUẢN TRỊ VIÊN)';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    // Dòng 2: Hướng dẫn
    ws.mergeCells('A2:G2');
    const subCell = ws.getCell('A2');
    subCell.value = 'Hệ thống Khảo thí & Đánh giá Chuẩn đầu ra OBE  •  Mẫu nạp tài khoản sinh viên hàng loạt cho Quản trị viên';
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 24;

    // Dòng 3: Ghi chú trường dữ liệu
    ws.mergeCells('A3:G3');
    const noteCell = ws.getCell('A3');
    noteCell.value = 'Hướng dẫn: Cột có dấu (*) là bắt buộc. MSSV gồm 10 chữ số (6 số đầu giống nhau, VD: 2251220067). Email có dạng ten_mssv@dau.edu.vn (nếu để trống sẽ tự động tạo).';
    noteCell.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
    noteCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.getRow(4).height = 10;

    // Dòng 5: Cột tiêu đề
    const headers = [
        'STT',
        'Mã sinh viên (MSSV) *',
        'Họ và tên sinh viên *',
        'Lớp sinh hoạt (VD: 22CT1) *',
        'Email sinh viên (ten_mssv@dau.edu.vn)',
        'Số điện thoại (Tùy chọn)',
        'Ghi chú',
    ];

    const headerRow = ws.getRow(5);
    headerRow.values = headers;
    headerRow.height = 30;

    headers.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    // Dữ liệu mẫu (3 dòng — dùng dải MSSV mẫu mới để dễ chạy thử nghiệm / demo)
    const sampleData = [
        [1, '2251228001', 'Nguyễn Minh Khôi', '22CT1', 'khoi_2251228001@dau.edu.vn', '0912345678', 'Sinh viên chính quy'],
        [2, '2251228002', 'Lê Thảo Vy', '22CT1', 'vy_2251228002@dau.edu.vn', '0923456789', 'Lớp trưởng'],
        [3, '2251228003', 'Trần Quốc Bảo', '22CT2', '', '0934567890', 'Để trống Email -> tự động tạo bao_2251228003@dau.edu.vn'],
    ];

    sampleData.forEach((row, rowIdx) => {
        const dataRow = ws.getRow(6 + rowIdx);
        dataRow.values = row;
        dataRow.height = 24;

        row.forEach((_, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;
            if (colIdx === 0 || colIdx === 1 || colIdx === 3 || colIdx === 5) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
        });
    });

    ws.columns = [
        { width: 8 },  // STT
        { width: 24 }, // MSSV
        { width: 28 }, // Họ tên
        { width: 26 }, // Lớp sinh hoạt
        { width: 34 }, // Email
        { width: 22 }, // SĐT
        { width: 36 }, // Ghi chú
    ];

    // Sheet 2: Hướng dẫn quy cách nhập liệu
    const guideSheet = workbook.addWorksheet('Hướng dẫn quy cách', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });
    guideSheet.getColumn(1).width = 28;
    guideSheet.getColumn(2).width = 18;
    guideSheet.getColumn(3).width = 58;
    guideSheet.getColumn(4).width = 30;

    guideSheet.mergeCells('A1:D1');
    const gTitle = guideSheet.getCell('A1');
    gTitle.value = 'HƯỚNG DẪN QUY CÁCH NẠP DANH SÁCH SINH VIÊN HỆ THỐNG';
    gTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF1E3A8A' } };
    gTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(1).height = 34;

    guideSheet.mergeCells('A2:D2');
    const gSub = guideSheet.getCell('A2');
    gSub.value = 'Hệ thống tự động kiểm tra trùng MSSV / Email, khởi tạo mật khẩu tạm thời (SV@xxxxxx) và xuất phiếu bàn giao tài khoản.';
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
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const guideItems = [
        ['Mã sinh viên (MSSV) *', 'Bắt buộc (*)', 'Mã số sinh viên duy nhất toàn trường (10 chữ số, VD: 2251228001).', '2251228001'],
        ['Họ và tên sinh viên *', 'Bắt buộc (*)', 'Họ và tên đầy đủ có dấu tiếng Việt của sinh viên.', 'Nguyễn Minh Khôi'],
        ['Lớp sinh hoạt *', 'Khuyên dùng', 'Mã lớp niên khóa / lớp sinh hoạt (VD: 22CT1). Có thể điền hoặc gán mặc định trên màn hình nạp.', '22CT1'],
        ['Email sinh viên', 'Tùy chọn', 'Định dạng email hợp lệ (VD: ten_mssv@dau.edu.vn). Nếu để trống, hệ thống tự sinh từ Tên + MSSV.', 'khoi_2251228001@dau.edu.vn'],
        ['Số điện thoại', 'Tùy chọn', 'Số điện thoại liên hệ của sinh viên.', '0912345678'],
        ['Ghi chú', 'Tùy chọn', 'Thông tin ghi chú thêm (Lớp trưởng, Chính quy...).', 'Sinh viên chính quy'],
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
 * Đọc buffer từ stream upload.
 */
async function readBatchBuffer(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BATCH_FILE_BYTES) {
            const error = new Error('File danh sách sinh viên vượt quá giới hạn 10MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/**
 * Phân tích và xem trước file nạp danh sách sinh viên (Preview & Validate).
 */
async function parseAndPreviewStudents(fileBuffer) {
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

    // 1. Tìm dòng header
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

        // Bỏ qua các dòng tiêu đề gộp ô (merged banner rows) nơi mọi ô có cùng nội dung
        const uniqueKeys = new Set(normalizedValues.map((v) => v.key));
        if (uniqueKeys.size < 2) return;

        const candidateMap = {};
        normalizedValues.forEach((v) => {
            if (!candidateMap.student_code && ['mssv', 'masinhvien', 'masv', 'studentcode', 'studentid'].some((k) => v.key.includes(k))) {
                candidateMap.student_code = v.colNumber;
            } else if (!candidateMap.name && (['hovaten', 'hoten', 'tensinhvien', 'fullname', 'tensv'].some((k) => v.key.includes(k)) || v.key === 'name')) {
                candidateMap.name = v.colNumber;
            } else if (
                !candidateMap.cohort_class
                && (
                    ['lopsinhhoat', 'lopsh', 'lopnienkhoa', 'cohort'].some((k) => v.key.includes(k))
                    || (['lophoc', 'lop'].some((k) => v.key.includes(k)) && !v.key.includes('hocphan') && !v.key.includes('hp'))
                )
            ) {
                candidateMap.cohort_class = v.colNumber;
            } else if (!candidateMap.email && ['email', 'mail', 'thudientu', 'thuviendientu'].some((k) => v.key.includes(k))) {
                candidateMap.email = v.colNumber;
            } else if (!candidateMap.phone && ['sodienthoai', 'sdt', 'phone', 'dienthoai'].some((k) => v.key.includes(k))) {
                candidateMap.phone = v.colNumber;
            } else if (!candidateMap.note && ['ghichu', 'note'].some((k) => v.key.includes(k))) {
                candidateMap.note = v.colNumber;
            }
        });

        if (candidateMap.student_code && candidateMap.name && candidateMap.student_code !== candidateMap.name) {
            headerRowIndex = rowNumber;
            colMap = candidateMap;
        }
    });

    if (headerRowIndex === -1 || !colMap.student_code || !colMap.name) {
        const error = new Error(
            'Không tìm thấy dòng tiêu đề hợp lệ trong file Excel. Vui lòng đảm bảo bảng có các cột: "Mã sinh viên" và "Họ và tên".'
        );
        error.statusCode = 400;
        throw error;
    }

    // 2. Đọc các dòng dữ liệu
    const parsedRows = [];
    const seenMssv = new Set();
    const cohortClassSet = new Set();

    ws.eachRow((row, rowNumber) => {
        if (rowNumber <= headerRowIndex) return;

        const studentCodeRaw = colMap.student_code ? getCellValueAsString(row.getCell(colMap.student_code)) : '';
        const nameRaw = colMap.name ? getCellValueAsString(row.getCell(colMap.name)) : '';
        const cohortClassRaw = colMap.cohort_class ? getCellValueAsString(row.getCell(colMap.cohort_class)) : '';
        const emailRaw = colMap.email ? getCellValueAsString(row.getCell(colMap.email)) : '';
        const phoneRaw = colMap.phone ? getCellValueAsString(row.getCell(colMap.phone)) : '';
        const noteRaw = colMap.note ? getCellValueAsString(row.getCell(colMap.note)) : '';

        // Bỏ qua dòng trống hoàn toàn
        if (!studentCodeRaw && !nameRaw && !emailRaw) return;

        const studentCode = studentCodeRaw.trim().toUpperCase();
        const name = nameRaw.trim();
        const cohortClass = cohortClassRaw.trim().toUpperCase();
        const email = emailRaw.trim().toLowerCase() || buildStudentDauEmail(name, studentCode);

        if (cohortClass) {
            cohortClassSet.add(cohortClass);
        }

        const item = {
            rowIndex: rowNumber,
            student_code: studentCode,
            name,
            cohort_class: cohortClass,
            email,
            phone: phoneRaw.trim(),
            note: noteRaw.trim(),
            status: 'valid',
            message: 'Hợp lệ',
        };

        if (!studentCode) {
            item.status = 'invalid';
            item.message = 'Thiếu Mã sinh viên (MSSV)';
        } else if (!name) {
            item.status = 'invalid';
            item.message = 'Thiếu Họ và tên sinh viên';
        } else if (!email || !EMAIL_REGEX.test(email)) {
            item.status = 'invalid';
            item.message = `Định dạng Email không hợp lệ (${emailRaw.trim() || 'trống'})`;
        } else if (seenMssv.has(studentCode)) {
            item.status = 'duplicate_in_file';
            item.message = `MSSV [${studentCode}] bị lặp lại trong file tải lên`;
        } else {
            seenMssv.add(studentCode);
        }

        parsedRows.push(item);
    });

    if (parsedRows.length === 0) {
        const error = new Error('File Excel không có dòng dữ liệu sinh viên nào dưới dòng tiêu đề.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Đối chiếu CSDL để phát hiện trùng MSSV hoặc Email
    const validCodes = parsedRows
        .filter((r) => r.status === 'valid')
        .map((r) => r.student_code);

    const validEmails = parsedRows
        .filter((r) => r.status === 'valid' && r.email)
        .map((r) => r.email);

    let existingByCode = new Map();
    let existingByEmail = new Map();

    if (validCodes.length > 0) {
        const [rowsCode] = await db.query(
            `SELECT id, student_code, email, name, cohort_class, status
             FROM users
             WHERE UPPER(student_code) IN (?)`,
            [validCodes]
        );
        rowsCode.forEach((u) => {
            if (u.student_code) existingByCode.set(u.student_code.toUpperCase(), u);
        });
    }

    if (validEmails.length > 0) {
        const [rowsEmail] = await db.query(
            `SELECT id, student_code, email, name, cohort_class, status
             FROM users
             WHERE LOWER(email) IN (?)`,
            [validEmails]
        );
        rowsEmail.forEach((u) => {
            if (u.email) existingByEmail.set(u.email.toLowerCase(), u);
        });
    }

    parsedRows.forEach((r) => {
        if (r.status !== 'valid') return;

        if (existingByCode.has(r.student_code)) {
            const existing = existingByCode.get(r.student_code);
            r.status = 'conflict_mssv';
            r.existingUser = {
                id: existing.id,
                name: existing.name,
                email: existing.email,
                cohort_class: existing.cohort_class,
            };
            r.message = `MSSV đã tồn tại trên hệ thống (${existing.name} - ${existing.cohort_class || 'chưa gán lớp'})`;
        } else if (r.email && existingByEmail.has(r.email)) {
            const existing = existingByEmail.get(r.email);
            if (existing.student_code !== r.student_code) {
                r.status = 'conflict_email';
                r.existingUser = {
                    id: existing.id,
                    name: existing.name,
                    student_code: existing.student_code,
                };
                r.message = `Email đã thuộc về tài khoản khác (MSSV: ${existing.student_code || 'N/A'})`;
            }
        }
    });

    const summary = {
        total: parsedRows.length,
        valid: parsedRows.filter((r) => r.status === 'valid').length,
        conflict: parsedRows.filter((r) => r.status === 'conflict_mssv' || r.status === 'conflict_email').length,
        invalid: parsedRows.filter((r) => r.status === 'invalid' || r.status === 'duplicate_in_file').length,
    };

    return {
        success: true,
        summary,
        cohortClasses: Array.from(cohortClassSet).sort(),
        rows: parsedRows,
    };
}

/**
 * Thực thi nạp hàng loạt sinh viên vào cơ sở dữ liệu.
 */
async function executeBatchImport({ rows = [], onConflict = 'skip', defaultCohortClass = '' }, adminId) {
    if (!Array.isArray(rows) || rows.length === 0) {
        const error = new Error('Danh sách sinh viên cần nạp rỗng.');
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
            const studentCode = String(row.student_code || '').trim().toUpperCase();
            const name = String(row.name || '').trim();
            const cohortClass = String(row.cohort_class || defaultCohortClass || '').trim().toUpperCase() || null;
            let email = String(row.email || '').trim().toLowerCase();

            if (!studentCode || !name) {
                skippedCount += 1;
                continue;
            }

            // Tự sinh email theo chuẩn ten_mssv@dau.edu.vn nếu trống hoặc không hợp lệ
            if (!email || !EMAIL_REGEX.test(email)) {
                email = buildStudentDauEmail(name, studentCode);
            }
            if (!email || !EMAIL_REGEX.test(email)) {
                skippedCount += 1;
                continue;
            }

            // Kiểm tra xem MSSV đã tồn tại chưa
            const [existing] = await connection.query(
                `SELECT id, name, email, student_code, cohort_class FROM users WHERE UPPER(student_code) = ?`,
                [studentCode]
            );

            if (existing.length > 0) {
                const user = existing[0];
                if (onConflict === 'update') {
                    await connection.query(
                        `UPDATE users
                         SET name = ?,
                             cohort_class = COALESCE(?, cohort_class),
                             updated_at = NOW()
                         WHERE id = ?`,
                        [name, cohortClass, user.id]
                    );
                    updatedCount += 1;
                    credentials.push({
                        student_code: studentCode,
                        name,
                        cohort_class: cohortClass || user.cohort_class || '—',
                        email: user.email,
                        temporary_password: '(Mật khẩu hiện tại không đổi)',
                        status: 'updated',
                    });
                } else {
                    skippedCount += 1;
                    credentials.push({
                        student_code: studentCode,
                        name: user.name,
                        cohort_class: user.cohort_class || '—',
                        email: user.email,
                        temporary_password: '(Bỏ qua - Đã có sẵn)',
                        status: 'skipped',
                    });
                }
                continue;
            }

            // Tạo mật khẩu tạm ngẫu nhiên (CSPRNG): SV@ + 6 số dễ đọc
            const randomDigits = crypto.randomInt(100000, 1000000);
            const plainPassword = `SV@${randomDigits}`;
            const hashedPassword = await bcrypt.hash(plainPassword, 10);

            // Kiểm tra tránh trùng email với tài khoản khác
            let effectiveEmail = email;
            const [emailClash] = await connection.query(
                `SELECT id FROM users WHERE LOWER(email) = ?`,
                [effectiveEmail]
            );
            if (emailClash.length > 0) {
                const baseEmail = buildStudentDauEmail(name, studentCode);
                const localPart = baseEmail.split('@')[0] || studentCode.toLowerCase();
                effectiveEmail = `${localPart}.${Date.now().toString().slice(-4)}@dau.edu.vn`;
            }

            const [insertRes] = await connection.query(
                `INSERT INTO users (
                    name, email, password, role, status,
                    student_code, cohort_class, must_change_password,
                    email_verified_at, created_by, created_at, updated_at
                 ) VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, NOW(), ?, NOW(), NOW())
                 RETURNING id`,
                [name, effectiveEmail, hashedPassword, studentCode, cohortClass, adminId]
            );

            const newUserId = Array.isArray(insertRes) && insertRes[0] ? insertRes[0].id : insertRes.insertId;

            // Tạo profile sinh viên
            await connection.query(
                `INSERT INTO student_profiles (user_id)
                 VALUES (?)
                 ON CONFLICT (user_id) DO NOTHING`,
                [newUserId]
            );

            createdCount += 1;
            credentials.push({
                student_code: studentCode,
                name,
                cohort_class: cohortClass || '—',
                email: effectiveEmail,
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
        message: `Đã nạp ${createdCount} tài khoản sinh viên mới${updatedCount > 0 ? `, cập nhật ${updatedCount} sinh viên` : ''}${skippedCount > 0 ? `, bỏ qua ${skippedCount} sinh viên` : ''}.`,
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
 * Xuất file Excel Phiếu cấp tài khoản & Mật khẩu (.xlsx) để phát cho sinh viên.
 */
async function generateAccountVouchersWorkbook(credentials = [], options = {}) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Phiếu cấp tài khoản SV', {
        views: [{ showGridLines: true }],
    });

    const navyHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
    };

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    // Dòng 1: Tiêu đề
    ws.mergeCells('A1:H1');
    const titleCell = ws.getCell('A1');
    titleCell.value = options.title || 'PHIẾU BÀN GIAO TÀI KHOẢN VÀ MẬT KHẨU SINH VIÊN';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    // Dòng 2: Phụ đề
    ws.mergeCells('A2:H2');
    const subCell = ws.getCell('A2');
    const dateStr = new Date().toLocaleDateString('vi-VN');
    subCell.value = `Đơn vị cấp: Phòng Đào tạo / Ban Quản trị  •  Ngày xuất phiếu: ${dateStr}  •  Người thực hiện: ${options.adminName || 'Quản trị viên'}`;
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 24;

    // Dòng 3: Ghi chú bảo mật
    ws.mergeCells('A3:H3');
    const noteCell = ws.getCell('A3');
    noteCell.value = 'LƯU Ý BẢO MẬT: Sinh viên dùng MSSV hoặc Email để đăng nhập và BẮT BUỘC đổi mật khẩu ở lần đăng nhập đầu tiên.';
    noteCell.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FFDC2626' } };
    noteCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.getRow(4).height = 8;

    // Dòng 5: Cột tiêu đề
    const headers = [
        'STT',
        'Mã sinh viên (MSSV)',
        'Họ và tên sinh viên',
        'Lớp sinh hoạt',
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
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    // Điền dữ liệu
    credentials.forEach((c, idx) => {
        const rIndex = 6 + idx;
        const row = ws.getRow(rIndex);

        const statusText = c.status === 'created' ? 'Cấp mới' : (c.status === 'updated' ? 'Cập nhật' : 'Đã có sẵn');

        row.values = [
            idx + 1,
            c.student_code,
            c.name,
            c.cohort_class || '—',
            c.email,
            c.temporary_password,
            statusText,
            c.status === 'created' ? 'Bắt buộc đổi mật khẩu khi đăng nhập' : '',
        ];
        row.height = 24;

        for (let colIdx = 1; colIdx <= 8; colIdx += 1) {
            const cell = row.getCell(colIdx);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;

            if ([1, 2, 4, 7].includes(colIdx)) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIdx === 6) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.font = { name: 'Courier New', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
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
        { width: 22 }, // MSSV
        { width: 28 }, // Họ tên
        { width: 18 }, // Lớp
        { width: 34 }, // Email
        { width: 22 }, // Mật khẩu
        { width: 16 }, // Trạng thái
        { width: 34 }, // Ghi chú
    ];

    return workbook;
}

module.exports = {
    generateTemplateWorkbook,
    readBatchBuffer,
    parseAndPreviewStudents,
    executeBatchImport,
    generateAccountVouchersWorkbook,
};
