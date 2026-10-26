const db = require('../../infrastructure/database/pool');

const MAX_CSV_BYTES = 1024 * 1024;
const MAX_CSV_ROWS = 500;

function normalizeKey(value = '') {
    return String(value)
        .replace(/^\uFEFF/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function parseLine(line, delimiter) {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        if (character === '"' && quoted && line[index + 1] === '"') {
            current += '"';
            index += 1;
        } else if (character === '"') {
            quoted = !quoted;
        } else if (character === delimiter && !quoted) {
            cells.push(current.trim());
            current = '';
        } else {
            current += character;
        }
    }
    cells.push(current.trim());
    return cells;
}

function detectDelimiter(lines) {
    const sample = lines.slice(0, 5).join('\n');
    return [',', ';', '\t']
        .map((delimiter) => ({ delimiter, count: parseLine(sample, delimiter).length }))
        .sort((left, right) => right.count - left.count)[0].delimiter;
}

const ALIASES = {
    content: ['content', 'question', 'question_text', 'noi_dung', 'cau_hoi'],
    category: ['category', 'category_id', 'category_name', 'category_slug', 'danh_muc'],
    difficulty: ['difficulty', 'do_kho', 'muc_do'],
    topic: ['topic', 'chu_de'],
    correct: ['correct', 'correct_option', 'correct_answer', 'answer', 'dap_an_dung', 'dap_an'],
    explanation: ['explanation', 'explain', 'giai_thich', 'loi_giai'],
    questionType: ['question_type', 'type', 'loai_cau_hoi'],
    course: ['course', 'course_code', 'course_id', 'hoc_phan', 'ma_hoc_phan'],
    clo: ['clo', 'clo_code', 'chuan_dau_ra', 'ma_clo'],
    bloom: ['bloom', 'bloom_level', 'bac_nhan_thuc', 'thang_bloom', 'level'],
};

function getHeaderMap(cells) {
    const normalized = cells.map(normalizeKey);
    const find = (aliases) => normalized.findIndex((key) => aliases.includes(key));
    const optionIndexes = normalized
        .map((key, index) => ({ key, index }))
        .filter(({ key }) => /^(option|answer|dap_an|lua_chon)_?[a-h1-8]$/.test(key))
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
        String(value || '1')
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
    if (['remember', 'nho', 'biet', 'nhan_biet'].includes(normalized)) return 'remember';
    if (['understand', 'hieu', 'thong_hieu'].includes(normalized)) return 'understand';
    if (['apply', 'van_dung', 'ap_dung'].includes(normalized)) return 'apply';
    if (['analyze', 'phan_tich'].includes(normalized)) return 'analyze';
    if (['evaluate', 'danh_gia'].includes(normalized)) return 'evaluate';
    if (['create', 'tao_lap', 'sang_tao'].includes(normalized)) return 'create';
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
    if (['multiple_choice', 'multiple', 'nhieu_dap_an'].includes(normalized)) return 'multiple_choice';
    if (['true_false', 'boolean', 'dung_sai'].includes(normalized)) return 'true_false';
    if (['fill_blank', 'text', 'dien_khuyet'].includes(normalized)) return 'fill_blank';
    return correctCount > 1 ? 'multiple_choice' : 'single_choice';
}

async function readCsvBody(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_CSV_BYTES) {
            const error = new Error('File CSV vượt quá giới hạn 1MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '');
}

async function loadAllowedCategories(teacherId, connection) {
    const [rows] = await connection.query(
        `SELECT id, name, slug
         FROM quiz_categories
         WHERE is_active = TRUE
           AND (scope = 'system' OR (scope = 'teacher' AND created_by = ?))`,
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

async function loadAllowedCoursesAndClos(teacherId, connection) {
    const [courses] = await connection.query(
        `SELECT id, code, name FROM courses WHERE created_by = ?`,
        [teacherId]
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
            `SELECT id, course_id, code, bloom_level FROM course_clos WHERE is_active = TRUE AND course_id IN (?)`,
            [courses.map((c) => c.id)]
        );
        clos.forEach((clo) => {
            if (!cloLookupByCourse.has(clo.course_id)) cloLookupByCourse.set(clo.course_id, new Map());
            const map = cloLookupByCourse.get(clo.course_id);
            map.set(normalizeKey(clo.code), clo);
            map.set(String(clo.id), clo);
        });
    }

    return { courses, courseLookup, cloLookupByCourse };
}

function validateQuestion(question) {
    const correctCount = question.options.filter((option) => option.isCorrect).length;
    const prefix = `Dòng ${question.rowNumber}:`;
    if (!question.content || question.content.length > 5000) return `${prefix} nội dung trống hoặc quá dài.`;
    if (!question.categoryId) return `${prefix} danh mục không tồn tại hoặc không được phép sử dụng.`;
    if (question.questionType === 'fill_blank') {
        return question.options.length >= 1 ? null : `${prefix} cần ít nhất một đáp án chấp nhận.`;
    }
    if (question.questionType === 'true_false' && (question.options.length !== 2 || correctCount !== 1)) {
        return `${prefix} câu đúng/sai cần hai lựa chọn và một đáp án đúng.`;
    }
    if (question.questionType === 'multiple_choice' && (question.options.length < 2 || correctCount < 2)) {
        return `${prefix} câu nhiều lựa chọn cần ít nhất hai đáp án đúng.`;
    }
    if (question.questionType === 'single_choice' && (question.options.length < 2 || correctCount !== 1)) {
        return `${prefix} câu một lựa chọn cần ít nhất hai phương án và một đáp án đúng.`;
    }
    if (question.parsedClos?.length > 0 && !question.courseId) {
        return `${prefix} cần chọn hoặc khai báo học phần để gán chuẩn đầu ra (CLO).`;
    }
    if (question.cloError) {
        return `${prefix} ${question.cloError}`;
    }
    return null;
}

async function importCsv(teacherId, text, { courseId = null } = {}) {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length < 2) {
        const error = new Error('File CSV phải có hàng tiêu đề và ít nhất một dòng dữ liệu.');
        error.statusCode = 400;
        throw error;
    }
    const delimiter = detectDelimiter(lines);
    const header = getHeaderMap(parseLine(lines[0], delimiter));
    if (!header) {
        const error = new Error('Tiêu đề CSV không hợp lệ. Cần cột content và option_A, option_B.');
        error.statusCode = 400;
        throw error;
    }
    const dataLines = lines.slice(1);
    if (dataLines.length > MAX_CSV_ROWS) {
        const error = new Error(`File CSV chỉ được tối đa ${MAX_CSV_ROWS} dòng dữ liệu.`);
        error.statusCode = 413;
        throw error;
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const { rows: categories, lookup: categoryLookup } = await loadAllowedCategories(teacherId, connection);
        const { courseLookup, cloLookupByCourse } = await loadAllowedCoursesAndClos(teacherId, connection);

        const defaultCourseId = courseId ? (courseLookup.get(String(courseId)) || null) : null;
        const cellAt = (cells, index) => (index >= 0 ? cells[index] || '' : '');

        const questions = dataLines.map((line, index) => {
            const cells = parseLine(line, delimiter);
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
                const closMap = cloLookupByCourse.get(rowCourseId);
                for (const item of parsedClos) {
                    const cloRecord = closMap ? (closMap.get(normalizeKey(item.code)) || closMap.get(String(item.code))) : null;
                    if (!cloRecord) {
                        cloError = `Mã chuẩn đầu ra '${item.code}' không tồn tại trong học phần đã chọn.`;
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
                rowNumber: index + 2,
                content: cellAt(cells, header.content),
                categoryId: rawCategory
                    ? categoryLookup.get(normalizeKey(rawCategory)) || categoryLookup.get(String(rawCategory))
                    : categories[0]?.id,
                courseId: rowCourseId,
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

        const { getTeacherCourseRole } = require('./questions.service');

        for (const question of questions) {
            let status = 'active';
            if (question.courseId) {
                const role = await getTeacherCourseRole(teacherId, question.courseId, connection);
                if (role === 'instructor') status = 'draft';
            }

            const [result] = await connection.query(
                `INSERT INTO questions
                    (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    question.content,
                    question.categoryId,
                    question.topic,
                    question.difficulty,
                    question.questionType,
                    question.explanation,
                    teacherId,
                    question.courseId || null,
                    question.bloomLevel || null,
                    status,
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
                    option.isCorrect ? 1 : 0,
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
        return { createdCount: questions.length };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    importCsv,
    readCsvBody,
};
