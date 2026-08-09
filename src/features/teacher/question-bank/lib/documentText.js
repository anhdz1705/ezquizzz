import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export const DOCUMENT_ACCEPT = '.txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 100;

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

async function extractPdfText(arrayBuffer) {
    const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const document = await loadingTask.promise;

    try {
        const pageCount = Math.min(document.numPages, MAX_PDF_PAGES);
        const pageTexts = [];
        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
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
            pageTexts.push(lines.filter(Boolean).join('\n'));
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

export async function extractTextFromDocument(file) {
    const validationError = validateDocumentFile(file);
    if (validationError) throw new Error(validationError);

    const extension = getExtension(file.name);
    if (extension === 'txt') return normalizeExtractedText(await file.text());

    const arrayBuffer = await file.arrayBuffer();
    if (extension === 'pdf') return extractPdfText(arrayBuffer);
    return extractDocxText(arrayBuffer);
}
