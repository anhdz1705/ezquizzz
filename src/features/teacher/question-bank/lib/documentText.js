import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export const DOCUMENT_ACCEPT = '.txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;
const PDF_SCAN_SAMPLE_PAGES = 8;
const PDF_SCAN_MIN_CHARS = 20;

function getExtension(fileName = '') {
    return String(fileName).toLowerCase().split('.').pop();
}

export function validateDocumentFile(file) {
    if (!file) return 'Vui lòng chọn tài liệu.';
    if (file.size > MAX_DOCUMENT_BYTES) return 'Tài liệu vượt quá giới hạn 10MB.';
    if (!['txt', 'pdf', 'docx'].includes(getExtension(file.name))) {
        return 'Chỉ hỗ trợ tài liệu TXT, PDF có lớp văn bản hoặc Word (.docx).';
    }
    return '';
}

function normalizeExtractedText(value = '') {
    return String(value)
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function escapeMarkdownCell(text = '') {
    return String(text || '')
        .replace(/\s+/g, ' ')
        .replace(/\|/g, '\\|')
        .trim();
}

function buildMarkdownTable(rows = []) {
    const cleanedRows = rows
        .map((row) => row.map((cell) => escapeMarkdownCell(cell)))
        .filter((row) => row.some(Boolean));
    if (cleanedRows.length < 2) {
        return cleanedRows.map((r) => r.filter(Boolean).join(' — ')).join('\n');
    }
    const colCount = Math.max(...cleanedRows.map((r) => r.length));
    if (colCount < 2) {
        return cleanedRows.map((r) => r.join(' ')).join('\n');
    }
    const padRow = (row) => {
        const padded = row.slice(0, colCount);
        while (padded.length < colCount) padded.push('');
        return `| ${padded.join(' | ')} |`;
    };
    const header = padRow(cleanedRows[0]);
    const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
    const body = cleanedRows.slice(1).map(padRow);
    return [header, separator, ...body].join('\n');
}

export function countMarkdownTables(text = '') {
    if (!text || typeof text !== 'string' || !text.includes('|')) return 0;
    const lines = text.split(/\r?\n/);
    const sepPattern = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
    let count = 0;
    for (let i = 1; i < lines.length; i += 1) {
        if (lines[i - 1].includes('|') && sepPattern.test(lines[i])) {
            count += 1;
        }
    }
    return count;
}

function htmlTableToMarkdown(tableEl) {
    const rows = [];
    tableEl.querySelectorAll('tr').forEach((tr) => {
        const cells = [];
        tr.querySelectorAll('th, td').forEach((cell) => {
            const text = (cell.textContent || '').replace(/\s+/g, ' ').trim();
            const colspan = Math.max(1, Math.min(6, parseInt(cell.getAttribute('colspan') || '1', 10) || 1));
            cells.push(text);
            for (let i = 1; i < colspan; i += 1) {
                cells.push('');
            }
        });
        if (cells.some(Boolean)) {
            rows.push(cells);
        }
    });
    return buildMarkdownTable(rows);
}

/**
 * Tái cấu trúc dòng và bảng biểu từ tọa độ (x, y) của các text item trên 1 trang PDF.
 */
function reconstructPdfPageText(items = []) {
    const positioned = [];
    for (const item of items) {
        const str = String(item?.str || '');
        if (!str.trim()) continue;
        const transform = Array.isArray(item.transform) ? item.transform : null;
        if (!transform || transform.length < 6) {
            positioned.push({ str: str.trim(), x: 0, y: null, width: 0, fontSize: 11, hasEOL: Boolean(item.hasEOL) });
            continue;
        }
        const fontSize = Math.max(6, Math.abs(transform[0]) || Math.abs(transform[3]) || 11);
        positioned.push({
            str: str.trim(),
            x: Number(transform[4]) || 0,
            y: Number(transform[5]) || 0,
            width: Math.max(0, Number(item.width) || (str.length * fontSize * 0.48)),
            fontSize,
            hasEOL: Boolean(item.hasEOL),
        });
    }

    if (positioned.length === 0) return '';

    if (positioned.some((p) => p.y === null)) {
        const lines = [];
        let current = '';
        items.forEach((item) => {
            current += `${item.str || ''}${item.hasEOL ? '' : ' '}`;
            if (item.hasEOL) {
                lines.push(current.trim());
                current = '';
            }
        });
        if (current.trim()) lines.push(current.trim());
        return lines.filter(Boolean).join('\n');
    }

    // Gom các item nằm cùng một hàng theo tọa độ Y
    const sorted = positioned.slice().sort((a, b) => (b.y - a.y) || (a.x - b.x));
    const rows = [];
    for (const item of sorted) {
        const lastRow = rows[rows.length - 1];
        const yTol = Math.max(3.5, item.fontSize * 0.42);
        if (lastRow && Math.abs(lastRow.y - item.y) <= yTol) {
            lastRow.items.push(item);
        } else {
            rows.push({ y: item.y, items: [item] });
        }
    }

    // Tách từng hàng thành các ô nếu khoảng trắng ngang đủ lớn giữa các cụm chữ
    const parsedRows = rows.map((row) => {
        const rowItems = row.items.slice().sort((a, b) => a.x - b.x);
        const cells = [];
        let currentCell = rowItems[0].str;
        let prevEnd = rowItems[0].x + rowItems[0].width;
        let prevFont = rowItems[0].fontSize;

        for (let i = 1; i < rowItems.length; i += 1) {
            const curr = rowItems[i];
            const gap = curr.x - prevEnd;
            const colGapThreshold = Math.max(18, Math.max(prevFont, curr.fontSize) * 1.9);
            if (gap >= colGapThreshold) {
                cells.push(currentCell.trim());
                currentCell = curr.str;
            } else {
                const needsSpace = gap > Math.max(1.5, curr.fontSize * 0.14);
                currentCell += `${needsSpace ? ' ' : ''}${curr.str}`;
            }
            prevEnd = Math.max(prevEnd, curr.x + curr.width);
            prevFont = curr.fontSize;
        }
        cells.push(currentCell.trim());
        return {
            cells: cells.filter(Boolean),
            plainLine: cells.filter(Boolean).join(' '),
        };
    });

    // Nhận diện khối bảng biểu: >= 3 hàng liên tiếp đều có từ 2 đến 8 cột
    const outputBlocks = [];
    let idx = 0;

    while (idx < parsedRows.length) {
        const start = idx;
        if (parsedRows[start].cells.length >= 2 && parsedRows[start].cells.length <= 8) {
            let end = start;
            while (
                end + 1 < parsedRows.length
                && parsedRows[end + 1].cells.length >= 2
                && parsedRows[end + 1].cells.length <= 8
            ) {
                end += 1;
            }
            if (end - start + 1 >= 3) {
                const tableRows = parsedRows.slice(start, end + 1).map((r) => r.cells);
                const mdTable = buildMarkdownTable(tableRows);
                if (mdTable.includes('\n| ---')) {
                    outputBlocks.push(`\n${mdTable}\n`);
                    idx = end + 1;
                    continue;
                }
            }
        }
        outputBlocks.push(parsedRows[idx].plainLine);
        idx += 1;
    }

    return outputBlocks.filter(Boolean).join('\n');
}

async function extractPdfText(arrayBuffer, options = {}) {
    const {
        maxChars = 250000,
        onProgress = null,
        isCancelled = null,
    } = options;

    const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const document = await loadingTask.promise;

    try {
        const pageCount = Math.min(document.numPages, MAX_PDF_PAGES);
        const pageTexts = [];
        let totalChars = 0;
        let nonWhitespaceChars = 0;
        const scanProbeLimit = Math.min(pageCount, PDF_SCAN_SAMPLE_PAGES);

        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
            if (isCancelled?.()) {
                return '';
            }
            const page = await document.getPage(pageNumber);
            const content = await page.getTextContent();
            const pageText = reconstructPdfPageText(content.items || []);
            if (pageText) {
                pageTexts.push(pageText);
                totalChars += pageText.length + 2;
                nonWhitespaceChars += pageText.replace(/\s+/g, '').length;
            }

            if (typeof onProgress === 'function') {
                onProgress({
                    currentPage: pageNumber,
                    totalPages: pageCount,
                    extractedChars: Math.min(totalChars, maxChars),
                });
            }

            // Phát hiện sớm PDF scan ảnh (không có lớp văn bản) để không lãng phí đọc hàng trăm trang trống
            if (pageCount >= 3 && pageNumber === scanProbeLimit && nonWhitespaceChars < PDF_SCAN_MIN_CHARS) {
                throw new Error('Tệp PDF này là bản quét hình ảnh (không có lớp văn bản). Vui lòng dùng PDF có thể bôi đen chữ hoặc file Word (.docx).');
            }

            // Dừng đọc sớm ngay khi đã đủ dung lượng văn bản tối đa
            if (maxChars > 0 && totalChars >= maxChars) {
                break;
            }
        }
        return normalizeExtractedText(pageTexts.join('\n\n'));
    } finally {
        await document.destroy();
    }
}

