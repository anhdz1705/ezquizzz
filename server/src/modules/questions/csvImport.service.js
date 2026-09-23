const db = require('../../infrastructure/database/pool');
const subscriptionPolicy = require('../subscriptions/policy');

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
    return null;
}

async function importCsv(teacherId, text) {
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
        const { rows: categories, lookup } = await loadAllowedCategories(teacherId, connection);
        const cellAt = (cells, index) => (index >= 0 ? cells[index] || '' : '');
        const questions = dataLines.map((line, index) => {
            const cells = parseLine(line, delimiter);
            const correctIndexes = getCorrectIndexes(cellAt(cells, header.correct));
            const rawCategory = cellAt(cells, header.category);
            const questionType = normalizeQuestionType(
                cellAt(cells, header.questionType),
                correctIndexes.size
            );
            return {
                rowNumber: index + 2,
                content: cellAt(cells, header.content),
                categoryId: rawCategory
                    ? lookup.get(normalizeKey(rawCategory)) || lookup.get(String(rawCategory))
                    : categories[0]?.id,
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

        await subscriptionPolicy.assertCanCreateQuestion(teacherId, questions.length, { connection });
        for (const question of questions) {
            const [result] = await connection.query(
                `INSERT INTO questions
                    (content, category_id, topic, difficulty, question_type, explanation, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    question.content,
                    question.categoryId,
                    question.topic,
                    question.difficulty,
                    question.questionType,
                    question.explanation,
                    teacherId,
                ]
            );
            await connection.query(
                `INSERT INTO question_options
                    (question_id, option_text, is_correct, sort_order)
                 VALUES ?`,
                [question.options.map((option, index) => [
                    result.insertId,
                    option.text,
                    option.isCorrect ? 1 : 0,
                    index + 1,
                ])]
            );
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
