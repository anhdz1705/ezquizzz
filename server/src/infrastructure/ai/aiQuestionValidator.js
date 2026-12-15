const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VIETNAMESE_DIACRITIC_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const FORBIDDEN_OPTION_PATTERNS = [
    /^tất cả (?:các )?(?:đáp án|phương án|ý|câu)(?: trên| ở trên| đều đúng| đều sai)?$/i,
    /^cả [a-d](?:\s*,\s*[a-d])?\s+và\s+[a-d](?: đều đúng| đều sai)?$/i,
    /^không có (?:đáp án|phương án|ý|câu) nào(?: trên| ở trên)? đúng$/i,
    /^all of the above$/i,
    /^none of the above$/i,
    /^both [a-d] and [a-d]$/i,
];

function hasVietnameseDiacritics(text = '') {
    return Boolean(text && typeof text === 'string' && VIETNAMESE_DIACRITIC_REGEX.test(text));
}

function isForbiddenLazyOption(text = '') {
    const normalized = compactText(text).replace(/[.!?,;:]+$/g, '').trim();
    if (!normalized) return false;
    return FORBIDDEN_OPTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

const TABLE_SEPARATOR_LINE_REGEX = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/m;

const ORPHAN_TABLE_REF_REGEX = /(?:dựa vào|theo|từ|xem|quan sát|nhìn vào|trong|ở|cho|xét)\s+(?:bảng(?:\s+(?:dữ liệu|số liệu|thống kê|phân bố|phân phối|so sánh|chân trị|chân lý|kết quả|sau|trên|dưới|bên trên|bên dưới|này|\d+(?:\.\d+)*)))(?=\s|[,.:;?!)])|(?:based on|according to|from|in|look at|see|refer to|given)\s+(?:the\s+)?(?:table(?:\s+(?:above|below|shown|given|provided|\d+(?:\.\d+)*)))(?=\s|[,.:;?!)])/i;

const ORPHAN_FIGURE_REF_REGEX = /(?:dựa vào|theo|từ|xem|quan sát|nhìn vào|trong|ở)\s+(?:hình(?:\s+(?:vẽ|minh họa|ảnh|sau|trên|dưới|bên trên|bên dưới|này|\d+(?:\.\d+)*))|sơ đồ(?:\s+(?:sau|trên|dưới|bên trên|bên dưới|này|\d+(?:\.\d+)*))|biểu đồ(?:\s+(?:sau|trên|dưới|bên trên|bên dưới|này|\d+(?:\.\d+)*))|đồ thị(?:\s+(?:sau|trên|dưới|bên trên|bên dưới|này|\d+(?:\.\d+)*)))(?=\s|[,.:;?!)])|(?:based on|according to|from|in|look at|see|refer to)\s+(?:the\s+)?(?:figure|fig\.|diagram|chart|graph|image|illustration)(?:\s+(?:above|below|shown|given|provided|\d+(?:\.\d+)*))(?=\s|[,.:;?!)])/i;

function compactText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function hasMarkdownTable(text = '') {
    if (!text || typeof text !== 'string' || !text.includes('|') || !text.includes('\n')) return false;
    return TABLE_SEPARATOR_LINE_REGEX.test(text);
}

function hasMultilineStructuredContent(text = '') {
    if (!text || typeof text !== 'string') return false;
    return hasMarkdownTable(text) || /```[\s\S]*?```/.test(text);
}

function normalizeStructuredText(value = '') {
    const rawLines = String(value || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .split('\n');

    let inCodeFence = false;
    const normalizedLines = rawLines.map((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('```')) {
            inCodeFence = !inCodeFence;
            return trimmed;
        }
        // Bảo toàn tuyệt đối khoảng trắng thụt lề (4 spaces / tab) bên trong khối code
        if (inCodeFence) {
            return line.replace(/[ \t]+$/g, '');
        }
        return line.replace(/[ \t]{2,}/g, ' ').trimEnd();
    });

    return normalizedLines.join('\n').trim();
}