async function extractDocxText(arrayBuffer) {
    const module = await import('mammoth');
    const mammoth = module.default || module;

    if (typeof DOMParser === 'undefined' || typeof mammoth.convertToHtml !== 'function') {
        const fallback = await mammoth.extractRawText({ arrayBuffer });
        return normalizeExtractedText(fallback.value);
    }

    // Chuyển sang HTML để bảo toàn cấu trúc bảng biểu (<table>) thành Markdown Table thay vì ghép phẳng chữ
    const htmlResult = await mammoth.convertToHtml(
        { arrayBuffer },
        {
            convertImage: mammoth.images.imgElement(async () => ({ src: '' })),
        }
    );

    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlResult.value || '', 'text/html');
    const body = doc.body;
    if (!body) {
        const fallback = await mammoth.extractRawText({ arrayBuffer });
        return normalizeExtractedText(fallback.value);
    }

    const blocks = [];
    const walkNodes = (container) => {
        Array.from(container.childNodes).forEach((node) => {
            if (node.nodeType === 3) {
                const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
                if (text) blocks.push(text);
                return;
            }
            if (node.nodeType !== 1) return;
            const tag = node.tagName.toLowerCase();

            if (tag === 'table') {
                const mdTable = htmlTableToMarkdown(node);
                if (mdTable) blocks.push(`\n${mdTable}\n`);
                return;
            }

            if (tag === 'ul' || tag === 'ol') {
                const listLines = [];
                Array.from(node.children).forEach((li, idx) => {
                    const liText = (li.textContent || '').replace(/\s+/g, ' ').trim();
                    if (liText) {
                        listLines.push(tag === 'ol' ? `${idx + 1}. ${liText}` : `- ${liText}`);
                    }
                });
                if (listLines.length > 0) blocks.push(listLines.join('\n'));
                return;
            }

            if (/^h[1-6]$/.test(tag)) {
                const heading = (node.textContent || '').replace(/\s+/g, ' ').trim();
                if (heading) blocks.push(heading);
                return;
            }

            if (tag === 'p' || tag === 'blockquote' || tag === 'pre') {
                if (node.querySelector('table')) {
                    walkNodes(node);
                    return;
                }
                // Bảo toàn xuống dòng (<br>) bên trong các khối code của file Word
                if (tag === 'pre' || node.querySelector('br')) {
                    const clone = node.cloneNode(true);
                    clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
                    const multiline = String(clone.textContent || '')
                        .replace(/\r\n/g, '\n')
                        .split('\n')
                        .map((ln) => ln.replace(/[ \t]+$/g, ''))
                        .join('\n')
                        .trim();
                    if (multiline) blocks.push(multiline);
                    return;
                }
                const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
                if (text) blocks.push(text);
                return;
            }

            walkNodes(node);
        });
    };

    walkNodes(body);
    const extracted = normalizeExtractedText(blocks.join('\n\n'));
    if (!extracted) {
        const fallback = await mammoth.extractRawText({ arrayBuffer });
        return normalizeExtractedText(fallback.value);
    }
    return extracted;
}

export async function extractTextFromDocument(file, options = {}) {
    const validationError = validateDocumentFile(file);
    if (validationError) throw new Error(validationError);

    const extension = getExtension(file.name);
    if (extension === 'txt') return normalizeExtractedText(await file.text());

    const arrayBuffer = await file.arrayBuffer();
    if (extension === 'pdf') return extractPdfText(arrayBuffer, options);
    return extractDocxText(arrayBuffer);
}
