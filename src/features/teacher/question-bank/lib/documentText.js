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
            const lines = [];
            let currentLine = '';
            content.items.forEach((item) => {
                currentLine += `${item.str || ''}${item.hasEOL ? '' : ' '}`;
                if (item.hasEOL) {
                    lines.push(currentLine.trim());
                    currentLine = '';
                }
            });
            if (currentLine.trim()) lines.push(currentLine.trim());
            const pageText = lines.filter(Boolean).join('\n');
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
    const result = await mammoth.extractRawText({ arrayBuffer });
    return normalizeExtractedText(result.value);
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
