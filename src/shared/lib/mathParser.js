import katex from 'katex';

/**
 * Regex phân tách chuỗi thành các đoạn media, svg, math và text:
 * 1. ```svg <svg>...</svg> ``` hoặc <svg>...</svg> (sơ đồ vector)
 * 2. ![alt](url) (hình ảnh Markdown liên kết hoặc base64)
 * 3. $$ ... $$ (display math dạng cặp hai dấu đô la)
 * 4. \[ ... \] (display math dạng chuẩn LaTeX)
 * 5. $ ... $   (inline math: không bắt đầu và không kết thúc bằng khoảng trắng để tránh nhầm với ký tự tiền tệ như $100)
 * 6. \( ... \) (inline math dạng chuẩn LaTeX)
 */
const RICH_CONTENT_SPLIT_REGEX = /(```(?:xml|svg)?\s*<svg[\s\S]*?<\/svg>\s*```|<svg[\s\S]*?<\/svg>|!\[[^\]]*\]\((?:https?:\/\/[^\s)]+|data:image\/[^\s)]+|\/[^\s)]+)\)|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$(?!\s)(?:\\\$|[^$])+?(?<!\s)\$|\\\(.*?\\\))/g;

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
 * Kiểm tra nhanh chuỗi có chứa nội dung đa phương tiện (Toán, Ảnh Markdown, Sơ đồ SVG) hay không.
 * @param {string} text
 * @returns {boolean}
 */
export function hasRichContent(text) {
    if (!text || typeof text !== 'string') return false;
    return hasMath(text) || text.includes('![') || text.includes('<svg');
}

/**
 * Tách nội dung văn bản thành các segment text thuần, math, image và svg.
 * @param {string} text - Văn bản chứa công thức hoặc hình ảnh/sơ đồ.
 * @returns {Array<{type: 'text'|'math'|'image'|'svg', value?: string, formula?: string, displayMode?: boolean, alt?: string, url?: string, svg?: string, raw?: string}>}
 */
export function parseMathContent(text) {
    if (!text || typeof text !== 'string') return [];

    // Tối ưu hóa: nếu không có bất kỳ ký hiệu phong phú nào, trả về 1 segment text duy nhất
    if (!hasRichContent(text)) {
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
        // 2. Hình ảnh Markdown ![alt](url)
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
        // 3. Display Math $$...$$ hoặc \[...\]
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
        // 4. Inline Math \(...\) hoặc $...$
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
        // 5. Văn bản thuần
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

    // Bóc tách nếu bị bọc trong markdown code fence
    const codeMatch = svg.match(/```(?:xml|svg)?\s*([\s\S]*?)```/i);
    if (codeMatch) {
        svg = codeMatch[1].trim();
    }

    const svgMatch = svg.match(/<svg[\s\S]*?<\/svg>/i);
    if (!svgMatch) return '';
    svg = svgMatch[0];

    // Loại bỏ các thẻ có thể thực thi mã độc
    svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
    svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    svg = svg.replace(/<\/?(?:iframe|object|embed|applet|meta|link|style)[^>]*>/gi, '');

    // Loại bỏ mọi thuộc tính event handler dạng on* (onload, onclick, onerror,...)
    svg = svg.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    // Loại bỏ javascript: trong href hoặc xlink:href
    svg = svg.replace(/\s+(?:href|xlink:href)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');

    // Đảm bảo có namespace xmlns
    if (!svg.includes('xmlns=')) {
        svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    // Đảm bảo có viewBox
    if (!svg.includes('viewBox=') && !svg.includes('viewbox=')) {
        const widthMatch = svg.match(/\bwidth=["']?([0-9]+)["']?/i);
        const heightMatch = svg.match(/\bheight=["']?([0-9]+)["']?/i);
        const width = widthMatch ? widthMatch[1] : 320;
        const height = heightMatch ? heightMatch[1] : 200;
        svg = svg.replace(/<svg\b/i, `<svg viewBox="0 0 ${width} ${height}"`);
    }

    return svg;
}

