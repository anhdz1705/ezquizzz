import katex from 'katex';

/**
 * Regex phân tách chuỗi thành các đoạn media, svg, code, math và text:
 * 1. ```svg <svg>...</svg> ``` hoặc <svg>...</svg> (sơ đồ vector)
 * 2. ```lang ... ``` (khối mã nguồn nhiều dòng)
 * 3. `code` (mã nguồn nội tuyến — đặt trước math để tránh nhầm $ trong code)
 * 4. ![alt](url) (hình ảnh Markdown liên kết, đường dẫn /uploads/... hoặc base64)
 * 5. $$ ... $$ / \[ ... \] (display math)
 * 6. $ ... $ / \( ... \) (inline math)
 */
const RICH_CONTENT_SPLIT_REGEX = /(```(?:xml|svg)?\s*<svg[\s\S]*?<\/svg>\s*```|```(?:[a-zA-Z0-9_+#.-]*)[ \t]*\r?\n?[\s\S]*?```|<svg[\s\S]*?<\/svg>|`[^`\r\n]+`|!\[[^\]]*\]\((?:https?:\/\/[^\s)]+|data:image\/[^\s)]+|\/[^\s)]+)\)|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$(?!\s)(?:\\\$|[^$])+?(?<!\s)\$|\\\(.*?\\\))/g;

const BOLD_PATTERN = /\*\*(?!\s)([^*\n]+?)(?<!\s)\*\*/;
const ITALIC_PATTERN = /(^|[\s(])_(?!\s)([^_\n]+?)(?<!\s)_(?=$|[\s.,;:!?)])/;
const LIST_LINE_PATTERN = /^\s*[-*]\s+\S/m;
const TABLE_SEPARATOR_LINE_PATTERN = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function splitMarkdownTableCells(line = '') {
    let trimmed = String(line || '').trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);
    const cells = [];
    let current = '';
    for (let i = 0; i < trimmed.length; i += 1) {
        if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
            current += '|';
            i += 1;
        } else if (trimmed[i] === '|') {
            cells.push(current.trim());
            current = '';
        } else {
            current += trimmed[i];
        }
    }
    cells.push(current.trim());
    return cells;
}

function parseTableAlignments(separatorLine = '') {
    return splitMarkdownTableCells(separatorLine).map((cell) => {
        const clean = cell.trim();
        const left = clean.startsWith(':');
        const right = clean.endsWith(':');
        if (left && right) return 'center';
        if (right) return 'right';
        return 'left';
    });
}

function isTableRowLine(line = '') {
    const trimmed = String(line || '').trim();
    return Boolean(trimmed) && trimmed.includes('|');
}

export function hasMarkdownTable(text) {
    if (!text || typeof text !== 'string' || !text.includes('|') || !text.includes('\n')) return false;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length - 1; i += 1) {
        if (isTableRowLine(lines[i]) && TABLE_SEPARATOR_LINE_PATTERN.test(lines[i + 1])) {
            const headerCells = splitMarkdownTableCells(lines[i]);
            const sepCells = splitMarkdownTableCells(lines[i + 1]);
            if (headerCells.length >= 2 && sepCells.length >= 2) {
                return true;
            }
        }
    }
    return false;
}

function splitOutMarkdownTables(text = '') {
    if (!hasMarkdownTable(text)) {
        return [{ type: 'raw', value: text }];
    }
    const lines = text.split(/\r?\n/);
    const chunks = [];
    let textBuffer = [];
    let i = 0;

    const flushText = () => {
        if (textBuffer.length > 0) {
            chunks.push({ type: 'raw', value: textBuffer.join('\n') });
            textBuffer = [];
        }
    };

    while (i < lines.length) {
        if (
            i + 1 < lines.length
            && isTableRowLine(lines[i])
            && TABLE_SEPARATOR_LINE_PATTERN.test(lines[i + 1])
        ) {
            const headers = splitMarkdownTableCells(lines[i]);
            const alignments = parseTableAlignments(lines[i + 1]);
            if (headers.length >= 2 && alignments.length >= 2) {
                flushText();
                const colCount = headers.length;
                const rows = [];
                let j = i + 2;
                while (j < lines.length && isTableRowLine(lines[j]) && !TABLE_SEPARATOR_LINE_PATTERN.test(lines[j])) {
                    const rowCells = splitMarkdownTableCells(lines[j]).slice(0, colCount);
                    while (rowCells.length < colCount) rowCells.push('');
                    rows.push(rowCells);
                    j += 1;
                }
                chunks.push({
                    type: 'table',
                    headers,
                    alignments,
                    rows,
                });
                i = j;
                continue;
            }
        }
        textBuffer.push(lines[i]);
        i += 1;
    }
    flushText();
    return chunks;
}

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
 * Kiểm tra nhanh chuỗi có chứa định dạng phong phú (Toán, Code, Ảnh, SVG, Đậm/Nghiêng, Danh sách) hay không.
 * @param {string} text
 * @returns {boolean}
 */
export function hasRichContent(text) {
    if (!text || typeof text !== 'string') return false;
    return (
        hasMath(text)
        || hasMarkdownTable(text)
        || text.includes('![')
        || text.includes('<svg')
        || text.includes('`')
        || BOLD_PATTERN.test(text)
        || ITALIC_PATTERN.test(text)
        || LIST_LINE_PATTERN.test(text)
    );
}