function prettyFormatCStyleBlock(rawCode = '') {
    const code = String(rawCode || '').replace(/\s+/g, ' ').trim();
    if (!code) return code;

    const lines = [];
    let current = '';
    let indent = 0;
    let parenDepth = 0;
    let inString = false;
    let quoteChar = '';

    const pushCurrent = () => {
        const clean = current.trim();
        if (clean) {
            lines.push(`${'    '.repeat(Math.max(0, indent))}${clean}`);
        }
        current = '';
    };

    for (let i = 0; i < code.length; i += 1) {
        const ch = code[i];
        const prev = i > 0 ? code[i - 1] : '';

        if (inString) {
            current += ch;
            if (ch === quoteChar && prev !== '\\') {
                inString = false;
                quoteChar = '';
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            inString = true;
            quoteChar = ch;
            current += ch;
            continue;
        }

        if (ch === '(') {
            parenDepth += 1;
            current += ch;
            continue;
        }
        if (ch === ')') {
            parenDepth = Math.max(0, parenDepth - 1);
            current += ch;
            continue;
        }

        if (ch === '{') {
            current = `${current.trimEnd()} {`;
            pushCurrent();
            indent += 1;
            continue;
        }
        if (ch === '}') {
            pushCurrent();
            indent = Math.max(0, indent - 1);
            // Nếu ngay sau } là dấu ; (vd: struct { ... };) hoặc từ khóa else/while thì gộp hợp lý
            const rest = code.slice(i + 1).trimStart();
            if (rest.startsWith(';')) {
                lines.push(`${'    '.repeat(indent)}};`);
                const semiOffset = code.indexOf(';', i + 1);
                i = semiOffset;
            } else {
                lines.push(`${'    '.repeat(indent)}}`);
            }
            continue;
        }
        if (ch === ';' && parenDepth === 0) {
            current += ';';
            pushCurrent();
            continue;
        }
        current += ch;
    }

    pushCurrent();
    return lines.join('\n');
}

/**
 * Lưới an toàn tự động tách các đoạn mã nguồn C/C++/Java dạng `{ ...; ... }` bị AI viết dồn
 * trên 1 dòng văn xuôi (vd: "Xét hàm: int f(int n) { if (n < 10) return n; return ...; }.")
 * sang khối mã Markdown fenced (```c ... ```) có thụt lề rõ ràng.
 * Tuyệt đối không động vào văn bản đã có ``` hoặc công thức LaTeX $...$.
 */
function autoFenceInlineCodeBlocks(text = '') {
    if (!text || typeof text !== 'string' || text.includes('```') || !text.includes('{') || !text.includes(';')) {
        return text;
    }

    const startPattern = /(?:^|(?<=[:.\s]))((?:(?:static|const|unsigned|signed|long|short|typedef)\s+)*(?:void|int|char|float|double|bool|size_t|FILE\s*\*|struct(?:\s+\w+)?|union(?:\s+\w+)?|enum(?:\s+\w+)?|for|while|switch|if|do)\b[^{}\n$]{0,90})\{/g;
    let match;
    while ((match = startPattern.exec(text)) !== null) {
        const matchStart = match.index;
        // Không can thiệp nếu nằm bên trong công thức toán $...$
        const prefixBefore = text.slice(0, matchStart);
        const dollarCount = (prefixBefore.match(/(?<!\\)\$/g) || []).length;
        if (dollarCount % 2 === 1) continue;

        const openBraceIdx = startPattern.lastIndex - 1;
        let depth = 0;
        let inString = false;
        let quoteChar = '';
        let closeBraceIdx = -1;

        for (let i = openBraceIdx; i < text.length; i += 1) {
            const ch = text[i];
            const prev = i > 0 ? text[i - 1] : '';
            if (inString) {
                if (ch === quoteChar && prev !== '\\') {
                    inString = false;
                    quoteChar = '';
                }
                continue;
            }
            if (ch === '"' || ch === "'") {
                inString = true;
                quoteChar = ch;
                continue;
            }
            if (ch === '{') depth += 1;
            else if (ch === '}') {
                depth -= 1;
                if (depth === 0) {
                    closeBraceIdx = i;
                    break;
                }
            }
        }

        if (closeBraceIdx === -1) continue;

        let endIdx = closeBraceIdx + 1;
        // Kèm dấu `;` ngay sau `}` (vd: struct/typedef/do-while)
        const afterClose = text.slice(endIdx);
        const trailingSemi = afterClose.match(/^\s*;/);
        if (trailingSemi) {
            endIdx += trailingSemi[0].length;
        }

        const rawSnippet = text.slice(matchStart, endIdx).trim();
        // Chỉ tách thành code block nếu bên trong cặp ngoặc nhọn thực sự có câu lệnh (dấu `;`)
        const bodyInside = text.slice(openBraceIdx + 1, closeBraceIdx);
        if (!bodyInside.includes(';') || rawSnippet.length < 24) continue;

        const formatted = prettyFormatCStyleBlock(rawSnippet);
        const before = text.slice(0, matchStart).trimEnd();
        let after = text.slice(endIdx).trimStart();
        // Gỡ dấu chấm câu đơn lẻ sót ngay sau khối code (vd: "...}. Khi gọi...")
        if (after.startsWith('.')) {
            after = after.slice(1).trimStart();
        }

        const parts = [];
        if (before) parts.push(before);
        parts.push(`\`\`\`c\n${formatted}\n\`\`\``);
        if (after) parts.push(after);
        return parts.join('\n\n');
    }

    return text;
}

function normalizeQuestionText(question) {
    const raw = String(question.questionText || question.content || question.text || '');
    const fenced = autoFenceInlineCodeBlocks(raw);
    return hasMultilineStructuredContent(fenced)
        ? normalizeStructuredText(fenced)
        : compactText(fenced);
}

/**
 * Kiểm tra câu hỏi có tham chiếu tới "bảng trên / hình 2.1 / sơ đồ bên dưới..."
 * nhưng lại KHÔNG đi kèm bảng Markdown, KHÔNG có sơ đồ SVG, KHÔNG có ảnh đính kèm (câu hỏi "bảng/hình ma").
 */
function hasOrphanVisualReference(question = {}) {
    const text = String(question.questionText || question.content || '');
    if (!text) return false;
    const hasTable = hasMarkdownTable(text);
    const hasInlineImg = /!\[[^\]]*\]\([^)]+\)/.test(text) || /<svg[\s\S]*?<\/svg>/i.test(text);
    const hasAttachedVisual = Boolean(question.svgDiagram || question.imageUrl || hasInlineImg);

    if (ORPHAN_TABLE_REF_REGEX.test(text) && !hasTable && !hasAttachedVisual) {
        return true;
    }
    if (ORPHAN_FIGURE_REF_REGEX.test(text) && !hasAttachedVisual) {
        return true;
    }
    return false;
}

function normalizeOption(option) {
    const rawText = compactText(option.optionText || option.option_text || option.text || '');
    return {
        optionText: sanitizeAcademicQuestion(rawText),
        isCorrect: Boolean(option.isCorrect ?? option.is_correct ?? option.correct),
    };
}

function dedupeKey(value) {
    return compactText(value).toLowerCase();
}

