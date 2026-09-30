import katex from 'katex';

/**
 * Regex phân tách chuỗi thành các đoạn text và math:
 * 1. $$ ... $$ (display math dạng cặp hai dấu đô la)
 * 2. \[ ... \] (display math dạng chuẩn LaTeX)
 * 3. $ ... $   (inline math: không bắt đầu và không kết thúc bằng khoảng trắng để tránh nhầm với ký tự tiền tệ như $100)
 * 4. \( ... \) (inline math dạng chuẩn LaTeX)
 */
const MATH_SPLIT_REGEX = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$(?!\s)(?:\\\$|[^$])+?(?<!\s)\$|\\\(.*?\\\))/g;

/**
 * Kiểm tra nhanh chuỗi có chứa ký hiệu toán học / LaTeX hay không.
 * @param {string} text
 * @returns {boolean}
 */
export function hasMath(text) {
    if (!text || typeof text !== 'string') return false;
    return text.includes('$') || text.includes('\\(') || text.includes('\\[');
}

/**
 * Tách nội dung văn bản thành các segment text thuần và math.
 * @param {string} text - Văn bản chứa công thức.
 * @returns {Array<{type: 'text'|'math', value?: string, formula?: string, displayMode?: boolean, raw?: string}>}
 */
export function parseMathContent(text) {
    if (!text || typeof text !== 'string') return [];

    // Tối ưu hóa: nếu không có bất kỳ ký hiệu toán học nào, trả về 1 segment text duy nhất
    if (!hasMath(text)) {
        return [{ type: 'text', value: text }];
    }

    const parts = text.split(MATH_SPLIT_REGEX);
    const segments = [];

    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!part) continue;

        if (part.startsWith('$$') && part.endsWith('$$') && part.length >= 4) {
            segments.push({
                type: 'math',
                formula: part.slice(2, -2).trim(),
                displayMode: true,
                raw: part,
            });
        } else if (part.startsWith('\\[') && part.endsWith('\\]') && part.length >= 4) {
            segments.push({
                type: 'math',
                formula: part.slice(2, -2).trim(),
                displayMode: true,
                raw: part,
            });
        } else if (part.startsWith('\\(') && part.endsWith('\\)') && part.length >= 4) {
            segments.push({
                type: 'math',
                formula: part.slice(2, -2).trim(),
                displayMode: false,
                raw: part,
            });
        } else if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
            segments.push({
                type: 'math',
                formula: part.slice(1, -1).trim(),
                displayMode: false,
                raw: part,
            });
        } else {
            segments.push({
                type: 'text',
                value: part,
            });
        }
    }

    return segments;
}

/**
 * Render công thức LaTeX an toàn với KaTeX.
 * Nếu công thức lỗi cú pháp, fallback an toàn sang chuỗi thô mà không làm crash ứng dụng.
 */
export function renderKaTeXHtml(formula, displayMode = false) {
    try {
        return katex.renderToString(formula, {
            displayMode,
            throwOnError: false,
            output: 'htmlAndMathml',
            strict: false,
            trust: false,
        });
    } catch (err) {
        console.warn('[MathRenderer] KaTeX render error:', err);
        return null;
    }
}
