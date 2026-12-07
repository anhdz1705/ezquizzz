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
        || text.includes('![')
        || text.includes('<svg')
        || text.includes('`')
        || BOLD_PATTERN.test(text)
        || ITALIC_PATTERN.test(text)
        || LIST_LINE_PATTERN.test(text)
    );
}

/**
 * Tách nội dung văn bản thành các segment text, code_block, inline_code, math, image và svg.
 * @param {string} text
 * @returns {Array<object>}
 */
export function parseMathContent(text) {
    if (!text || typeof text !== 'string') return [];

    // Nếu không có ký hiệu đặc biệt (trừ markdown text cơ bản), giữ 1 segment text duy nhất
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