/**
 * Chuẩn hóa viết hoa chữ cái đầu tiên của câu sau khi cắt bỏ tiền tố.
 * @param {string} text
 * @returns {string}
 */
function capitalizeFirstChar(text = '') {
    if (!text || typeof text !== 'string') return '';
    const trimmed = text.trim();
    if (!trimmed) return '';
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Kiểm tra xem chuỗi có phải là văn bản tiếng Anh hay không
 * @param {string} text 
 * @returns {boolean}
 */
function isEnglishText(text = '') {
    if (!text || typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    const vietnameseMarkers = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    if (vietnameseMarkers.test(trimmed)) return false;
    const englishWords = /\b(the|and|is|are|was|were|that|this|with|for|from|which|what|where|when|who|why|how|not|have|has|had|will|can|could|should|would|true|false)\b/i;
    return englishWords.test(trimmed);
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi thân câu hỏi (Tiếng Việt & Tiếng Anh):
 * - "Theo Lênin và tài liệu, con đường..." -> "Theo Lênin, con đường..."
 * - "According to the text, the..." -> "The..."
 * - "Based on the reading passage, what..." -> "What..."
 * - "The document states that..." -> "..."
 *
 * @param {string} text - Thân câu hỏi (questionText)
 * @returns {string} Câu hỏi đã được làm sạch tự nhiên, chuẩn văn phong học thuật
 */
function sanitizeAcademicQuestion(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // ── TIẾNG VIỆT ──
    // 1. "Theo/Dựa vào/Căn cứ vào/Từ/Xét/Trong/Ở Chương 5 / Bài tập 1.11 / Bài 4.2 / Phân đoạn 2 / Ví dụ 3.1..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào|Từ|Xét|Trong|Ở)\s+(?:nội dung\s+)?(?:chương|bài tập|bài toán|bài học|bài|ví dụ|phân đoạn|phần|mục)\s+[0-9ivx]+(?:\.[0-9]+)*(?:\s*\([a-z0-9]+\))?(?:\s+của\s+(?:tài liệu|giáo trình|bài giảng|sách))?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 2. "Theo/Dựa vào mục lục của tài liệu bài học..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?mục lục(?:\s+của\s+(?:tài liệu|giáo trình|bài học|sách)(?:\s+bài học)?)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 3. "Nội dung bài tập 3.18 đề cập đến việc / cho biết / nêu rõ..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Nội dung\s+)?(?:bài tập|bài toán|bài|ví dụ|phân đoạn)\s+[0-9]+(?:\.[0-9]+)*\s+(?:đề cập đến việc|đề cập|cho biết|nêu rõ|nói về|yêu cầu)(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 4. "Theo nội dung phân đoạn 2..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:phân đoạn\s+[0-9]+(?:\/[0-9]+)?|phần cuối tài liệu|tài liệu này|tài liệu)(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 5. "Dựa vào nội dung câu (c) trong phần cuối tài liệu..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Dựa vào|Theo|Căn cứ vào)\s+(?:nội dung\s+)?(?:câu|ý|mục)\s*\([a-z0-9]+\)(?:\s+trong\s+[^,;:.?!]+)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 6. "Các câu hỏi (b), (d), (e) trong phần cuối tài liệu..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Các\s+)?câu\s+hỏi\s*\([a-z0-9]+\)(?:,\s*\([a-z0-9]+\))*(?:\s+trong\s+[^,;:.?!]+)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 7. Cụm hỏi về câu con "(a) của bài toán này"
    cleaned = cleaned.replace(
        /Đại lượng nào được khảo sát (?:tại|ở|trong)\s+(?:câu|ý|mục)\s*\([a-z0-9]+\)\s+của\s+bài\s*(?:toán|tập)?\s*(?:này)?\??/gi,
        'Đại lượng nào sau đây cần xác định từ các giả thiết trên?'
    );
    cleaned = cleaned.replace(
        /(?:tại|ở|trong)\s+(?:câu|ý|mục)\s*\([a-z0-9]+\)\s+của\s+bài\s*(?:toán|tập)?\s*(?:này)?/gi,
        'từ các giả thiết trên'
    );
    cleaned = cleaned.replace(
        /(?:tại|ở|trong)\s+(?:câu|ý|mục)\s*\([a-z0-9]+\)/gi,
        ''
    );

    // 8. Các cụm chêm ở giữa hoặc cuối câu tiếng Việt (đặt TRƯỚC khi xóa cụm tài liệu đơn lẻ):
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:được\s+)?(?:nêu|ghi|đề cập|trích dẫn|viết)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên|tiếp))?/gi,
        ''
    );

    // 9. Cụm "giáo trình trong tài liệu tiếp" hoặc "trong tài liệu tiếp tục"
    cleaned = cleaned.replace(
        /\s*(?:giáo trình\s+)?trong\s+tài liệu\s+(?:tiếp\s*tục|tiếp|trên|này)\s*/gi,
        ' '
    );

    // 10. Cụm "trong phần cuối tài liệu" hoặc "trong tài liệu này"
    cleaned = cleaned.replace(/\s*(?:ở|tại|trong)\s+(?:phần cuối\s+)?tài liệu(?:\s+này)?/gi, '');

    // 11. "Theo/Dựa vào [Nhà khoa học/Học thuyết] và tài liệu[,:]" -> "Theo $2, "
    cleaned = cleaned.replace(
        /(Theo|Dựa vào)\s+([^,;:\n]+?)\s+và\s+(?:tài liệu|giáo trình|bài giảng|đoạn trích)(?:,\s*|:\s*|\s+)/gi,
        '$1 $2, '
    );

    // 12. Tiền tố đầu câu: "Theo tài liệu (này/trên/được cung cấp)[,:]", "Theo giáo trình[,:]", "Theo bài giảng[,:]"
    cleaned = cleaned.replace(
        /^(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:tài liệu(?: này| trên| được cung cấp)?|giáo trình|bài giảng|đoạn trích(?: trên)?)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 13. Tiền tố đầu câu: "Được nêu trong tài liệu[,:]", "Được trích dẫn trong bài giảng[,:]"
    cleaned = cleaned.replace(
        /^(?:Được\s+)?(?:nêu|ghi|đề cập|trích dẫn|viết)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên|tiếp))?(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 14. Cụm thừa "và tài liệu" còn sót lại sau tác giả
    cleaned = cleaned.replace(/\s+và\s+tài liệu\b/gi, '');

    // ── TIẾNG ANH ──
    // 15. Exercise / problem / part references in English:
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:From|Consider|In|At|According to|Based on)\s+(?:Exercise|Problem|Example|Section)\s+[0-9]+(?:\.[0-9]+)*(?:\s*\([a-z0-9]+\))?(?:,\s*|:\s*|\s+)/gi,
        ''
    );
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:According to|Based on)\s+(?:the\s+)?table\s+of\s+contents(?:\s+of\s+the\s+(?:document|text|book))?(?:,\s*|:\s*|\s+)/gi,
        ''
    );
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:In|From)\s+(?:part|question)\s*\([a-z0-9]+\)(?:\s+of\s+the\s+problem)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );
    cleaned = cleaned.replace(
        /(?:in|for|of)\s+(?:part|question)\s*\([a-z0-9]+\)\s+of\s+this\s+problem/gi,
        'from the given problem statement'
    );

    // 15. "According to [Author/Theorist] and the text/reading/passage" -> "According to $2, "
    cleaned = cleaned.replace(
        /(According to|Based on)\s+([^,;:\n]+?)\s+and\s+the\s+(?:reading\s+passage|reading\s+text|text|reading|passage|document|article|lecture|material)(?:,\s*|:\s*|\s+)/gi,
        '$1 $2, '
    );

    // 16. Tiền tố đầu câu tiếng Anh: "According to the text/reading/passage...", "Based on the reading...", "As stated in the document..."
    cleaned = cleaned.replace(
        /^(?:According to|Based on|As stated in|As mentioned in|As indicated in|As discussed in)\s+the\s+(?:reading\s+passage|reading\s+text|text|reading|passage|document|article|lecture|lesson|material)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 17. "The passage/document/reading states that..."
    cleaned = cleaned.replace(
        /^(?:The\s+)?(?:reading\s+passage|reading\s+text|passage|reading|document|text|article)\s+(?:clearly\s+states|states|indicates|shows|mentions|points out)\s+that\s+/i,
        ''
    );

    // 18. "In the text/reading/passage..."
    cleaned = cleaned.replace(
        /^(?:In\s+the\s+(?:reading\s+passage|reading\s+text|reading|passage|document|text|article|lesson|material))(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 19. Các cụm chêm tiếng Anh ở giữa hoặc cuối câu (giữ nguyên ngữ pháp khi đi sau to-be)
    cleaned = cleaned.replace(
        /\b(is|are|was|were)\s+(?:(?:explicitly|clearly|directly|specifically)\s+)?(?:stated|mentioned|indicated|described|noted|discussed)\s+in\s+the\s+(?:reading\s+passage|reading\s+text|reading|passage|document|text|article|lesson|material)/gi,
        '$1 accurate'
    );
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:as\s+)?(?:(?:explicitly|clearly|directly|specifically)\s+)?(?:stated|mentioned|indicated|described|noted|discussed)\s+in\s+the\s+(?:reading\s+passage|reading\s+text|reading|passage|document|text|article|lesson|material)/gi,
        ''
    );

    // 20. "and the text/document/passage" còn sót lại sau tác giả
    cleaned = cleaned.replace(/\s+and\s+the\s+(?:reading\s+passage|reading\s+text|document|text|passage|reading|article|material)\b/gi, '');

    // Làm sạch khoảng trắng thừa và chuẩn hóa viết hoa (bảo toàn xuống dòng nếu có bảng Markdown / khối code)
    if (hasMultilineStructuredContent(cleaned)) {
        cleaned = normalizeStructuredText(cleaned);
    } else {
        cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    }
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi lời giải thích:
 * - "Tài liệu nêu rõ giáo trình..." -> "Giáo trình..."
 * - "Theo bài tập 1.11, xác suất..." -> "Xác suất..."
 * - "The reading clearly states that..." -> "..."
 *
 * @param {string} text - Lời giải thích (explanation)
 * @returns {string} Lời giải thích tự nhiên, khách quan
 */
function sanitizeAcademicExplanation(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // ── TIẾNG VIỆT ──
    // 1. "Theo/Dựa vào/Căn cứ vào/Từ/Xét/Trong/Ở Chương 5 / Bài tập 1.11 / Bài 4.2 / Phân đoạn 2 / Mục 3.1..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào|Từ|Xét|Trong|Ở)\s+(?:nội dung\s+)?(?:chương|bài tập|bài toán|bài học|bài|ví dụ|phân đoạn|phần|mục)\s+[0-9ivx]+(?:\.[0-9]+)*(?:\s*\([a-z0-9]+\))?(?:\s+của\s+(?:tài liệu|giáo trình|bài giảng|sách))?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 2. "Theo/Dựa vào mục lục của tài liệu bài học..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?mục lục(?:\s+của\s+(?:tài liệu|giáo trình|bài học|sách)(?:\s+bài học)?)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 3. "Nội dung bài tập 3.18 / chương 5 đề cập đến việc / cho biết / nêu rõ..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Nội dung\s+)?(?:chương|bài tập|bài toán|bài học|bài|ví dụ|phân đoạn)\s+[0-9ivx]+(?:\.[0-9]+)*\s+(?:đề cập đến việc|đề cập|cho biết|nêu rõ|chỉ rõ|khẳng định|định nghĩa|quy định|mô tả|trình bày|nói về|yêu cầu)(?:\s+rằng)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 4. "Theo nội dung phân đoạn 2 / tài liệu này / tài liệu..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:phân đoạn\s+[0-9]+(?:\/[0-9]+)?|phần cuối tài liệu|tài liệu(?: này| trên| được cung cấp)?|giáo trình|bài giảng|đoạn trích(?: trên)?)(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 5. "Dựa vào nội dung câu (c) trong phần cuối tài liệu,"
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Dựa vào|Theo|Căn cứ vào)\s+(?:nội dung\s+)?(?:câu|ý|mục)\s*\([a-z0-9]+\)(?:\s+trong\s+[^,;:.?!]+)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 5b. "Các câu hỏi (b), (d), (e) trong phần cuối tài liệu sử dụng..." -> "Sử dụng..."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Các\s+)?câu\s+hỏi\s*\([a-z0-9]+\)(?:,\s*\([a-z0-9]+\))*(?:\s+trong\s+[^,;:.?!]+)?\s+(sử dụng|nêu|cho thấy|áp dụng)\s+/gi,
        (match, verb) => `${verb} `
    );

    // 6. "Trong/Ở/Tại phần [mô tả]..., tài liệu/giáo trình/bài giảng nêu rõ / định nghĩa / quy định..."
    // VD: "Trong phần phân tích ràng buộc toàn vẹn của ứng dụng quản lý đăng ký chuyên đề, tài liệu nêu rõ mỗi ngành học tối đa là 8 chuyên đề."
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Trong|Ở|Tại|Theo)\s+(?:nội dung\s+)?(?:phần|mục|chương)\s+[^.?!\n]+?,\s*(?:tài liệu|giáo trình|bài giảng|đoạn trích|văn bản|nội dung bài học)\s+(?:nêu rõ|cho biết|chỉ rõ|chỉ ra|khẳng định|ghi rõ|đề cập|định nghĩa|mô tả|trình bày|giải thích|quy định|xác định|nhấn mạnh|liệt kê|cho thấy)(?:\s+rằng)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 6b. "Nội dung phần điều tra doanh thu hộ gia đình nêu rõ: "
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Nội dung\s+)?(?:phần|mục)\s+[^,;:\n.?!]+?\s+(?:nêu rõ|chỉ rõ|chỉ ra|cho biết|khẳng định|định nghĩa|quy định|trình bày|mô tả)(?:\s+rằng)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 7. Các cụm chêm ở giữa hoặc cuối câu (đặt TRƯỚC khi xóa cụm tài liệu đơn lẻ):
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:được\s+)?(?:nêu|ghi|đề cập|trích dẫn|quy định|định nghĩa)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên))?/gi,
        ''
    );

    // 8. Cụm "trong phần cuối tài liệu" / "trong tài liệu này"
    cleaned = cleaned.replace(/\s*(?:ở|tại|trong)\s+(?:phần cuối\s+)?tài liệu(?:\s+này)?/gi, '');

    // 9. "Tài liệu định nghĩa / nêu rõ / mô tả / quy định / trình bày..." (đầu câu hoặc đầu câu thứ 2 trở đi)
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:Tài liệu|Giáo trình|Bài giảng|Đoạn trích|Văn bản|Nội dung bài học)\s+(?:nêu rõ|cho biết|chỉ rõ|chỉ ra|khẳng định|ghi rõ|đề cập|định nghĩa|mô tả|trình bày|giải thích|quy định|xác định|nhấn mạnh|liệt kê|cho thấy)(?:\s+rằng)?(?:\s+giáo trình)?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    // 9b. Cụm ", tài liệu nêu rõ / định nghĩa / cho biết..." xen giữa câu
    cleaned = cleaned.replace(
        /,\s*(?:tài liệu|giáo trình|bài giảng|đoạn trích)\s+(?:nêu rõ|cho biết|chỉ rõ|chỉ ra|khẳng định|ghi rõ|đề cập|định nghĩa|mô tả|trình bày|giải thích|quy định|xác định|nhấn mạnh|cho thấy)(?:\s+rằng)?(?:,\s*|:\s*|\s+)/gi,
        ', '
    );

    cleaned = cleaned.replace(/(?:^|(?<=[.?!]\s*))(?:Tài liệu|Giáo trình|Bài giảng)\s*:\s*/gi, '');

    cleaned = cleaned.replace(
        /^tài liệu\s+(?:nêu rõ|chỉ rõ)\s+(?:giáo trình\s*)?/i,
        ''
    );

    // ── TIẾNG ANH ──
    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:According to|Based on|In|From)\s+(?:Chapter|Section|Unit|Exercise|Problem)\s+[0-9ivx]+(?:\.[0-9]+)*(?:\s+of\s+the\s+(?:document|textbook|material|book))?(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:In|From)\s+(?:the\s+)?[^.?!\n]+?\s+section,\s*(?:the\s+)?(?:reading\s+passage|reading\s+text|passage|reading|document|text|textbook|article|material)\s+(?:clearly\s+states|states|indicates|shows|mentions|points out|confirms|defines|specifies|explains)\s+(?:that\s+)?/gi,
        ''
    );

    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:The\s+)?(?:reading\s+passage|reading\s+text|passage|reading|document|text|textbook|article|material)\s+(?:clearly\s+states|states|indicates|shows|mentions|points out|confirms|defines|specifies|explains|describes)\s+(?:that\s+)?/gi,
        ''
    );

    cleaned = cleaned.replace(
        /(?:^|(?<=[.?!]\s*))(?:According to|Based on|As stated in|As mentioned in|As shown in)\s+the\s+(?:reading\s+passage|reading\s+text|passage|reading|document|text|textbook|article|lesson|material)(?:,\s*|:\s*|\s+)/gi,
        ''
    );

    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:as\s+)?(?:stated|mentioned|indicated|described|noted|defined)\s+in\s+the\s+(?:reading\s+passage|reading\s+text|passage|reading|document|text|textbook|article|lesson|material)/gi,
        ''
    );

    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    // Viết hoa chữ cái đầu của câu đầu tiên và mọi câu sau dấu chấm kết thúc câu
    cleaned = cleaned.replace(/(^|[.?!]\s+)(\p{Ll})/gu, (match, prefix, letter) => `${prefix}${letter.toUpperCase()}`);
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

