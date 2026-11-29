const ExcelJS = require('exceljs');
const db = require('../../infrastructure/database/pool');

const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_EXCEL_ROWS = 500;

function normalizeKey(value = '') {
    return String(value ?? '')
        .replace(/^\uFEFF/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function getCellValueAsString(cell) {
    if (cell === null || cell === undefined) return '';
    const val = cell.value;
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (val instanceof Date) {
            return val.toISOString().split('T')[0];
        }
        if (val.text !== undefined) return String(val.text).trim();
        if (val.result !== undefined) return String(val.result).trim();
        if (Array.isArray(val.richText)) {
            return val.richText.map((item) => item.text || '').join('').trim();
        }
    }
    return String(val).trim();
}

const ALIASES = {
    content: ['content', 'question', 'question_text', 'noi_dung', 'noi_dung_cau_hoi', 'cau_hoi'],
    category: ['category', 'category_id', 'category_name', 'category_slug', 'danh_muc'],
    difficulty: ['difficulty', 'do_kho', 'muc_do'],
    topic: ['topic', 'chu_de'],
    correct: ['correct', 'correct_option', 'correct_answer', 'answer', 'dap_an_dung', 'dap_an'],
    explanation: ['explanation', 'explain', 'giai_thich', 'loi_giai', 'giai_thich_loi_giai'],
    questionType: ['question_type', 'type', 'loai_cau_hoi'],
    course: ['course', 'course_code', 'course_id', 'hoc_phan', 'ma_hoc_phan'],
    clo: ['clo', 'clo_code', 'chuan_dau_ra', 'ma_clo'],
    bloom: ['bloom', 'bloom_level', 'bac_nhan_thuc', 'thang_bloom', 'bac_bloom', 'level'],
};

function getHeaderMap(cells) {
    const normalized = cells.map(normalizeKey);
    const find = (aliases) => normalized.findIndex((key) => aliases.includes(key));
    const optionIndexes = normalized
        .map((key, index) => ({ key, index }))
        .filter(({ key }) => /^(option|answer|dap_an|lua_chon|phuong_an)_?[a-h1-8]$/.test(key))
        .map(({ key, index }) => {
            const suffix = key.match(/([a-h1-8])$/)?.[1] || '1';
            return {
                index,
                originalIndex: /^[a-h]$/.test(suffix)
                    ? suffix.charCodeAt(0) - 97
                    : Number(suffix) - 1,
            };
        });
    if (find(ALIASES.content) === -1 || optionIndexes.length === 0) return null;
    return {
        content: find(ALIASES.content),
        category: find(ALIASES.category),
        difficulty: find(ALIASES.difficulty),
        topic: find(ALIASES.topic),
        correct: find(ALIASES.correct),
        explanation: find(ALIASES.explanation),
        questionType: find(ALIASES.questionType),
        course: find(ALIASES.course),
        clo: find(ALIASES.clo),
        bloom: find(ALIASES.bloom),
        optionIndexes,
    };
}

function getCorrectIndexes(value) {
    return new Set(
        String(value || 'A')
            .split(/[|;,\s]+/)
            .map((token) => token.trim().toUpperCase())
            .filter(Boolean)
            .map((token) => (/^[A-H]$/.test(token) ? token.charCodeAt(0) - 65 : Number(token) - 1))
            .filter((index) => Number.isInteger(index) && index >= 0)
    );
}

function normalizeDifficulty(value) {
    const normalized = normalizeKey(value);
    if (['easy', 'de'].includes(normalized)) return 'easy';
    if (['hard', 'kho'].includes(normalized)) return 'hard';
    return 'medium';
}

function normalizeBloomLevel(value) {
    if (!value) return null;
    const normalized = normalizeKey(value);
    if (['remember', 'c1', 'nho', 'biet', 'nhan_biet'].includes(normalized) || /^c1(_|$)/.test(normalized) || normalized.includes('remember')) return 'remember';
    if (['understand', 'c2', 'hieu', 'thong_hieu'].includes(normalized) || /^c2(_|$)/.test(normalized) || normalized.includes('understand')) return 'understand';
    if (['apply', 'c3', 'van_dung', 'ap_dung'].includes(normalized) || /^c3(_|$)/.test(normalized) || normalized.includes('apply')) return 'apply';
    if (['analyze', 'c4', 'phan_tich'].includes(normalized) || /^c4(_|$)/.test(normalized) || normalized.includes('analyze')) return 'analyze';
    if (['evaluate', 'c5', 'danh_gia'].includes(normalized) || /^c5(_|$)/.test(normalized) || normalized.includes('evaluate')) return 'evaluate';
    if (['create', 'c6', 'tao_lap', 'sang_tao'].includes(normalized) || /^c6(_|$)/.test(normalized) || normalized.includes('create')) return 'create';
    return null;
}

function parseCloCodes(value) {
    if (!value || typeof value !== 'string') return [];
    const tokens = value.split(/[;,|]+/).map((t) => t.trim()).filter(Boolean);
    const result = [];
    for (const token of tokens) {
        if (token.includes(':')) {
            const [code, weightStr] = token.split(':');
            const weight = Number(weightStr) || 100;
            if (code.trim()) result.push({ code: code.trim().toUpperCase(), weight });
        } else {
            result.push({ code: token.trim().toUpperCase(), weight: 100 });
        }
    }
    if (result.length > 1) {
        const sum = result.reduce((s, c) => s + c.weight, 0);
        if (sum === result.length * 100) {
            const equalWeight = Math.round((100 / result.length) * 100) / 100;
            result.forEach((c, idx) => {
                c.weight = idx === result.length - 1 ? 100 - (equalWeight * (result.length - 1)) : equalWeight;
            });
        }
    }
    return result;
}

function normalizeQuestionType(value, correctCount) {
    const normalized = normalizeKey(value);
    if (['multiple_choice', 'multiple', 'nhieu_dap_an', 'nhieu_lua_chon'].includes(normalized)) return 'multiple_choice';
    if (['true_false', 'boolean', 'dung_sai'].includes(normalized)) return 'true_false';
    if (['fill_blank', 'text', 'dien_khuyet'].includes(normalized)) return 'fill_blank';
    if (['single_choice', 'single', 'mot_dap_an', 'mot_lua_chon'].includes(normalized)) return 'single_choice';
    return correctCount > 1 ? 'multiple_choice' : 'single_choice';
}

async function readExcelBuffer(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_EXCEL_BYTES) {
            const error = new Error('File Excel vượt quá giới hạn dung lượng 5MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) {
        const error = new Error('Vui lòng tải lên file Excel (.xlsx) hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return buffer;
}

async function loadAllowedCategories(teacherId, connection) {
    const [rows] = await connection.query(
        `SELECT id, name, slug
         FROM quiz_categories
         WHERE is_active = TRUE
           AND (scope = 'system' OR (scope = 'teacher' AND created_by = ?))
         ORDER BY CASE WHEN scope = 'system' THEN 0 ELSE 1 END, id ASC`,
        [teacherId]
    );
    const lookup = new Map();
    rows.forEach((row) => {
        lookup.set(String(row.id), row.id);
        lookup.set(normalizeKey(row.name), row.id);
        lookup.set(normalizeKey(row.slug), row.id);
    });
    return { rows, lookup };
}

async function loadAllowedCoursesAndClos(teacherId, connection = db) {
    const [courses] = await connection.query(
        `SELECT c.id, c.code, c.name
         FROM courses c
         LEFT JOIN users u ON u.id = ?
         WHERE c.status = 'active'
           AND (
               c.created_by = ?
               OR u.role = 'admin'
               OR EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta
                   WHERE cta.course_id = c.id
                     AND cta.teacher_id = ?
                     AND cta.role IN ('author', 'course_lead', 'primary_instructor')
               )
           )
         ORDER BY c.code ASC`,
        [teacherId, teacherId, teacherId]
    );
    const courseLookup = new Map();
    courses.forEach((c) => {
        courseLookup.set(String(c.id), c.id);
        courseLookup.set(normalizeKey(c.code), c.id);
        courseLookup.set(normalizeKey(c.name), c.id);
    });

    const cloLookupByCourse = new Map();
    if (courses.length > 0) {
        const [clos] = await connection.query(
            `SELECT id, course_id, code, bloom_level
             FROM course_clos
             WHERE is_active = TRUE AND course_id IN (?)
             ORDER BY sort_order ASC, code ASC`,
            [courses.map((c) => c.id)]
        );
        clos.forEach((clo) => {
            const cId = Number(clo.course_id);
            if (!cloLookupByCourse.has(cId)) cloLookupByCourse.set(cId, new Map());
            const map = cloLookupByCourse.get(cId);
            map.set(normalizeKey(clo.code), clo);
            map.set(String(clo.id), clo);
        });
    }

    return { courses, courseLookup, cloLookupByCourse };
}

function validateQuestion(question) {
    const correctCount = question.options.filter((option) => option.isCorrect).length;
    const prefix = `Dòng ${question.rowNumber}:`;
    if (!question.content || question.content.length > 5000) return `${prefix} nội dung câu hỏi trống hoặc vượt quá 5000 ký tự.`;
    if (!question.courseId) {
        return `${prefix} thiếu học phần hợp lệ. Vui lòng chọn Học phần mục tiêu hoặc ghi đúng Mã học phần bạn được phân công.`;
    }
    if (question.rawCategory && !question.categoryId) return `${prefix} danh mục '${question.rawCategory}' không tồn tại hoặc không có quyền sử dụng.`;
    if (question.questionType === 'fill_blank') {
        return question.options.length >= 1 ? null : `${prefix} câu điền khuyết cần ít nhất 1 đáp án chấp nhận tại cột Đáp án A.`;
    }
    if (question.questionType === 'true_false' && (question.options.length !== 2 || correctCount !== 1)) {
        return `${prefix} câu đúng/sai cần đúng 2 lựa chọn (A, B) và 1 đáp án đúng.`;
    }
    if (question.questionType === 'multiple_choice' && (question.options.length < 2 || correctCount < 2)) {
        return `${prefix} câu nhiều lựa chọn cần ít nhất 2 phương án và tối thiểu 2 đáp án đúng (VD: A|C).`;
    }
    if (question.questionType === 'single_choice' && (question.options.length < 2 || correctCount !== 1)) {
        return `${prefix} câu một lựa chọn cần ít nhất 2 phương án và đúng 1 đáp án đúng.`;
    }
    if (question.cloError) {
        return `${prefix} ${question.cloError}`;
    }
    return null;
}

async function generateQuestionTemplateWorkbook(teacherId) {
    const { courses, cloLookupByCourse } = await loadAllowedCoursesAndClos(teacherId, db);
    const sampleCourse = courses[0]?.code || 'DBS201';
    const sampleCloMap = courses[0] ? cloLookupByCourse.get(Number(courses[0].id)) : null;
    const sampleCloCodes = sampleCloMap
        ? Array.from(new Set(Array.from(sampleCloMap.values()).map((c) => c.code)))
        : [];
    const firstClo = sampleCloCodes[0] || 'CLO1';
    const secondClo = sampleCloCodes[1] || firstClo;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Danh sách câu hỏi', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });

    const navyHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
    };
    const subBannerFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' },
    };
    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const columns = [
        { header: 'Mã học phần (*)', width: 16, center: true },
        { header: 'Mã CLO (*)', width: 14, center: true },
        { header: 'Loại câu hỏi', width: 18, center: true },
        { header: 'Nội dung câu hỏi (*)', width: 50, center: false },
        { header: 'Đáp án A (*)', width: 25, center: false },
        { header: 'Đáp án B', width: 25, center: false },
        { header: 'Đáp án C', width: 25, center: false },
        { header: 'Đáp án D', width: 25, center: false },
        { header: 'Đáp án đúng (*)', width: 16, center: true },
        { header: 'Độ khó', width: 15, center: true },
        { header: 'Bậc Bloom', width: 16, center: true },
        { header: 'Giải thích / Lời giải', width: 38, center: false },
    ];

    ws.mergeCells('A1:L1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'BIỂU MẪU NHẬP NGÂN HÀNG CÂU HỎI HỌC PHẦN THEO CHUẨN ĐẦU RA (CLO)';
    titleCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF1E3A8A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 34;

    ws.mergeCells('A2:L2');
    const guideCell = ws.getCell('A2');
    guideCell.value = 'Hướng dẫn: Giữ nguyên dòng tiêu đề tại Dòng 4. Nhập câu hỏi từ Dòng 5 trở đi (tối đa 500 câu/lần). Xem chi tiết quy cách tại trang tính "Hướng dẫn quy cách".';
    guideCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
    guideCell.alignment = { horizontal: 'center', vertical: 'middle' };
    guideCell.fill = subBannerFill;
    ws.getRow(2).height = 24;

    ws.getRow(3).height = 8;

    columns.forEach((col, idx) => {
        ws.getColumn(idx + 1).width = col.width;
    });

    const headerRow = ws.getRow(4);
    headerRow.values = columns.map((c) => c.header);
    headerRow.height = 30;
    columns.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const sampleRows = [
        [
            sampleCourse,
            firstClo,
            'single_choice',
            'Khóa chính (Primary Key) trong một bảng quan hệ có đặc điểm bắt buộc nào sau đây?',
            'Định danh duy nhất mỗi bộ (dòng) và không được nhận giá trị NULL',
            'Có thể chứa các giá trị trùng lặp tùy ý giữa các dòng',
            'Chỉ dùng để sắp xếp thứ tự hiển thị trên giao diện',
            'Bắt buộc phải có kiểu dữ liệu chuỗi ký tự (VARCHAR)',
            'A',
            'Dễ',
            'C1 - Nhớ',
            'Khóa chính dùng để định danh duy nhất mỗi bản ghi trong bảng và luôn có ràng buộc NOT NULL.',
        ],
        [
            sampleCourse,
            secondClo,
            'multiple_choice',
            'Chọn các tính chất thuộc nhóm ACID của một giao dịch cơ sở dữ liệu (Transaction):',
            'Atomicity (Tính nguyên tố)',
            'Consistency (Tính nhất quán)',
            'Availability (Tính sẵn sàng)',
            'Durability (Tính bền vững)',
            'A|B|D',
            'Trung bình',
            'C2 - Hiểu',
            'Bốn tính chất ACID của giao dịch gồm: Atomicity, Consistency, Isolation và Durability.',
        ],
        [
            sampleCourse,
            firstClo,
            'true_false',
            'Trong mô hình dữ liệu quan hệ, một bảng có thể có nhiều khóa ngoại (Foreign Key) tham chiếu đến các bảng khác.',
            'Đúng',
            'Sai',
            '',
            '',
            'A',
            'Dễ',
            'C2 - Hiểu',
            'Một quan hệ có thể chứa nhiều khóa ngoại để liên kết tham chiếu tới nhiều quan hệ khác nhau.',
        ],
        [
            sampleCourse,
            secondClo,
            'fill_blank',
            'Từ khóa SQL dùng ngay sau mệnh đề SELECT để loại bỏ các dòng dữ liệu trùng lặp trong tập kết quả là [...]',
            'DISTINCT',
            '',
            '',
            '',
            'A',
            'Trung bình',
            'C3 - Vận dụng',
            'Cú pháp SELECT DISTINCT giúp loại bỏ các dòng trùng lặp hoàn toàn trong bảng kết quả truy vấn.',
        ],
    ];

    sampleRows.forEach((values, idx) => {
        const row = ws.getRow(5 + idx);
        row.values = values;
        row.height = 34;
        const rowBg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
        values.forEach((_, colIdx) => {
            const cell = row.getCell(colIdx + 1);
            const isCenter = columns[colIdx]?.center;
            const isCorrectCol = colIdx === 8;
            cell.font = {
                name: 'Arial',
                size: 10,
                bold: isCorrectCol || colIdx <= 1,
                color: { argb: isCorrectCol ? 'FF047857' : 'FF1E293B' },
            };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: isCorrectCol ? 'FFECFDF5' : rowBg },
            };
            cell.alignment = {
                horizontal: isCenter ? 'center' : 'left',
                vertical: 'middle',
                wrapText: true,
            };
            cell.border = thinBorder;
        });
    });

    // ─── SHEET 2: HƯỚNG DẪN QUY CÁCH CHI TIẾT & DANH MỤC CLO CỦA GIẢNG VIÊN ───
    const guideSheet = workbook.addWorksheet('Hướng dẫn quy cách', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });
    guideSheet.getColumn(1).width = 24;
    guideSheet.getColumn(2).width = 18;
    guideSheet.getColumn(3).width = 58;
    guideSheet.getColumn(4).width = 30;

    guideSheet.mergeCells('A1:D1');
    const gTitle = guideSheet.getCell('A1');
    gTitle.value = 'HƯỚNG DẪN QUY CÁCH NHẬP NGÂN HÀNG CÂU HỎI & CHUẨN ĐẦU RA (CLO)';
    gTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF1E3A8A' } };
    gTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    guideSheet.getRow(1).height = 34;

    guideSheet.mergeCells('A2:D2');
    const gSub = guideSheet.getCell('A2');
    gSub.value = 'Hệ thống tự động kiểm tra cấu trúc câu hỏi, mã học phần, mã CLO và đưa câu hỏi mới vào quy trình thẩm định ngân hàng đề.';
    gSub.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
    gSub.alignment = { horizontal: 'center', vertical: 'middle' };
    gSub.fill = subBannerFill;
    guideSheet.getRow(2).height = 24;

    guideSheet.getRow(3).height = 8;

    const guideHeaders = ['Tên cột trong Excel', 'Mức độ yêu cầu', 'Quy cách & Giá trị hợp lệ', 'Ví dụ minh họa'];
    const gHeaderRow = guideSheet.getRow(4);
    gHeaderRow.values = guideHeaders;
    gHeaderRow.height = 28;
    guideHeaders.forEach((_, idx) => {
        const cell = gHeaderRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const guideItems = [
        [
            'Mã học phần (*)',
            'Bắt buộc (*)',
            'Mã học phần bạn được phân công biên soạn câu hỏi. Có thể để trống nếu đã chọn Học phần mục tiêu trên cửa sổ tải file.',
            `${sampleCourse}`,
        ],
        [
            'Mã CLO (*)',
            'Khuyên dùng',
            'Mã chuẩn đầu ra thuộc học phần để phân loại câu hỏi vào đúng kho CLO.',
            `${firstClo}, ${secondClo}`,
        ],
        [
            'Loại câu hỏi',
            'Tùy chọn',
            'Hỗ trợ 4 loại: single_choice (Một đáp án), multiple_choice (Nhiều đáp án), true_false (Đúng/Sai), fill_blank (Điền khuyết). Để trống mặc định là single_choice.',
            'single_choice hoặc multiple_choice',
        ],
        [
            'Nội dung câu hỏi (*)',
            'Bắt buộc (*)',
            'Nội dung đề bài (tối đa 5.000 ký tự). Hỗ trợ công thức Toán học LaTeX đặt trong cặp dấu $...$ hoặc $$...$$.',
            'Cho lược đồ $R(A, B, C)$...',
        ],
        [
            'Đáp án A .. D (*)',
            'Bắt buộc (*)',
            'Nhập các phương án lựa chọn (hỗ trợ mở rộng thêm cột Đáp án E, F nếu cần). Với câu Đúng/Sai chỉ cần nhập Đáp án A và B; với câu Điền khuyết nhập từ khóa đáp án đúng vào Đáp án A.',
            'Đáp án A: Đúng | Đáp án B: Sai',
        ],
        [
            'Đáp án đúng (*)',
            'Bắt buộc (*)',
            'Ghi chữ cái tương ứng với cột đáp án đúng (A, B, C, D). Nếu câu nhiều đáp án đúng (multiple_choice), ngăn cách các chữ cái bằng dấu | hoặc dấu ; (không đánh dấu * vào nội dung phương án).',
            'A hoặc A|B|D',
        ],
        [
            'Độ khó',
            'Tùy chọn',
            'Chấp nhận tiếng Việt hoặc tiếng Anh: Dễ (easy), Trung bình (medium), Khó (hard). Để trống mặc định là Trung bình.',
            'Dễ / Trung bình / Khó',
        ],
        [
            'Bậc Bloom',
            'Tùy chọn',
            'Chấp nhận mã C1..C6 hoặc tên bậc: C1 (Nhớ / Remember), C2 (Hiểu / Understand), C3 (Vận dụng / Apply), C4 (Phân tích / Analyze), C5 (Đánh giá / Evaluate), C6 (Sáng tạo / Create). Nếu để trống sẽ tự suy theo bậc Bloom của CLO.',
            'C2 - Hiểu hoặc Understand',
        ],
        [
            'Giải thích / Lời giải',
            'Tùy chọn',
            'Lời giải học thuật hiển thị cho giảng viên phản biện và cho sinh viên xem lại sau khi kết thúc ca thi.',
            'Khóa chính luôn có ràng buộc NOT NULL.',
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
            if (colIdx === 0) {
                cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
            } else if (colIdx === 1) {
                cell.font = {
                    name: 'Arial',
                    size: 9.5,
                    bold: true,
                    color: { argb: isReq ? 'FFB91C1C' : 'FF475569' },
                };
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: isReq ? 'FFFEF2F2' : rowBg },
                };
            } else {
                cell.font = { name: 'Arial', size: 10, color: { argb: 'FF1E293B' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
            }
        });
    });

    if (courses.length > 0) {
        const refStartRow = 5 + guideItems.length + 2;
        guideSheet.mergeCells(`A${refStartRow}:D${refStartRow}`);
        const refTitle = guideSheet.getCell(`A${refStartRow}`);
        refTitle.value = 'DANH MỤC HỌC PHẦN & MÃ CHUẨN ĐẦU RA (CLO) HIỆN ĐƯỢC PHÂN CÔNG CHO TÀI KHOẢN CỦA BẠN';
        refTitle.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
        refTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
        refTitle.alignment = { horizontal: 'left', vertical: 'middle' };
        refTitle.border = thinBorder;
        guideSheet.getRow(refStartRow).height = 28;

        courses.forEach((c, cIdx) => {
            const cRow = guideSheet.getRow(refStartRow + 1 + cIdx);
            const closMap = cloLookupByCourse.get(Number(c.id));
            const cloList = closMap
                ? Array.from(new Set(Array.from(closMap.values()).map((item) => item.code))).join(', ')
                : 'Chưa khai báo CLO';
            cRow.values = [c.code, 'Đang mở', c.name, `Mã CLO hợp lệ: ${cloList}`];
            cRow.height = 24;
            for (let col = 1; col <= 4; col += 1) {
                const cell = cRow.getCell(col);
                cell.border = thinBorder;
                cell.font = {
                    name: 'Arial',
                    size: 10,
                    bold: col === 1,
                    color: { argb: col === 1 ? 'FF1D4ED8' : 'FF334155' },
                };
                cell.alignment = {
                    horizontal: col === 2 ? 'center' : 'left',
                    vertical: 'middle',
                    wrapText: true,
                };
            }
        });
    }

    return workbook;
}

