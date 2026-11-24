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
    explanation: ['explanation', 'explain', 'giai_thich', 'loi_giai'],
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
    if (['remember', 'c1', 'nho', 'biet', 'nhan_biet'].includes(normalized)) return 'remember';
    if (['understand', 'c2', 'hieu', 'thong_hieu'].includes(normalized)) return 'understand';
    if (['apply', 'c3', 'van_dung', 'ap_dung'].includes(normalized)) return 'apply';
    if (['analyze', 'c4', 'phan_tich'].includes(normalized)) return 'analyze';
    if (['evaluate', 'c5', 'danh_gia'].includes(normalized)) return 'evaluate';
    if (['create', 'c6', 'tao_lap', 'sang_tao'].includes(normalized)) return 'create';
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
    const sampleCourse = courses[0]?.code || 'CS101';
    const sampleCloMap = courses[0] ? cloLookupByCourse.get(Number(courses[0].id)) : null;
    const sampleCloCodes = sampleCloMap
        ? Array.from(new Set(Array.from(sampleCloMap.values()).map((c) => c.code)))
        : [];
    const firstClo = sampleCloCodes[0] || 'CLO1';
    const secondClo = sampleCloCodes[1] || firstClo;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'EZQuizz Academic Platform';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('Danh sách câu hỏi', {
        views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    });

    const navyHeaderFill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' },
    };
    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    ws.mergeCells('A1:N1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'BIỂU MẪU NHẬP NGÂN HÀNG CÂU HỎI & CHUẨN ĐẦU RA CLO (EZQUIZZ)';
    titleCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 32;

    ws.mergeCells('A2:N2');
    const guideCell = ws.getCell('A2');
    guideCell.value = 'Hướng dẫn: Giữ nguyên dòng tiêu đề tại Dòng 4. Nhập dữ liệu câu hỏi từ Dòng 5 trở đi (tối đa 500 câu/lần). Xem thêm sheet "Hướng dẫn quy cách".';
    guideCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF475569' } };
    guideCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 22;

    ws.getRow(3).height = 8;

    const columns = [
        { header: 'Loại câu hỏi', width: 18 },
        { header: 'Nội dung câu hỏi (*)', width: 46 },
        { header: 'Đáp án A', width: 24 },
        { header: 'Đáp án B', width: 24 },
        { header: 'Đáp án C', width: 24 },
        { header: 'Đáp án D', width: 24 },
        { header: 'Đáp án E', width: 18 },
        { header: 'Đáp án F', width: 18 },
        { header: 'Đáp án đúng (*)', width: 16 },
        { header: 'Độ khó', width: 14 },
        { header: 'Chủ đề', width: 22 },
        { header: 'Giải thích', width: 34 },
        { header: 'Mã học phần (*)', width: 18 },
        { header: 'Mã CLO', width: 20 },
        { header: 'Bậc Bloom', width: 16 },
    ];
    ws.unMergeCells('A1:N1');
    ws.unMergeCells('A2:N2');
    ws.mergeCells('A1:O1');
    ws.mergeCells('A2:O2');

    columns.forEach((col, idx) => {
        ws.getColumn(idx + 1).width = col.width;
    });

    const headerRow = ws.getRow(4);
    headerRow.values = columns.map((c) => c.header);
    headerRow.height = 28;
    columns.forEach((_, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.fill = navyHeaderFill;
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = thinBorder;
    });

    const sampleRows = [
        [
            'single_choice',
            'Giao thức HTTP hoạt động ở tầng nào trong mô hình TCP/IP?',
            'Tầng Ứng dụng (Application)',
            'Tầng Giao vận (Transport)',
            'Tầng Mạng (Internet)',
            'Tầng Liên kết dữ liệu',
            '',
            '',
            'A',
            'easy',
            'Mạng máy tính',
            'HTTP là giao thức truyền tải siêu văn bản ở tầng Ứng dụng.',
            sampleCourse,
            sampleCloCodes.length ? firstClo : '',
            'Remember',
        ],
        [
            'multiple_choice',
            'Chọn các tính chất thuộc nhóm ACID của một giao dịch cơ sở dữ liệu (Transaction):',
            'Atomicity (Tính nguyên tố)',
            'Consistency (Tính nhất quán)',
            'Availability (Tính sẵn sàng)',
            'Durability (Tính bền vững)',
            '',
            '',
            'A|B|D',
            'medium',
            'Quản trị giao dịch',
            'ACID bao gồm Atomicity, Consistency, Isolation và Durability.',
            sampleCourse,
            sampleCloCodes.length > 1 ? `${firstClo}:60;${secondClo}:40` : (sampleCloCodes.length ? firstClo : ''),
            'Understand',
        ],
        [
            'fill_blank',
            'Từ khóa SQL dùng để loại bỏ các dòng trùng lặp trong kết quả SELECT là gì?',
            'DISTINCT',
            '',
            '',
            '',
            '',
            '',
            'A',
            'easy',
            'Truy vấn SQL',
            'SELECT DISTINCT loại bỏ các bản ghi trùng lặp.',
            sampleCourse,
            sampleCloCodes.length ? firstClo : '',
            'Apply',
        ],
    ];

    sampleRows.forEach((values, idx) => {
        const row = ws.getRow(5 + idx);
        row.values = values;
        row.height = 24;
        values.forEach((_, colIdx) => {
            const cell = row.getCell(colIdx + 1);
            cell.font = { name: 'Arial', size: 10 };
            cell.alignment = { vertical: 'middle', wrapText: true };
            cell.border = thinBorder;
        });
    });

    const guideSheet = workbook.addWorksheet('Hướng dẫn quy cách');
    guideSheet.getColumn(1).width = 24;
    guideSheet.getColumn(2).width = 68;
    const guideItems = [
        ['Cột dữ liệu', 'Quy cách nhập liệu hợp lệ'],
        ['Loại câu hỏi', 'single_choice (1 đáp án), multiple_choice (nhiều đáp án), true_false (đúng/sai), fill_blank (điền khuyết). Để trống mặc định là single_choice.'],
        ['Nội dung câu hỏi (*)', 'Bắt buộc. Tối đa 5000 ký tự, hỗ trợ công thức toán học LaTeX ($...$).'],
        ['Đáp án A .. F', 'Nhập các phương án trả lời. Với câu điền khuyết (fill_blank), nhập các đáp án chấp nhận vào Đáp án A, B...'],
        ['Đáp án đúng (*)', 'Ghi chữ cái đáp án đúng: VD "A". Nếu nhiều đáp án đúng thì ngăn cách bằng dấu | hoặc ; (VD: "A|C"). Không dùng dấu *.'],
        ['Độ khó', 'easy (Dễ), medium (Trung bình), hard (Khó).'],
        ['Mã học phần (*)', 'Mã học phần bạn được phân công (VD: CS101). Có thể để trống nếu đã chọn Học phần mục tiêu trên màn hình tải lên.'],
        ['Mã CLO', 'Mã chuẩn đầu ra thuộc học phần (VD: CLO1 hoặc phân bổ trọng số CLO1:60;CLO2:40). Tùy chọn.'],
        ['Bậc Bloom', 'Remember (C1), Understand (C2), Apply (C3), Analyze (C4), Evaluate (C5), Create (C6). Tùy chọn.'],
    ];
    guideItems.forEach((item, index) => {
        const row = guideSheet.getRow(index + 1);
        row.values = item;
        row.height = index === 0 ? 28 : 24;
        item.forEach((_, colIdx) => {
            const cell = row.getCell(colIdx + 1);
            cell.border = thinBorder;
            cell.alignment = { vertical: 'middle', wrapText: true };
            cell.font = index === 0
                ? { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
                : { name: 'Arial', size: 10 };
            if (index === 0) cell.fill = navyHeaderFill;
        });
    });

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