const VALID_QUESTION_TYPES = new Set(['single_choice', 'multiple_choice', 'true_false', 'fill_blank']);

/**
 * Làm sạch và chuẩn hóa mã vector SVG nhằm đảm bảo an toàn tuyệt đối (chống XSS, script injection).
 * @param {string} rawSvg - Chuỗi mã SVG thô.
 * @returns {string|null} Chuỗi SVG an toàn hoặc null nếu không hợp lệ.
 */
function sanitizeSvgCode(rawSvg = '') {
    if (!rawSvg || typeof rawSvg !== 'string') return null;
    let svg = rawSvg.trim();

    // Bóc tách thẻ <svg>...</svg> nếu chuỗi bị bọc trong markdown code fence
    const codeBlockMatch = svg.match(/```(?:xml|svg)?\s*([\s\S]*?)```/i);
    if (codeBlockMatch) {
        svg = codeBlockMatch[1].trim();
    }

    const svgMatch = svg.match(/<svg[\s\S]*?<\/svg>/i);
    if (!svgMatch) return null;
    svg = svgMatch[0];

    // Loại bỏ hoàn toàn các thẻ nguy hiểm có thể thực thi mã độc
    svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
    svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    svg = svg.replace(/<\/?(?:iframe|object|embed|applet|meta|link|style)[^>]*>/gi, '');

    // Loại bỏ mọi thuộc tính event handler dạng on* (onload, onclick, onerror,...)
    svg = svg.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    // Loại bỏ URI javascript: trong href hoặc xlink:href
    svg = svg.replace(/\s+(?:href|xlink:href)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');

    // Đảm bảo có thuộc tính xmlns
    if (!svg.includes('xmlns=')) {
        svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    // Đảm bảo có viewBox chuẩn nếu thiếu
    if (!svg.includes('viewBox=') && !svg.includes('viewbox=')) {
        const widthMatch = svg.match(/\bwidth=["']?([0-9]+)["']?/i);
        const heightMatch = svg.match(/\bheight=["']?([0-9]+)["']?/i);
        const width = widthMatch ? widthMatch[1] : 320;
        const height = heightMatch ? heightMatch[1] : 200;
        svg = svg.replace(/<svg\b/i, `<svg viewBox="0 0 ${width} ${height}"`);
    }

    return svg;
}

function toDraftQuestion(question) {
    const rawQuestionText = normalizeQuestionText(question);
    const questionText = sanitizeAcademicQuestion(rawQuestionText);
    const rawType = question.questionType || question.question_type || 'single_choice';
    const questionType = VALID_QUESTION_TYPES.has(rawType) ? rawType : 'single_choice';
    const difficulty = VALID_DIFFICULTIES.has(question.difficulty) ? question.difficulty : 'medium';
    let options = Array.isArray(question.options) ? question.options.map(normalizeOption) : [];
    const rawExplanation = compactText(question.explanation || '');
    const explanation = sanitizeAcademicExplanation(rawExplanation);
    const citation = compactText(question.citation || question.sourceCitation || '');

    // Trích xuất visualHint (nếu có)
    let visualHint = null;
    if (question.visualHint && typeof question.visualHint === 'object') {
        const hasImage = Boolean(question.visualHint.hasImage);
        const description = compactText(question.visualHint.description || '');
        const suggestedCaption = compactText(question.visualHint.suggestedCaption || '');
        if (hasImage || description || suggestedCaption) {
            visualHint = {
                hasImage: hasImage || Boolean(description),
                description,
                suggestedCaption,
            };
        }
    }

    // Trích xuất và làm sạch sơ đồ vector SVG (nếu có)
    const rawSvg = typeof question.svgDiagram === 'string'
        ? question.svgDiagram
        : (typeof question.svg === 'string' ? question.svg : '');
    const svgDiagram = rawSvg ? sanitizeSvgCode(rawSvg) : null;
    if (svgDiagram && !visualHint) {
        visualHint = {
            hasImage: true,
            description: 'Sơ đồ minh họa vector SVG',
            suggestedCaption: 'Sơ đồ minh họa',
        };
    }

    // Chuẩn hóa cấu trúc options cho từng loại câu nếu cần
    if (questionType === 'true_false') {
        if (options.length === 2) {
            const hasTrueFalse = options.some((o) => /^(đúng|sai|true|false)$/i.test(o.optionText));
            if (!hasTrueFalse) {
                const isEnglish = isEnglishText(questionText) || options.some((o) => /^(true|false)$/i.test(o.optionText));
                if (isEnglish) {
                    options[0].optionText = 'True';
                    options[1].optionText = 'False';
                } else {
                    options[0].optionText = 'Đúng';
                    options[1].optionText = 'Sai';
                }
            }
        }
    } else if (questionType === 'fill_blank' && options.length > 1) {
        // Với fill_blank, chỉ giữ lại đáp án đúng
        const correctOne = options.find((o) => o.isCorrect) || options[0];
        options = [{ ...correctOne, isCorrect: true }];
    }

    // Trích xuất link ảnh minh họa (nếu có)
    const rawImageUrl = typeof question.imageUrl === 'string'
        ? question.imageUrl.trim()
        : (typeof question.image === 'string' ? question.image.trim() : null);
    const imageUrl = rawImageUrl || null;

    const rawBloom = String(question.bloomLevel || question.bloom_level || '').toLowerCase().trim();
    const validBloomLevels = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'];
    const bloomLevel = validBloomLevels.includes(rawBloom) ? rawBloom : null;
    const cloCode = question.cloCode || question.clo_code || null;
    const cloId = question.cloId || question.clo_id || null;

    return {
        tempId: question.tempId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        questionText,
        content: questionText,
        questionType,
        question_type: questionType,
        difficulty,
        explanation,
        citation,
        visualHint,
        svgDiagram,
        imageUrl,
        bloomLevel,
        bloom_level: bloomLevel,
        cloCode,
        cloId,
        options: options.map((option) => ({
            optionText: option.optionText,
            option_text: option.optionText,
            isCorrect: option.isCorrect,
            is_correct: option.isCorrect,
        })),
    };
}

/**
 * Nhận diện câu hỏi rác liên quan đến thông tin xuất bản, tác giả, nhà xuất bản, mục lục sách.
 * @param {string} text - Thân câu hỏi (questionText)
 * @returns {boolean} True nếu là câu hỏi rác về metadata cần loại bỏ.
 */
function isJunkMetadataQuestion(text = '') {
    if (!text || typeof text !== 'string') return false;
    const lower = text.toLowerCase();

    // 1. Câu hỏi về tác giả, nhà xuất bản, năm xuất bản, mã học phần của tài liệu
    const isPublishing = /(?:tác giả|ai là tác giả|biên soạn|chủ biên|nhà xuất bản|năm xuất bản|mã học phần|xuất bản năm nào|in tại đâu|ai chịu trách nhiệm xuất bản)/i.test(lower)
        && /(?:tài liệu|giáo trình|sách|bài giảng|tham khảo|học phần)/i.test(lower);

    // 2. Câu hỏi về mục lục hoặc tiêu đề chương
    const isToc = /(?:mục lục|table of contents)/i.test(lower)
        || /(?:tiêu đề|tên)\s+của\s+chương\s+[0-9ivx]+/i.test(lower)
        || /chương\s+[0-9ivx]+\s+có\s+tiêu đề\s+là/i.test(lower);

    // 3. Tiếng Anh
    const isEnglishMetadata = /(?:who is the author|what year was .* published|publisher of this|course code of this|according to the table of contents)/i.test(lower);

    return Boolean(isPublishing || isToc || isEnglishMetadata);
}

function validateGeneratedQuestions(questions, requestedCount = 10, options = {}) {
    const maxCount = Math.max(1, Number(options.maxCount || requestedCount || 10));
    const safeRequestedCount = Math.max(1, Math.min(Number(requestedCount) || maxCount, maxCount));

    if (!Array.isArray(questions)) {
        const error = new Error('AI trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại với nội dung rõ ràng hơn.');
        error.statusCode = 422;
        throw error;
    }

    const seen = new Set();
    const validQuestions = [];
    const errors = [];

    for (const rawQuestion of questions) {
        if (validQuestions.length >= safeRequestedCount) break;
        const question = toDraftQuestion(rawQuestion || {});
        const key = dedupeKey(question.questionText);

        if (!question.questionText) {
            errors.push('Một câu hỏi thiếu nội dung.');
            continue;
        }
        if (question.questionText.length > 20000) {
            errors.push('Một câu hỏi vượt quá độ dài cho phép.');
            continue;
        }
        if (isJunkMetadataQuestion(question.questionText)) {
            // Tự động bỏ qua câu hỏi rác về thông tin xuất bản / mục lục
            continue;
        }
        if (hasOrphanVisualReference(question)) {
            // Chặn câu hỏi "bảng/hình ma" (vd: "Dựa vào bảng trên..." nhưng không nhúng bảng hay SVG/ảnh) để lượt top-up tự sinh bù
            errors.push('Một câu hỏi tham chiếu đến bảng biểu hoặc hình vẽ không tồn tại trong đề.');
            continue;
        }
        if (seen.has(key)) {
            continue;
        }
        if (!VALID_DIFFICULTIES.has(question.difficulty)) {
            errors.push('Một câu hỏi có độ khó không hợp lệ.');
            continue;
        }
        // Ép chặt mức độ khó khi giảng viên chọn cố định 1 mức (easy / medium / hard) hoặc phân bổ có mức bằng 0
        if (VALID_DIFFICULTIES.has(options.difficulty) && question.difficulty !== options.difficulty) {
            errors.push(`Câu hỏi có độ khó "${question.difficulty}" không khớp mức độ yêu cầu "${options.difficulty}".`);
            continue;
        }
        if (options.difficulty === 'mixed' && options.distribution && typeof options.distribution === 'object') {
            const allowedInDist = ['easy', 'medium', 'hard'].filter((lvl) => Number(options.distribution[lvl]) > 0);
            if (allowedInDist.length > 0 && !allowedInDist.includes(question.difficulty)) {
                errors.push(`Câu hỏi có độ khó "${question.difficulty}" không nằm trong ma trận phân bổ yêu cầu.`);
                continue;
            }
        }
        if (!VALID_QUESTION_TYPES.has(question.questionType)) {
            errors.push('Một câu hỏi có loại câu hỏi không hợp lệ.');
            continue;
        }
        // Ép chặt loại câu hỏi khi giảng viên chọn cụ thể (không phải 'auto')
        if (VALID_QUESTION_TYPES.has(options.questionType) && question.questionType !== options.questionType) {
            errors.push(`Câu hỏi có định dạng "${question.questionType}" không khớp định dạng yêu cầu "${options.questionType}".`);
            continue;
        }
        if (!Array.isArray(question.options) || question.options.length === 0) {
            errors.push('Một câu hỏi không có lựa chọn đáp án.');
            continue;
        }
        if (question.options.some((option) => !option.optionText || option.optionText.length > 1000)) {
            errors.push('Một lựa chọn bị trống hoặc quá dài.');
            continue;
        }

        // Kiểm tra tính thuần ngôn ngữ: đề thi tiếng Anh tuyệt đối không được rò rỉ tiếng Việt
        if (options.language === 'en') {
            const hasVietnameseLeak = hasVietnameseDiacritics(question.questionText)
                || question.options.some((option) => hasVietnameseDiacritics(option.optionText))
                || hasVietnameseDiacritics(question.explanation);
            if (hasVietnameseLeak) {
                errors.push('Câu hỏi tiếng Anh chứa nội dung tiếng Việt không hợp lệ.');
                continue;
            }
        }

        // Chặn trùng lặp nội dung giữa các phương án trong cùng 1 câu hỏi
        if (question.options.length > 1) {
            const uniqueOptionKeys = new Set(question.options.map((option) => dedupeKey(option.optionText)));
            if (uniqueOptionKeys.size < question.options.length) {
                errors.push('Một câu hỏi có các phương án lựa chọn bị trùng lặp nội dung.');
                continue;
            }
        }

        // Chặn phương án "Tất cả các đáp án trên" / "Cả A và B" / "All of the above"
        if (
            (question.questionType === 'single_choice' || question.questionType === 'multiple_choice')
            && question.options.some((option) => isForbiddenLazyOption(option.optionText))
        ) {
            errors.push('Một câu hỏi chứa phương án không đạt chuẩn học thuật ("Tất cả các đáp án trên" / "All of the above").');
            continue;
        }

        const correctCount = question.options.filter((option) => option.isCorrect).length;

        if (question.questionType === 'single_choice') {
            if (question.options.length !== 4) {
                errors.push('Câu hỏi trắc nghiệm một đáp án phải có đúng 4 lựa chọn.');
                continue;
            }
            if (correctCount !== 1) {
                errors.push('Câu hỏi trắc nghiệm một đáp án phải có đúng 1 đáp án đúng.');
                continue;
            }
        } else if (question.questionType === 'multiple_choice') {
            if (question.options.length < 3 || question.options.length > 6) {
                errors.push('Câu hỏi nhiều đáp án phải có từ 3 đến 6 lựa chọn.');
                continue;
            }
            if (correctCount < 2 || correctCount >= question.options.length) {
                errors.push('Câu hỏi nhiều đáp án phải có từ 2 đáp án đúng trở lên và không đúng toàn bộ.');
                continue;
            }
            // Đảm bảo thân câu hỏi có ghi chú chọn nhiều đáp án
            if (!question.questionText.includes('(') && !question.questionText.toLowerCase().includes('chọn') && !question.questionText.toLowerCase().includes('select')) {
                const isEnglish = isEnglishText(question.questionText);
                question.questionText = isEnglish
                    ? `${question.questionText} (Select all correct answers)`
                    : `${question.questionText} (Chọn các phương án đúng)`;
                question.content = question.questionText;
            }
        } else if (question.questionType === 'true_false') {
            if (question.options.length !== 2) {
                errors.push('Câu hỏi Đúng/Sai phải có đúng 2 lựa chọn.');
                continue;
            }
            if (correctCount !== 1) {
                errors.push('Câu hỏi Đúng/Sai phải có đúng 1 đáp án đúng.');
                continue;
            }
        } else if (question.questionType === 'fill_blank') {
            if (question.options.length !== 1 || !question.options[0].isCorrect) {
                errors.push('Câu hỏi điền chỗ trống phải có đúng 1 đáp án điền vào.');
                continue;
            }
            // Đảm bảo thân câu hỏi có ký hiệu chỗ trống
            if (!question.questionText.includes('[...]') && !question.questionText.includes('___')) {
                question.questionText = `${question.questionText} [...]`;
                question.content = question.questionText;
            }
        }

        seen.add(key);
        validQuestions.push(question);
    }

    if (!validQuestions.length) {
        const error = new Error(errors[0] || 'AI trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại với nội dung rõ ràng hơn.');
        error.statusCode = 422;
        error.details = errors;
        throw error;
    }

    return validQuestions;
}

module.exports = {
    validateGeneratedQuestions,
    compactText,
    isEnglishText,
    hasVietnameseDiacritics,
    isForbiddenLazyOption,
    sanitizeAcademicQuestion,
    sanitizeAcademicExplanation,
    isJunkMetadataQuestion,
    hasMarkdownTable,
    hasOrphanVisualReference,
    autoFenceInlineCodeBlocks,
    sanitizeSvgCode,
    VALID_QUESTION_TYPES,
};