async function importQuestionsFromExcel(teacherId, fileBuffer, { courseId = null } = {}) {
    const workbook = new ExcelJS.Workbook();
    try {
        await workbook.xlsx.load(fileBuffer);
    } catch {
        const error = new Error('Không thể đọc file Excel. Vui lòng sử dụng đúng định dạng Microsoft Excel (.xlsx).');
        error.statusCode = 400;
        throw error;
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
        const error = new Error('File Excel không có trang tính (worksheet) dữ liệu.');
        error.statusCode = 400;
        throw error;
    }

    let headerRowNumber = -1;
    let header = null;
    const maxScanRow = Math.min(worksheet.rowCount, 12);
    for (let r = 1; r <= maxScanRow; r += 1) {
        const row = worksheet.getRow(r);
        const cells = [];
        const colCount = Math.max(row.cellCount, 20);
        for (let c = 1; c <= colCount; c += 1) {
            cells.push(getCellValueAsString(row.getCell(c)));
        }
        const detected = getHeaderMap(cells);
        if (detected) {
            headerRowNumber = r;
            header = detected;
            break;
        }
    }

    if (!header) {
        const error = new Error('Tiêu đề cột Excel không hợp lệ. Cần có cột "Nội dung câu hỏi" (content) và các cột "Đáp án A", "Đáp án B" (option_A, option_B).');
        error.statusCode = 400;
        throw error;
    }

    const rawRows = [];
    for (let r = headerRowNumber + 1; r <= worksheet.rowCount; r += 1) {
        const row = worksheet.getRow(r);
        const maxCol = Math.max(row.cellCount, 20);
        const cells = [];
        let hasAnyText = false;
        for (let c = 1; c <= maxCol; c += 1) {
            const val = getCellValueAsString(row.getCell(c));
            if (val) hasAnyText = true;
            cells.push(val);
        }
        if (hasAnyText) {
            rawRows.push({ rowNumber: r, cells });
        }
    }

    if (rawRows.length === 0) {
        const error = new Error('File Excel chưa có dòng câu hỏi nào bên dưới hàng tiêu đề.');
        error.statusCode = 400;
        throw error;
    }

    if (rawRows.length > MAX_EXCEL_ROWS) {
        const error = new Error(`File Excel chỉ cho phép nhập tối đa ${MAX_EXCEL_ROWS} câu hỏi mỗi lần.`);
        error.statusCode = 413;
        throw error;
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const { rows: categories, lookup: categoryLookup } = await loadAllowedCategories(teacherId, connection);
        const { courseLookup, cloLookupByCourse } = await loadAllowedCoursesAndClos(teacherId, connection);

        const defaultCourseId = courseId
            ? (courseLookup.get(String(courseId)) || courseLookup.get(normalizeKey(courseId)) || null)
            : null;

        if (courseId && !defaultCourseId) {
            const error = new Error('Học phần mục tiêu không tồn tại hoặc bạn chưa được phân công phụ trách học phần này.');
            error.statusCode = 403;
            throw error;
        }

        const cellAt = (cells, index) => (index >= 0 ? cells[index] || '' : '');

        const questions = rawRows.map(({ rowNumber, cells }) => {
            const correctIndexes = getCorrectIndexes(cellAt(cells, header.correct));
            const rawCategory = cellAt(cells, header.category);
            const questionType = normalizeQuestionType(
                cellAt(cells, header.questionType),
                correctIndexes.size
            );

            const rawCourse = cellAt(cells, header.course);
            const rowCourseId = rawCourse
                ? (courseLookup.get(normalizeKey(rawCourse)) || courseLookup.get(String(rawCourse)) || null)
                : defaultCourseId;

            const rawClo = cellAt(cells, header.clo);
            const parsedClos = parseCloCodes(rawClo);
            const resolvedClos = [];
            let cloError = null;

            if (parsedClos.length > 0 && rowCourseId) {
                const closMap = cloLookupByCourse.get(Number(rowCourseId));
                for (const item of parsedClos) {
                    const cloRecord = closMap ? (closMap.get(normalizeKey(item.code)) || closMap.get(String(item.code))) : null;
                    if (!cloRecord) {
                        cloError = `mã chuẩn đầu ra '${item.code}' không tồn tại trong học phần đã chọn.`;
                        break;
                    }
                    resolvedClos.push({
                        cloId: cloRecord.id,
                        code: cloRecord.code,
                        weight: item.weight,
                        bloomLevel: cloRecord.bloom_level,
                    });
                }
            }

            const rawBloom = cellAt(cells, header.bloom);
            let bloomLevel = normalizeBloomLevel(rawBloom);
            if (!bloomLevel && resolvedClos.length > 0 && resolvedClos[0].bloomLevel) {
                bloomLevel = resolvedClos[0].bloomLevel;
            }

            return {
                rowNumber,
                content: cellAt(cells, header.content),
                rawCategory: rawCategory || null,
                categoryId: rawCategory
                    ? (categoryLookup.get(normalizeKey(rawCategory)) || categoryLookup.get(String(rawCategory)))
                    : (categories[0]?.id || null),
                courseId: rowCourseId ? Number(rowCourseId) : null,
                parsedClos,
                resolvedClos,
                cloError,
                bloomLevel,
                topic: cellAt(cells, header.topic) || null,
                difficulty: normalizeDifficulty(cellAt(cells, header.difficulty)),
                explanation: cellAt(cells, header.explanation) || null,
                questionType,
                options: header.optionIndexes
                    .map(({ index: cellIndex, originalIndex }) => ({
                        text: cellAt(cells, cellIndex),
                        originalIndex,
                    }))
                    .filter((option) => option.text)
                    .map((option) => ({
                        text: option.text.slice(0, 1000),
                        isCorrect: questionType === 'fill_blank'
                            ? true
                            : correctIndexes.has(option.originalIndex),
                    })),
            };
        });

        const errors = questions.map(validateQuestion).filter(Boolean);
        if (errors.length) {
            const error = new Error(errors.slice(0, 5).join(' '));
            error.statusCode = 400;
            throw error;
        }

        for (const question of questions) {
            const status = 'active';
            const [uRows] = await connection.query('SELECT role FROM users WHERE id = ? LIMIT 1', [teacherId]);
            const isAdmin = uRows[0]?.role === 'admin';
            const reviewStatus = isAdmin ? 'approved' : 'pending_review';

            const [result] = await connection.query(
                `INSERT INTO questions
                    (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status, review_status, submitted_for_review_at, reviewed_by, reviewed_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
                [
                    question.content,
                    question.categoryId || null,
                    question.topic,
                    question.difficulty,
                    question.questionType,
                    question.explanation,
                    teacherId,
                    question.courseId,
                    question.bloomLevel || null,
                    status,
                    reviewStatus,
                    isAdmin ? teacherId : null,
                    isAdmin ? new Date() : null,
                ]
            );

            const questionId = result.insertId;

            await connection.query(
                `INSERT INTO question_options
                    (question_id, option_text, is_correct, sort_order)
                 VALUES ?`,
                [question.options.map((option, index) => [
                    questionId,
                    option.text,
                    Boolean(option.isCorrect),
                    index + 1,
                ])]
            );

            if (question.resolvedClos.length > 0) {
                for (const cloItem of question.resolvedClos) {
                    await connection.query(
                        `INSERT INTO question_clos (question_id, clo_id, weight)
                         VALUES (?, ?, ?)`,
                        [questionId, cloItem.cloId, cloItem.weight]
                    );
                }
            }
        }

        await connection.commit();
        return {
            createdCount: questions.length,
            draftCount: 0,
            activeCount: questions.length,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    generateQuestionTemplateWorkbook,
    importQuestionsFromExcel,
    readExcelBuffer,
};