function parseInlineAndBlockSegments(text) {
    if (!text) return [];
    if (!hasMath(text) && !text.includes('![') && !text.includes('<svg') && !text.includes('`')) {
        return [{ type: 'text', value: text }];
    }

    const parts = text.split(RICH_CONTENT_SPLIT_REGEX);
    const segments = [];

    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!part) continue;

        // 1. Sơ đồ vector SVG (trong code block hoặc thẻ trực tiếp)
        if (part.includes('<svg') && part.includes('</svg>')) {
            const svgContent = part.replace(/^```(?:xml|svg)?\s*/i, '').replace(/\s*```$/, '').trim();
            segments.push({
                type: 'svg',
                svg: svgContent,
                raw: part,
            });
        }
        // 2. Khối mã nguồn ```lang ... ```
        else if (part.startsWith('```') && part.endsWith('```') && part.length >= 6) {
            const inner = part.slice(3, -3);
            const firstNewline = inner.indexOf('\n');
            let language = '';
            let code = inner;

            if (firstNewline !== -1) {
                const header = inner.slice(0, firstNewline).trim();
                if (/^[a-zA-Z0-9_+#.-]{1,20}$/.test(header)) {
                    language = header;
                    code = inner.slice(firstNewline + 1);
                } else if (header === '') {
                    code = inner.slice(firstNewline + 1);
                }
            }

            code = code.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
            segments.push({
                type: 'code_block',
                language,
                code,
                raw: part,
            });
        }
        // 3. Mã nguồn nội tuyến `code`
        else if (part.startsWith('`') && part.endsWith('`') && part.length >= 3 && !part.startsWith('```')) {
            segments.push({
                type: 'inline_code',
                code: part.slice(1, -1),
                raw: part,
            });
        }
        // 4. Hình ảnh Markdown ![alt](url)
        else if (part.startsWith('![') && part.includes('](') && part.endsWith(')')) {
            const imgMatch = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
            if (imgMatch) {
                segments.push({
                    type: 'image',
                    alt: imgMatch[1].trim(),
                    url: imgMatch[2].trim(),
                    raw: part,
                });
            } else {
                segments.push({ type: 'text', value: part });
            }
        }
        // 5. Display Math $$...$$ hoặc \[...\]
        else if (part.startsWith('$$') && part.endsWith('$$') && part.length >= 4) {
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
        }
        // 6. Inline Math \(...\) hoặc $...$
        else if (part.startsWith('\\(') && part.endsWith('\\)') && part.length >= 4) {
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
        }
        // 7. Văn bản thuần
        else {
            segments.push({
                type: 'text',
                value: part,
            });
        }
    }

    return segments;
}

/**
 * Tách nội dung văn bản thành các segment table, text, code_block, inline_code, math, image và svg.
 * @param {string} text
 * @returns {Array<object>}
 */
export function parseMathContent(text) {
    if (!text || typeof text !== 'string') return [];

    if (!hasMarkdownTable(text)) {
        return parseInlineAndBlockSegments(text);
    }

    const chunks = splitOutMarkdownTables(text);
    const result = [];
    for (const chunk of chunks) {
        if (chunk.type === 'table') {
            result.push(chunk);
        } else if (chunk.value) {
            result.push(...parseInlineAndBlockSegments(chunk.value));
        }
    }
    return result;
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

/**
 * Làm sạch mã SVG ở client-side (Client-side XSS prevention)
 * Loại bỏ script, foreignObject, iframe, và mọi event handler on*
 * @param {string} rawSvg
 * @returns {string}
 */
export function sanitizeClientSvg(rawSvg) {
    if (!rawSvg || typeof rawSvg !== 'string') return '';
    let svg = rawSvg.trim();

    const codeMatch = svg.match(/```(?:xml|svg)?\s*([\s\S]*?)```/i);
    if (codeMatch) {
        svg = codeMatch[1].trim();
    }

    const svgMatch = svg.match(/<svg[\s\S]*?<\/svg>/i);
    if (!svgMatch) return '';
    svg = svgMatch[0];

    svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
    svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    svg = svg.replace(/<\/?(?:iframe|object|embed|applet|meta|link|style)[^>]*>/gi, '');
    svg = svg.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    svg = svg.replace(/\s+(?:href|xlink:href)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');

    if (!svg.includes('xmlns=')) {
        svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    if (!svg.includes('viewBox=') && !svg.includes('viewbox=')) {
        const widthMatch = svg.match(/\bwidth=["']?([0-9]+)["']?/i);
        const heightMatch = svg.match(/\bheight=["']?([0-9]+)["']?/i);
        const width = widthMatch ? widthMatch[1] : 320;
        const height = heightMatch ? heightMatch[1] : 200;
        svg = svg.replace(/<svg\b/i, `<svg viewBox="0 0 ${width} ${height}"`);
    }

    return svg;
}
