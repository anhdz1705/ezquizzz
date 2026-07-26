/* Bộ máy import CSV ngân hàng câu hỏi — chuyển nguyên văn từ TeacherDashboard.jsx (ARCH-009). */
export function removeVietnameseMarks(value = '') {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

export function normalizeImportKey(value = '') {
    return removeVietnameseMarks(value)
        .replace(/^\uFEFF/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

export function countDelimiter(line, delimiter) {
    let count = 0;
    let quoted = false;

    for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        const next = line[i + 1];
        if (char === '"' && quoted && next === '"') {
            i += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === delimiter && !quoted) {
            count += 1;
        }
    }

    return count;
}

export function detectCsvDelimiter(lines = []) {
    const sample = lines.slice(0, 5).join('\n');
    const candidates = [',', ';', '\t'];
    return candidates
        .map((delimiter) => ({ delimiter, count: countDelimiter(sample, delimiter) }))
        .sort((a, b) => b.count - a.count)[0]?.delimiter || ',';
}

export function parseCsvLine(line, delimiter = ',') {
    const cells = [];
    let current = '';
    let quoted = false;

    for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        const next = line[i + 1];
        if (char === '"' && quoted && next === '"') {
            current += '"';
            i += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === delimiter && !quoted) {
            cells.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }

    cells.push(current.trim());
    return cells.map((cell, index) => (index === 0 ? cell.replace(/^\uFEFF/, '') : cell));
}

export function getCorrectOptionIndexes(rawValue) {
    const tokens = String(rawValue || '1').split(/[|;,\s]+/).map((item) => item.trim().toUpperCase()).filter(Boolean);
    const indexes = tokens
        .map((token) => {
            if (/^[A-H]$/.test(token)) return token.charCodeAt(0) - 65;
            const numeric = Number(token);
            return Number.isFinite(numeric) ? numeric - 1 : -1;
        })
        .filter((index) => index >= 0);

    return indexes.length ? indexes : [0];
}

export const importHeaderAliases = {
    content: ['content', 'question', 'question_text', 'question_content', 'noi_dung', 'cau_hoi', 'noi_dung_cau_hoi'],
    category: ['category', 'category_id', 'category_name', 'category_slug', 'danh_muc', 'mon_hoc', 'hoc_phan'],
    difficulty: ['difficulty', 'do_kho', 'muc_do'],
    topic: ['topic', 'chu_de'],
    correct: ['correct', 'correct_option', 'correct_answer', 'answer', 'dap_an_dung', 'dap_an', 'ket_qua'],
    explanation: ['explanation', 'explain', 'giai_thich', 'loi_giai', 'ghi_chu'],
};

export function getHeaderMap(headerCells = []) {
    const normalized = headerCells.map(normalizeImportKey);
    const hasHeader = normalized.some((cell) => (
        importHeaderAliases.content.includes(cell) ||
        importHeaderAliases.correct.includes(cell) ||
        /^option_[a-h]$/.test(cell) ||
        /^dap_an_[a-h]$/.test(cell)
    ));

    if (!hasHeader) return null;

    const findAlias = (aliases) => normalized.findIndex((cell) => aliases.includes(cell));
    const optionIndexes = normalized
        .map((cell, index) => ({ cell, index }))
        .filter(({ cell }) => (
            /^option_?[a-h1-8]$/.test(cell) ||
            /^answer_?[a-h1-8]$/.test(cell) ||
            /^dap_an_?[a-h1-8]$/.test(cell) ||
            /^lua_chon_?[a-h1-8]$/.test(cell)
        ))
        .map(({ cell, index }) => {
            const suffix = cell.match(/(?:option|answer|dap_an|lua_chon)_?([a-h1-8])$/)?.[1] || '1';
            const originalIndex = /^[a-h]$/.test(suffix) ? suffix.charCodeAt(0) - 97 : Number(suffix) - 1;
            return { index, originalIndex };
        });

    return {
        content: findAlias(importHeaderAliases.content),
        category: findAlias(importHeaderAliases.category),
        difficulty: findAlias(importHeaderAliases.difficulty),
        topic: findAlias(importHeaderAliases.topic),
        correct: findAlias(importHeaderAliases.correct),
        explanation: findAlias(importHeaderAliases.explanation),
        optionIndexes,
    };
}

export function normalizeDifficulty(value = '') {
    const raw = normalizeImportKey(value);
    if (['easy', 'de', 'dễ'].includes(raw)) return 'easy';
    if (['hard', 'kho', 'khó'].includes(raw)) return 'hard';
    return 'medium';
}

export function buildImportPayload(cells, headerMap, resolveCategoryId) {
    const cell = (index) => (index >= 0 ? cells[index] : '');
    const content = headerMap ? cell(headerMap.content) : cells[0];
    const optionColumns = headerMap?.optionIndexes?.length
        ? headerMap.optionIndexes
        : [1, 2, 3, 4].map((index) => ({ index, originalIndex: index - 1 }));
    const optionEntries = optionColumns.map(({ index, originalIndex }) => ({
        text: cell(index),
        originalIndex,
    })).filter((option) => option.text);

    const correctRaw = headerMap ? cell(headerMap.correct) : cells[5];
    const correctIndexes = getCorrectOptionIndexes(correctRaw);
    const categoryId = resolveCategoryId(headerMap ? cell(headerMap.category) : cells[6]);
    const options = optionEntries.map((option) => ({
        option_text: option.text,
        is_correct: correctIndexes.includes(option.originalIndex),
    }));

    if (!options.some((option) => option.is_correct) && options.length) {
        options[0].is_correct = true;
    }

    return {
        content,
        category_id: categoryId,
        topic: headerMap ? cell(headerMap.topic) : '',
        difficulty: normalizeDifficulty(headerMap ? cell(headerMap.difficulty) : cells[7]),
        explanation: headerMap ? cell(headerMap.explanation) : cells.slice(8).join(', '),
        options,
    };
}

export async function readCsvFileText(file) {
    const buffer = await file.arrayBuffer();
    const utf8Text = new TextDecoder('utf-8').decode(buffer);

    if (!utf8Text.includes('�')) return utf8Text;

    try {
        const legacyText = new TextDecoder('windows-1258').decode(buffer);
        return legacyText.includes('�') ? utf8Text : legacyText;
    } catch {
        return utf8Text;
    }
}
