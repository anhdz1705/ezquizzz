const crypto = require('crypto');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const db = require('../../infrastructure/database/pool');
const { ensureClassAccess, reconcileClassEnrollments, isSamePersonName } = require('./classes.service');

const MAX_ROSTER_FILE_BYTES = 5 * 1024 * 1024; // 5MB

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

/**
 * Trích xuất giá trị chuỗi thuần từ ô Excel (kể cả hyperlink, rich text, formula).
 */
function getCellValueAsString(cell) {
    if (cell === null || cell === undefined) return '';
    const val = cell.value;
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (val instanceof Date) {
            // YYYY-MM-DD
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
 * Chuẩn hóa ngày sinh thành định dạng YYYY-MM-DD hoặc null.
 */
function normalizeDateOfBirth(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (!str) return null;

    // Trường hợp YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        return str;
    }

    // Trường hợp DD/MM/YYYY hoặc DD-MM-YYYY
    const parts = str.split(/[/.-]/);
    if (parts.length === 3) {
        let [d, m, y] = parts;
        if (y.length === 2) y = `20${y}`;
        if (d.length === 1) d = `0${d}`;
        if (m.length === 1) m = `0${m}`;
        if (y.length === 4 && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
            return `${y}-${m}-${d}`;
        }
    }

    return null;
}

/**
 * Chuẩn hóa giới tính thành male / female / other / null.
 */
function normalizeGender(raw) {
    if (!raw) return null;
    const lower = String(raw).trim().toLowerCase();
    if (['nam', 'male', 'm'].includes(lower)) return 'male';
    if (['nữ', 'nu', 'female', 'f'].includes(lower)) return 'female';
    if (['khác', 'khac', 'other'].includes(lower)) return 'other';
    return lower.slice(0, 10);
}

/**
 * Tạo file Excel mẫu (.xlsx) để Giảng viên tải về nạp danh sách sinh viên.
 */
async function generateTemplateWorkbook({ classCode = '' } = {}) {
    const defaultClass = String(classCode || '').trim() || '22CT1';
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Danh sách sinh viên', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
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

    // Dòng 1: Tiêu đề biểu mẫu
    ws.mergeCells('A1:H1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'DANH SÁCH SINH VIÊN LỚP HỌC PHẦN (MẪU DÀNH CHO GIẢNG VIÊN)';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    // Dòng 2: Hướng dẫn
    ws.mergeCells('A2:H2');
    const guideCell = ws.getCell('A2');
    guideCell.value = 'Hướng dẫn: Giữ nguyên tiêu đề tại Dòng 4. MSSV gồm 10 chữ số (6 số đầu giống nhau, VD: 2251220067). Để trống Lớp sinh hoạt sẽ tự lấy theo lớp đã tạo; để trống Email sẽ tự tạo theo mẫu ten_mssv@dau.edu.vn.';
    guideCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF64748B' } };
    guideCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 22;

    // Dòng 3: Trống
    ws.getRow(3).height = 10;

    // Dòng 4: Tiêu đề các cột
    const headers = [
        'STT',
        'Mã sinh viên (*)',
        'Họ và tên (*)',
        'Ngày sinh',
        'Giới tính',
        'Lớp sinh hoạt',
        'Email sinh viên (ten_mssv@dau.edu.vn)',
        'Ghi chú',
    ];

    const headerRow = ws.getRow(4);
    headerRow.values = headers;
    headerRow.height = 30;

    headers.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    // Dữ liệu mẫu (Rows 5, 6, 7)
    const sampleData = [
        [1, '2251220067', 'Lê Ngọc Ánh', '15/08/2004', 'Nữ', defaultClass, 'anh_2251220067@dau.edu.vn', 'Lớp trưởng'],
        [2, '2251220068', 'Nguyễn Văn An', '20/11/2004', 'Nam', defaultClass, 'an_2251220068@dau.edu.vn', ''],
        [3, '2251220069', 'Trần Thị Bình', '05/03/2004', 'Nữ', '', '', 'Để trống Lớp & Email -> tự lấy theo lớp & ten_mssv@dau.edu.vn'],
    ];

    sampleData.forEach((rowValues, i) => {
        const row = ws.getRow(5 + i);
        row.values = rowValues;
        row.height = 22;

        const isEven = i % 2 === 1;
        const rowBg = isEven ? 'FFF8FAFC' : 'FFFFFFFF';

        for (let col = 1; col <= headers.length; col += 1) {
            const cell = row.getCell(col);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
            if (col === 1 || col === 2 || col === 4 || col === 5 || col === 6) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
        }
    });

    // Độ rộng các cột
    ws.columns = [
        { width: 8 },  // STT
        { width: 20 }, // Mã SV
        { width: 28 }, // Họ và tên
        { width: 16 }, // Ngày sinh
        { width: 14 }, // Giới tính
        { width: 20 }, // Lớp sinh hoạt
        { width: 34 }, // Email
        { width: 28 }, // Ghi chú
    ];

    // Trang tính 2: Hướng dẫn quy cách nạp danh sách sinh viên
    const guideSheet = workbook.addWorksheet('Hướng dẫn quy cách', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });
    guideSheet.getColumn(1).width = 26;
    guideSheet.getColumn(2).width = 18;
    guideSheet.getColumn(3).width = 58;
    guideSheet.getColumn(4).width = 30;

    guideSheet.mergeCells('A1:D1');
    const gTitle = guideSheet.getCell('A1');
    gTitle.value = 'HƯỚNG DẪN QUY CÁCH NẠP DANH SÁCH SINH VIÊN LỚP HỌC PHẦN';
    gTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF1E3A8A' } };
    gTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(1).height = 34;

    guideSheet.mergeCells('A2:D2');
    const gSub = guideSheet.getCell('A2');
    gSub.value = 'Hệ thống tự động đối chiếu định danh MSSV toàn trường, tự động khởi tạo tài khoản sinh viên mới và liên kết vào Lớp học phần.';
    gSub.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
    gSub.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(2).height = 22;

    guideSheet.getRow(3).height = 8;

    const gHeaders = ['Tên cột trong Excel', 'Mức độ yêu cầu', 'Quy cách & Cơ chế tự động của hệ thống', 'Ví dụ minh họa'];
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
        [
            'Mã sinh viên (*)',
            'Bắt buộc (*)',
            'Mã số sinh viên định danh duy nhất toàn trường (10 chữ số, 6 chữ số đầu theo khóa/ngành). Mỗi MSSV gắn với duy nhất 01 hồ sơ sinh viên; không được ghi danh 2 lớp của cùng một học phần trong cùng học kỳ.',
            '2251220067',
        ],
        [
            'Họ và tên (*)',
            'Bắt buộc (*)',
            'Họ và tên đầy đủ của sinh viên (tiếng Việt có dấu). Nếu MSSV đã tồn tại trên hệ thống, họ tên phải khớp với hồ sơ gốc của MSSV đó.',
            'Lê Ngọc Ánh',
        ],
        [
            'Ngày sinh',
            'Tùy chọn',
            'Nhập theo định dạng DD/MM/YYYY hoặc YYYY-MM-DD.',
            '15/08/2004',
        ],
        [
            'Giới tính',
            'Tùy chọn',
            'Chấp nhận các giá trị: Nam, Nữ, Khác.',
            'Nam / Nữ',
        ],
        [
            'Lớp sinh hoạt',
            'Tùy chọn',
            'Mã lớp niên khóa / lớp sinh hoạt. Nếu để trống, hệ thống tự động điền theo mã Lớp học phần đang nạp.',
            defaultClass,
        ],
        [
            'Email sinh viên',
            'Tùy chọn',
            'Email định danh theo chuẩn ten_mssv@dau.edu.vn. Nếu để trống, hệ thống tự động sinh từ Họ và tên + MSSV.',
            'anh_2251220067@dau.edu.vn',
        ],
    ];

    guideItems.forEach((item, index) => {
        const row = guideSheet.getRow(5 + index);
        row.values = item;
        row.height = 34;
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
 * Đọc buffer của request upload file Excel.
 */
async function readRosterBuffer(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_ROSTER_FILE_BYTES) {
            const error = new Error('File danh sách sinh viên vượt quá giới hạn 5MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/**
 * Phân tích và nạp danh sách sinh viên từ file Excel vào Lớp học phần.
 */
async function importRosterToClass(classId, userId, userRole, fileBuffer) {
    // 1. Kiểm tra quyền của giảng viên đối với lớp học phần
    const classRecord = await ensureClassAccess(classId, userId, userRole);

    if (!fileBuffer || fileBuffer.length === 0) {
        const error = new Error('File nạp danh sách không có dữ liệu hoặc bị lỗi.');
        error.statusCode = 400;
        throw error;
    }

    // 2. Đọc file qua ExcelJS
    const workbook = new ExcelJS.Workbook();
    try {
        await workbook.xlsx.load(fileBuffer);
    } catch {
        const error = new Error('Định dạng file không hợp lệ. Vui lòng sử dụng file Excel (.xlsx).');
        error.statusCode = 400;
        throw error;
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
        const error = new Error('File Excel không có trang tính (worksheet) nào.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Tìm dòng tiêu đề (quét 10 dòng đầu tiên)
    let headerRowIndex = -1;
    let colMap = {
        studentCode: -1,
        fullName: -1,
        dob: -1,
        gender: -1,
        cohortClass: -1,
        email: -1,
    };

    for (let r = 1; r <= Math.min(10, worksheet.rowCount); r += 1) {
        const row = worksheet.getRow(r);
        const currentRowMap = {
            studentCode: -1,
            fullName: -1,
            dob: -1,
            gender: -1,
            cohortClass: -1,
            email: -1,
        };
        const nonEmptyKeys = [];
        row.eachCell((cell, colNumber) => {
            const text = normalizeKey(getCellValueAsString(cell));
            if (!text) return;
            nonEmptyKeys.push(text);
            if (currentRowMap.studentCode === -1 && ['masinhvien', 'mssv', 'masv', 'studentid', 'studentcode'].some((k) => text.includes(k))) {
                currentRowMap.studentCode = colNumber;
            } else if (currentRowMap.fullName === -1 && (['hovaten', 'hoten', 'fullname', 'tensinhvien', 'tensv'].some((k) => text.includes(k)) || text === 'name')) {
                currentRowMap.fullName = colNumber;
            } else if (currentRowMap.dob === -1 && ['ngaysinh', 'dob', 'birthdate', 'ngaythangnamsinh'].some((k) => text.includes(k))) {
                currentRowMap.dob = colNumber;
            } else if (currentRowMap.gender === -1 && ['gioitinh', 'gender', 'phai'].some((k) => text.includes(k))) {
                currentRowMap.gender = colNumber;
            } else if (
                currentRowMap.cohortClass === -1
                && (
                    ['lopsinhhoat', 'lopquanly', 'lopsh', 'lopnienkhoa', 'cohort'].some((k) => text.includes(k))
                    || (['lophoc', 'lop'].some((k) => text.includes(k)) && !text.includes('hocphan') && !text.includes('hp'))
                )
            ) {
                currentRowMap.cohortClass = colNumber;
            } else if (currentRowMap.email === -1 && ['email', 'emailsinhvien', 'mail', 'thudientu', 'thuviendientu'].some((k) => text.includes(k))) {
                currentRowMap.email = colNumber;
            }
        });

        // Bỏ qua các dòng tiêu đề gộp ô (merged banner rows) nơi mọi ô đều cùng 1 chuỗi
        const uniqueKeys = new Set(nonEmptyKeys);
        if (uniqueKeys.size < 2) {
            continue;
        }

        if (
            currentRowMap.studentCode !== -1
            && currentRowMap.fullName !== -1
            && currentRowMap.studentCode !== currentRowMap.fullName
        ) {
            headerRowIndex = r;
            colMap = currentRowMap;
            break;
        }
    }

    if (headerRowIndex === -1) {
        const error = new Error('Không tìm thấy các cột tiêu đề bắt buộc: "Mã sinh viên", "Họ và tên". Vui lòng sử dụng file mẫu chuẩn.');
        error.statusCode = 400;
        throw error;
    }

    // 4. Trích xuất dữ liệu sinh viên từ các dòng tiếp theo
    const validStudents = [];
    const rowErrors = [];
    const seenCodes = new Set();
    const seenEmails = new Set();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const defaultCohortClass = classRecord.class_code ? String(classRecord.class_code).trim() : null;

    for (let r = headerRowIndex + 1; r <= worksheet.rowCount; r += 1) {
        const row = worksheet.getRow(r);
        const rawCode = getCellValueAsString(row.getCell(colMap.studentCode));
        const rawName = getCellValueAsString(row.getCell(colMap.fullName));
        const rawEmail = colMap.email !== -1 ? getCellValueAsString(row.getCell(colMap.email)) : '';
        const rawDob = colMap.dob !== -1 ? getCellValueAsString(row.getCell(colMap.dob)) : '';
        const rawGender = colMap.gender !== -1 ? getCellValueAsString(row.getCell(colMap.gender)) : '';
        const rawCohort = colMap.cohortClass !== -1 ? getCellValueAsString(row.getCell(colMap.cohortClass)) : '';

        // Dòng hoàn toàn trống thì bỏ qua
        if (!rawCode && !rawName && !rawEmail) {
            continue;
        }

        // Validate dòng dữ liệu
        if (!rawCode) {
            rowErrors.push(`Dòng ${r}: Thiếu mã sinh viên.`);
            continue;
        }
        if (!rawName) {
            rowErrors.push(`Dòng ${r} (${rawCode}): Thiếu họ và tên sinh viên.`);
            continue;
        }

        const normalizedCode = rawCode.trim().toUpperCase();
        const resolvedEmail = (rawEmail ? rawEmail.trim().toLowerCase() : '') || buildStudentDauEmail(rawName, normalizedCode);

        if (!resolvedEmail || !emailRegex.test(resolvedEmail)) {
            rowErrors.push(`Dòng ${r} (${rawCode}): Email không hợp lệ ("${rawEmail}").`);
            continue;
        }

        if (seenCodes.has(normalizedCode)) {
            rowErrors.push(`Dòng ${r}: Mã sinh viên "${normalizedCode}" bị lặp lại trong file.`);
            continue;
        }
        seenCodes.add(normalizedCode);

        const normalizedEmail = resolvedEmail.trim().toLowerCase();
        if (seenEmails.has(normalizedEmail)) {
            rowErrors.push(`Dòng ${r}: Email "${normalizedEmail}" bị trùng lặp trong file.`);
            continue;
        }
        seenEmails.add(normalizedEmail);

        validStudents.push({
            student_code: normalizedCode,
            full_name: rawName.trim(),
            email: normalizedEmail,
            dob: normalizeDateOfBirth(rawDob),
            gender: normalizeGender(rawGender),
            cohort_class: rawCohort && rawCohort.trim() ? rawCohort.trim() : defaultCohortClass,
        });
    }

    if (validStudents.length === 0) {
        const error = new Error(`Không tìm thấy dòng dữ liệu sinh viên hợp lệ nào trong file.${rowErrors.length ? ' Lỗi: ' + rowErrors.slice(0, 3).join(' ') : ''}`);
        error.statusCode = 400;
        throw error;
    }

    // 5. Tìm các tài khoản sinh viên & hồ sơ đã có trên hệ thống theo danh sách email hoặc mã sinh viên
    const emails = validStudents.map((s) => s.email);
    const studentCodes = validStudents.map((s) => s.student_code);
    const [[matchedUsers], [nonStudentEmailUsers], [existingEnrollments], [sameCourseConflicts]] = await Promise.all([
        db.query(
            `SELECT id, name, LOWER(email) AS email, student_code, cohort_class, must_change_password
             FROM users
             WHERE role = 'student'
               AND (LOWER(email) IN (${emails.map(() => '?').join(',')})
                    OR LOWER(COALESCE(student_code, '')) IN (${studentCodes.map(() => 'LOWER(?)').join(',')}))`,
            [...emails, ...studentCodes]
        ),
        db.query(
            `SELECT id, name, LOWER(email) AS email, role
             FROM users
             WHERE role <> 'student'
               AND LOWER(email) IN (${emails.map(() => '?').join(',')})`,
            emails
        ),
        db.query(
            `SELECT student_id, student_code, full_name, LOWER(email) AS email, dob, gender, cohort_class
             FROM class_enrollments
             WHERE LOWER(student_code) IN (${studentCodes.map(() => 'LOWER(?)').join(',')})
             ORDER BY updated_at DESC, id DESC`,
            studentCodes
        ),
        db.query(
            `SELECT ce.student_code, cc.class_code
             FROM class_enrollments ce
             JOIN course_classes cc ON cc.id = ce.class_id
             WHERE ce.status = 'enrolled'
               AND cc.course_id = ?
               AND cc.semester_id = ?
               AND cc.id <> ?
               AND LOWER(ce.student_code) IN (${studentCodes.map(() => 'LOWER(?)').join(',')})`,
            [classRecord.course_id, classRecord.semester_id, classId, ...studentCodes]
        ),
    ]);

    const nonStudentEmailMap = new Map();
    nonStudentEmailUsers.forEach((u) => {
        if (u.email) nonStudentEmailMap.set(u.email.toLowerCase(), u);
    });

    const emailToUser = new Map();
    const codeToUser = new Map();
    matchedUsers.forEach((u) => {
        if (u.email) emailToUser.set(u.email.toLowerCase(), u);
        if (u.student_code) codeToUser.set(u.student_code.toUpperCase(), u);
    });

    const codeToExistingEnrollment = new Map();
    existingEnrollments.forEach((en) => {
        const key = String(en.student_code || '').trim().toUpperCase();
        if (key && !codeToExistingEnrollment.has(key)) {
            codeToExistingEnrollment.set(key, en);
        }
    });

    const codeToSameCourseClass = new Map();
    sameCourseConflicts.forEach((row) => {
        const key = String(row.student_code || '').trim().toUpperCase();
        if (key) codeToSameCourseClass.set(key, row.class_code);
    });

    // Kiểm tra xung đột danh tính & trùng lớp cùng môn cùng kỳ trước khi ghi vào DB
    const verifiedStudents = [];
    for (const s of validStudents) {
        const codeKey = s.student_code.toUpperCase();
        const conflictClassCode = codeToSameCourseClass.get(codeKey);
        if (conflictClassCode) {
            rowErrors.push(
                `MSSV ${s.student_code} (${s.full_name}): Đã đăng ký học phần này tại lớp ${conflictClassCode} trong cùng học kỳ.`
            );
            continue;
        }

        const existingUser = codeToUser.get(codeKey);
        const existingEn = codeToExistingEnrollment.get(codeKey);
        const canonicalName = existingUser?.name || existingEn?.full_name || null;
        const canonicalEmail = existingUser?.email || existingEn?.email || null;
        const effectiveEmail = (canonicalEmail || s.email || '').toLowerCase();

        if (!existingUser && nonStudentEmailMap.has(effectiveEmail)) {
            const clash = nonStudentEmailMap.get(effectiveEmail);
            const roleLabel = clash.role === 'admin' ? 'Quản trị viên' : 'Giảng viên';
            rowErrors.push(
                `MSSV ${s.student_code} (${s.full_name}): Email "${effectiveEmail}" đã thuộc tài khoản ${roleLabel} (${clash.name}), không thể cấp cho sinh viên.`
            );
            continue;
        }

        if (canonicalName && !isSamePersonName(s.full_name, canonicalName)) {
            rowErrors.push(
                `MSSV ${s.student_code}: Xung đột danh tính — MSSV này thuộc về "${canonicalName}" (${canonicalEmail || 'đã có trên hệ thống'}), không khớp với tên "${s.full_name}" trong file.`
            );
            continue;
        }

        verifiedStudents.push({
            ...s,
            full_name: canonicalName || s.full_name,
            email: canonicalEmail || s.email,
            cohort_class: existingUser?.cohort_class || existingEn?.cohort_class || s.cohort_class,
            dob: s.dob || (existingEn?.dob ? String(existingEn.dob).slice(0, 10) : null),
            gender: s.gender || existingEn?.gender || null,
        });
    }

    if (verifiedStudents.length === 0) {
        const error = new Error(
            `Không có sinh viên nào hợp lệ để nạp vào lớp.${rowErrors.length ? ' Chi tiết: ' + rowErrors.slice(0, 3).join(' | ') : ''}`
        );
        error.statusCode = 409;
        throw error;
    }

    // 6. Thực hiện Import & Upsert vào bảng class_enrollments trong Transaction
    const connection = await db.getConnection();
    await connection.beginTransaction();

    let importedCount = 0;
    let updatedCount = 0;
    let autoCreatedCount = 0;
    let existingLinkedCount = 0;

    try {
        for (const s of verifiedStudents) {
            let user = codeToUser.get(s.student_code) || emailToUser.get(s.email) || null;
            let studentId = user ? user.id : null;
            let initialPassword = null;

            if (!studentId) {
                // Tự động cấp tài khoản sinh viên mới với mật khẩu tạm ngẫu nhiên (CSPRNG)
                const tempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
                const hashedPassword = await bcrypt.hash(tempPassword, 10);
                const [userResult] = await connection.query(
                    `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
                     VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
                     RETURNING id`,
                    [s.full_name, s.email, hashedPassword, s.student_code, s.cohort_class, userId]
                );
                const createdUser = Array.isArray(userResult) && userResult[0] ? userResult[0] : { id: userResult.insertId };
                studentId = createdUser.id;
                initialPassword = tempPassword;
                autoCreatedCount += 1;

                await connection.query(
                    `INSERT INTO student_profiles (user_id, join_date)
                     VALUES (?, CURRENT_DATE)
                     ON CONFLICT (user_id) DO NOTHING`,
                    [studentId]
                );

                const newUserRecord = {
                    id: studentId,
                    email: s.email,
                    student_code: s.student_code,
                    must_change_password: true,
                };
                codeToUser.set(s.student_code, newUserRecord);
                emailToUser.set(s.email, newUserRecord);
            } else {
                existingLinkedCount += 1;
            }

            const [existing] = await connection.query(
                `SELECT id, initial_password FROM class_enrollments
                 WHERE class_id = ? AND student_code = ?`,
                [classId, s.student_code]
            );

            if (existing.length > 0) {
                // Cập nhật sinh viên đã có
                await connection.query(
                    `UPDATE class_enrollments
                     SET full_name = ?,
                         email = ?,
                         dob = COALESCE(?, dob),
                         gender = COALESCE(?, gender),
                         cohort_class = COALESCE(?, cohort_class),
                         student_id = COALESCE(?, student_id),
                         initial_password = COALESCE(?, initial_password),
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?`,
                    [s.full_name, s.email, s.dob, s.gender, s.cohort_class, studentId, initialPassword, existing[0].id]
                );
                updatedCount += 1;
            } else {
                // Thêm mới
                await connection.query(
                    `INSERT INTO class_enrollments
                        (class_id, student_id, student_code, full_name, email, dob, gender, cohort_class, status, initial_password)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'enrolled', ?)`,
                    [classId, studentId, s.student_code, s.full_name, s.email, s.dob, s.gender, s.cohort_class, initialPassword]
                );
                importedCount += 1;
            }
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }

    const totalEnrolledLinked = existingLinkedCount + autoCreatedCount;

    return {
        success: true,
        message: `Nạp danh sách thành công: Thêm mới ${importedCount} sinh viên, Cập nhật ${updatedCount} sinh viên. Đã tự động cấp ${autoCreatedCount} tài khoản mới và liên kết ${existingLinkedCount} tài khoản có sẵn.`,
        summary: {
            classCode: classRecord.class_code,
            className: classRecord.class_name,
            totalProcessed: validStudents.length,
            importedCount,
            updatedCount,
            linkedAccountsCount: totalEnrolledLinked,
            autoCreatedCount,
            existingLinkedCount,
            errorsCount: rowErrors.length,
            errors: rowErrors.slice(0, 10),
        },
    };
}

/**
 * Xuất file Excel Phiếu bàn giao tài khoản & mật khẩu sinh viên của lớp học phần.
 */
async function generateCredentialsHandoutWorkbook(classId, userId, userRole) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);
    await reconcileClassEnrollments(classId, classRecord.class_code, userId);

    const [students] = await db.query(
        `SELECT ce.student_code,
                ce.full_name,
                ce.cohort_class,
                ce.email,
                ce.initial_password,
                u.must_change_password,
                u.status AS user_status,
                u.id AS user_id
         FROM class_enrollments ce
         LEFT JOIN LATERAL (
             SELECT u_inner.id, u_inner.must_change_password, u_inner.status
             FROM users u_inner
             WHERE u_inner.id = ce.student_id
                OR LOWER(u_inner.email) = LOWER(ce.email)
                OR (u_inner.student_code IS NOT NULL AND TRIM(u_inner.student_code) <> '' AND LOWER(u_inner.student_code) = LOWER(ce.student_code))
             ORDER BY CASE WHEN u_inner.id = ce.student_id THEN 0 ELSE 1 END, u_inner.id ASC
             LIMIT 1
         ) u ON TRUE
         WHERE ce.class_id = ? AND ce.status = 'enrolled'
         ORDER BY ce.student_code ASC`,
        [classId]
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Bàn giao tài khoản SV', {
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
    ws.mergeCells('A1:I1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'PHIẾU BÀN GIAO TÀI KHOẢN VÀ MẬT KHẨU SINH VIÊN';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 36;

    // Dòng 2: Thông tin lớp & môn
    ws.mergeCells('A2:I2');
    const subCell = ws.getCell('A2');
    subCell.value = `Lớp: ${classRecord.class_name} (${classRecord.class_code})  •  Học phần: ${classRecord.course_name} (${classRecord.course_code})  •  Học kỳ: ${classRecord.semester_name}`;
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 24;

    // Dòng 3: Giảng viên & Ghi chú bảo mật
    ws.mergeCells('A3:I3');
    const guideCell = ws.getCell('A3');
    const printDate = new Date().toLocaleDateString('vi-VN');
    guideCell.value = `Giảng viên phụ trách: ${classRecord.teacher_name} (${classRecord.teacher_email})  •  Ngày xuất phiếu: ${printDate}  •  Sinh viên bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.`;
    guideCell.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
    guideCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(3).height = 22;

    ws.getRow(4).height = 8;

    // Dòng 5: Cột tiêu đề
    const headers = [
        'STT',
        'Mã sinh viên (MSSV)',
        'Họ và tên',
        'Lớp sinh hoạt',
        'Email sinh viên',
        'Tên đăng nhập',
        'Mật khẩu ban đầu',
        'Trạng thái tài khoản',
        'Ghi chú',
    ];

    const headerRow = ws.getRow(5);
    headerRow.values = headers;
    headerRow.height = 28;

    headers.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    // Dòng dữ liệu
    students.forEach((s, idx) => {
        const rowIndex = 6 + idx;
        const row = ws.getRow(rowIndex);
        const isEven = idx % 2 === 1;
        const rowBg = isEven ? 'FFF8FAFC' : 'FFFFFFFF';

        let passwordDisplay = '—';
        let statusDisplay = 'Chưa liên kết';

        if (s.user_id) {
            if (s.must_change_password) {
                passwordDisplay = s.initial_password || 'Mật khẩu ban đầu (Chờ đổi)';
                statusDisplay = 'Mật khẩu tạm (Chờ đổi)';
            } else {
                passwordDisplay = '•••••••• (Đã kích hoạt)';
                statusDisplay = 'Đã kích hoạt';
            }
        }

        row.values = [
            idx + 1,
            s.student_code,
            s.full_name,
            s.cohort_class || '—',
            s.email,
            s.student_code,
            passwordDisplay,
            statusDisplay,
            s.must_change_password ? 'Bắt buộc đổi MK lần đầu' : 'Đã đổi mật khẩu cá nhân',
        ];
        row.height = 22;

        for (let col = 1; col <= headers.length; col += 1) {
            const cell = row.getCell(col);
            cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };

            if ([1, 2, 4, 6, 7, 8].includes(col)) {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else {
                cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }

            if (col === 7 && s.must_change_password && s.initial_password) {
                cell.font = { name: 'Consolas', size: 10, bold: true, color: { argb: 'FF2563EB' } };
            }
        }
    });

    // Chiều rộng cột
    ws.columns = [
        { width: 6 },  // STT
        { width: 22 }, // MSSV
        { width: 26 }, // Họ tên
        { width: 16 }, // Lớp SH
        { width: 30 }, // Email
        { width: 20 }, // Tên đăng nhập
        { width: 24 }, // Mật khẩu
        { width: 24 }, // Trạng thái
        { width: 26 }, // Ghi chú
    ];

    return workbook;
}

module.exports = {
    generateTemplateWorkbook,
    readRosterBuffer,
    importRosterToClass,
    generateCredentialsHandoutWorkbook,
};

