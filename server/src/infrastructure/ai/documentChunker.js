/**
 * Module Document Chunker phục vụ Pha 1: RAG-lite (Retrieval-Augmented Generation).
 * Cung cấp các hàm phân đoạn tài liệu (chunking), chấm điểm liên quan (TF-IDF scoring),
 * và lựa chọn các đoạn phù hợp nhất (context retrieval) làm ngữ cảnh cho LLM.
 */

const { tokenize } = require('./textUtils');

/**
 * Đếm số từ trong chuỗi văn bản.
 * @param {string} text
 * @returns {number}
 */
function countWords(text = '') {
    if (!text || typeof text !== 'string') return 0;
    const matches = text.trim().match(/\S+/gu);
    return matches ? matches.length : 0;
}

/**
 * Phân chia tài liệu thành các đoạn (chunks) có kích thước xấp xỉ `chunkSize` từ,
 * với độ gối đầu `overlapSize` từ giữa 2 chunk liên tiếp.
 *
 * @param {string} text - Toàn bộ nội dung tài liệu đã trích xuất.
 * @param {object} [options]
 * @param {number} [options.chunkSize=500] - Số từ mục tiêu cho mỗi chunk.
 * @param {number} [options.overlapSize=50] - Số từ overlap giữa các chunk.
 * @param {number} [options.minChunkSize=80] - Ngưỡng số từ tối thiểu để giữ chunk riêng lẻ.
 * @returns {Array<{ index: number, text: string, wordCount: number, startPosition: number }>}
 */
function chunkDocument(text = '', options = {}) {
    const {
        chunkSize = 500,
        overlapSize = 50,
        minChunkSize = 80,
    } = options;

    if (!text || typeof text !== 'string') return [];
    const trimmed = text.trim();
    if (!trimmed) return [];

    const totalWords = countWords(trimmed);
    // Nếu tài liệu ngắn hơn hoặc bằng chunkSize -> bypass, trả về 1 chunk duy nhất
    if (totalWords <= chunkSize) {
        return [{
            index: 0,
            text: trimmed,
            wordCount: totalWords,
            startPosition: 0,
        }];
    }

    // 1. Tách văn bản thành các đoạn tự nhiên (ưu tiên 2 dấu xuống dòng, sau đó 1 xuống dòng)
    let rawParagraphs = trimmed.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    if (rawParagraphs.length === 1 && trimmed.includes('\n')) {
        rawParagraphs = trimmed.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    }

    // 2. Với đoạn văn quá dài (> chunkSize), tách tiếp theo câu để không cắt ngang câu
    const atomicBlocks = [];
    for (const paragraph of rawParagraphs) {
        if (countWords(paragraph) > chunkSize) {
            const sentences = paragraph.split(/(?<=[.!?。])\s+/).map((s) => s.trim()).filter(Boolean);
            atomicBlocks.push(...sentences);
        } else {
            atomicBlocks.push(paragraph);
        }
    }

    const chunks = [];
    let currentBlocks = [];
    let currentWords = 0;
    let i = 0;

    // 3. Gom các khối thành chunk với độ dài xấp xỉ chunkSize
    while (i < atomicBlocks.length) {
        const block = atomicBlocks[i];
        const blockWords = countWords(block);

        currentBlocks.push(block);
        currentWords += blockWords;

        if (currentWords >= chunkSize && i < atomicBlocks.length - 1) {
            const chunkText = currentBlocks.join('\n\n');
            chunks.push({
                index: chunks.length,
                text: chunkText,
                wordCount: countWords(chunkText),
                startPosition: Math.max(0, text.indexOf(currentBlocks[0])),
            });

            // 4. Tạo phần gối đầu (overlap) cho chunk kế tiếp
            if (overlapSize > 0) {
                let overlapWords = 0;
                const overlapBlocks = [];
                for (let j = currentBlocks.length - 1; j >= 0; j--) {
                    const bw = countWords(currentBlocks[j]);
                    if (overlapWords + bw <= overlapSize || overlapBlocks.length === 0) {
                        overlapBlocks.unshift(currentBlocks[j]);
                        overlapWords += bw;
                    } else {
                        break;
                    }
                }
                currentBlocks = [...overlapBlocks];
                currentWords = overlapWords;
            } else {
                currentBlocks = [];
                currentWords = 0;
            }
        }
        i++;
    }

    // 5. Xử lý phần còn lại sau vòng lặp
    if (currentBlocks.length > 0) {
        const lastChunkText = currentBlocks.join('\n\n');
        const lastWords = countWords(lastChunkText);

        // Nếu chunk cuối quá ngắn và đã có chunk trước đó -> gộp vào chunk trước
        if (lastWords < minChunkSize && chunks.length > 0) {
            const prev = chunks[chunks.length - 1];
            const remainingUnique = currentBlocks.filter((b) => !prev.text.includes(b));
            if (remainingUnique.length > 0) {
                prev.text = `${prev.text}\n\n${remainingUnique.join('\n\n')}`;
                prev.wordCount = countWords(prev.text);
            }
        } else {
            chunks.push({
                index: chunks.length,
                text: lastChunkText,
                wordCount: lastWords,
                startPosition: Math.max(0, text.indexOf(currentBlocks[0])),
            });
        }
    }

    return chunks;
}

/**
 * Chấm điểm mức độ liên quan của từng chunk đối với truy vấn (topic + difficulty + từ khóa)
 * sử dụng kỹ thuật TF-IDF (Term Frequency - Inverse Document Frequency).
 *
 * @param {Array<{ index: number, text: string }>} chunks - Danh sách các chunk.
 * @param {string} query - Chủ đề hoặc từ khóa tìm kiếm.
 * @returns {Array<{ index: number, text: string, score: number, wordCount: number }>} Chunks đã chấm điểm, sắp xếp giảm dần.
 */
function scoreChunks(chunks = [], query = '') {
    if (!Array.isArray(chunks) || chunks.length === 0) return [];

    const queryTerms = tokenize(query);
    if (queryTerms.length === 0) {
        return chunks.map((c) => ({ ...c, score: 0 }));
    }

    const N = chunks.length;
    // Tokenize tất cả chunk một lần
    const tokenizedChunks = chunks.map((c) => tokenize(c.text));

    // Tính Document Frequency (df) và IDF mượt cho mỗi queryTerm:
    // idf(t) = log((N + 1) / (1 + df(t))) + 1
    const idfMap = {};
    for (const term of queryTerms) {
        let df = 0;
        for (const cTokens of tokenizedChunks) {
            if (cTokens.includes(term)) {
                df++;
            }
        }
        idfMap[term] = Math.log((N + 1) / (1 + df)) + 1;
    }

    // Tính TF và tổng điểm TF-IDF cho từng chunk
    const scored = chunks.map((chunk, idx) => {
        const cTokens = tokenizedChunks[idx];
        const totalTokens = cTokens.length;
        let score = 0;

        if (totalTokens > 0) {
            const tokenCounts = {};
            for (const t of cTokens) {
                tokenCounts[t] = (tokenCounts[t] || 0) + 1;
            }

            for (const term of queryTerms) {
                const count = tokenCounts[term] || 0;
                if (count > 0) {
                    const tf = count / totalTokens;
                    score += tf * (idfMap[term] || 1);
                }
            }
        }

        return {
            ...chunk,
            score: Number(score.toFixed(6)),
        };
    });

    // Sắp xếp giảm dần theo điểm số; nếu bằng điểm thì ưu tiên thứ tự xuất hiện ban đầu (index)
    return scored.sort((a, b) => b.score - a.score || a.index - b.index);
}

/**
 * Mô tả vị trí tương đối của chunk trong toàn bộ văn bản.
 * @param {number} idx - Index của chunk.
 * @param {number} total - Tổng số chunk.
 * @returns {string}
 */
function getPositionDescription(idx, total) {
    if (total <= 1) return 'Toàn bộ tài liệu';
    const ratio = idx / Math.max(1, total - 1);
    if (ratio < 0.3) return 'Đầu tài liệu';
    if (ratio < 0.7) return 'Giữa tài liệu';
    return 'Cuối tài liệu';
}

/**
 * Nhận diện xem một đoạn văn bản có phải là mục lục (Table of Contents),
 * thông tin xuất bản, trang bìa sách hoặc danh mục tài liệu tham khảo hay không.
 *
 * @param {string} text - Nội dung chunk.
 * @returns {boolean} True nếu là metadata / mục lục cần loại trừ khỏi ngữ cảnh học tập.
 */
function isMetadataOrToc(text = '') {
    if (!text || typeof text !== 'string') return false;
    const lower = text.toLowerCase();

    // 1. Dấu hiệu Mục lục (Table of Contents)
    const hasTocTitle = /\b(mục lục|table of contents|danh mục nội dung)\b/i.test(lower);
    const tocPatternMatches = (text.match(/(?:chương|phần|bài|mục)\s+[0-9ivx]+[\s\S]{1,50}?(?:trang|\.{3,}|\t)\s*\d+/gi) || []).length;
    const dottedLeaders = (text.match(/\.{4,}\s*\d+/g) || []).length;
    if (hasTocTitle || tocPatternMatches >= 2 || dottedLeaders >= 3) {
        return true;
    }

    // 2. Dấu hiệu Thông tin xuất bản / Bìa sách / Lời nói đầu thuần túy
    const publishingSignals = [
        /\bnhà xuất bản\b/i,
        /\bchịu trách nhiệm xuất bản\b/i,
        /\bchịu trách nhiệm nội dung\b/i,
        /\bgiấy phép xuất bản\b/i,
        /\bmã số sách\b/i,
        /\bisbn\b/i,
        /\bin xong và nộp lưu chiểu\b/i,
        /\blưu hành nội bộ\b/i,
        /\bban biên tập\b/i,
        /\bhội đồng biên soạn\b/i,
    ];
    let signalCount = 0;
    for (const pattern of publishingSignals) {
        if (pattern.test(lower)) signalCount++;
    }
    if (signalCount >= 2 || (signalCount >= 1 && /\b(năm xuất bản|in tại|nộp lưu chiểu|mã học phần)\b/i.test(lower))) {
        return true;
    }

    // 3. Danh mục tài liệu tham khảo thuần túy
    const hasRefTitle = /\b(tài liệu tham khảo|references|bibliography)\b/i.test(lower);
    const bracketedCitations = (text.match(/\[\d+\]\s+[A-ZÀ-Ỹ]/g) || []).length;
    if (hasRefTitle && bracketedCitations >= 3) {
        return true;
    }

    return false;
}

/**
 * Lựa chọn các chunks phân bổ đều hoặc liên quan nhất từ tài liệu, bảo đảm
 * bao quát toàn bộ nội dung giáo trình (từ đầu, giữa, đến cuối sách)
 * và hỗ trợ diversityOffset để khi sinh câu hỏi nhiều lần trên cùng 1 tài liệu,
 * các chunk không bị trùng lặp lặp đi lặp lại.
 *
 * @param {Array<{ index: number, text: string, score?: number }>} scoredChunks
 * @param {object} [options]
 * @param {number} [options.maxChunks=8] - Số lượng chunk tối đa cần chọn.
 * @param {number} [options.maxTotalLength=24000] - Giới hạn tổng ký tự ngữ cảnh.
 * @param {number} [options.diversityOffset=0] - Độ lệch xoay vòng để đa dạng hóa phân đoạn qua các lần sinh.
 * @param {'auto'|'strided'|'top'} [options.strideMode='auto'] - Chế độ phân bổ chunk.
 * @returns {Array<{ index: number, text: string, score: number, sectionIndex: number, totalSections: number, sectionLabel: string }>}
 */
function selectTopChunks(scoredChunks = [], options = {}) {
    if (!Array.isArray(scoredChunks) || scoredChunks.length === 0) return [];

    const {
        maxChunks = 8,
        maxTotalLength = 24000,
        diversityOffset = 0,
        strideMode = 'auto',
    } = options;

    // Lọc bỏ các chunk mục lục / trang bìa / thông tin xuất bản nếu tài liệu có đủ chunk nội dung
    const contentChunks = scoredChunks.filter((c) => !isMetadataOrToc(c.text));
    const workingPool = contentChunks.length >= Math.min(maxChunks, scoredChunks.length)
        ? contentChunks
        : (contentChunks.length > 0 ? contentChunks : scoredChunks);

    const total = workingPool.length;
    const targetCount = Math.max(1, Math.min(maxChunks, total));

    // Sắp xếp bản sao theo điểm số giảm dần
    const sortedByScore = [...workingPool].sort((a, b) => (b.score || 0) - (a.score || 0) || a.index - b.index);
    const maxScore = sortedByScore[0]?.score || 0;
    const minScore = sortedByScore[sortedByScore.length - 1]?.score || 0;
    // Điểm có tính phân hóa khi maxScore > 0 và cao hơn minScore
    const hasRelevanceContrast = maxScore > 0 && maxScore > minScore;

    let chosenChunks = [];

    // Chế độ 1: Thuần top theo điểm số (nếu người dùng ép strideMode === 'top' hoặc tổng chunk ít hơn số cần lấy)
    if (strideMode === 'top' || total <= targetCount) {
        chosenChunks = sortedByScore.slice(0, targetCount);
    }
    // Chế độ 2: Phân bổ đều theo chiều dài tài liệu (Strided Stratified Sampling)
    // Kích hoạt khi strideMode === 'strided' HOẶC (strideMode === 'auto' và không có contrast điểm số)
    else if (strideMode === 'strided' || !hasRelevanceContrast) {
        // Tài liệu được chia thành targetCount phân đoạn đều nhau
        const byIndex = [...workingPool].sort((a, b) => a.index - b.index);
        const step = total / targetCount;
        const offset = Math.abs(Number(diversityOffset) || 0);

        for (let i = 0; i < targetCount; i++) {
            const startIdx = Math.floor(i * step);
            const endIdx = Math.min(total - 1, Math.floor((i + 1) * step) - 1);
            const windowSize = Math.max(1, endIdx - startIdx + 1);
            // Dùng diversityOffset để chọn chunk xoay vòng trong phân đoạn này
            const selectedIdx = startIdx + (offset % windowSize);
            chosenChunks.push(byIndex[selectedIdx]);
        }
    }
    // Chế độ 3: Hybrid (Kết hợp Relevance + Distributed Coverage)
    // Khi có truy vấn từ khóa cụ thể, lấy các chunk liên quan nhất VÀ bổ sung chunk đại diện toàn cảnh
    else {
        // Lấy 60% từ top liên quan nhất
        const relevanceCount = Math.max(1, Math.round(targetCount * 0.6));
        const coverageCount = targetCount - relevanceCount;

        const topRelevance = sortedByScore.slice(0, relevanceCount);
        const pickedIndices = new Set(topRelevance.map((c) => c.index));
        chosenChunks.push(...topRelevance);

        if (coverageCount > 0) {
            // Lấy các chunk phân bổ đều từ các vùng còn lại của tài liệu chưa được đại diện
            const byIndex = [...workingPool].sort((a, b) => a.index - b.index);
            const step = total / coverageCount;
            const offset = Math.abs(Number(diversityOffset) || 0);

            for (let i = 0; i < coverageCount; i++) {
                const startIdx = Math.floor(i * step);
                const endIdx = Math.min(total - 1, Math.floor((i + 1) * step) - 1);
                const windowSize = Math.max(1, endIdx - startIdx + 1);
                let candidate = null;
                for (let attempt = 0; attempt < windowSize; attempt++) {
                    const testIdx = startIdx + ((offset + attempt) % windowSize);
                    if (!pickedIndices.has(byIndex[testIdx].index)) {
                        candidate = byIndex[testIdx];
                        break;
                    }
                }
                if (!candidate) {
                    candidate = byIndex[startIdx];
                }
                pickedIndices.add(candidate.index);
                chosenChunks.push(candidate);
            }
        }
    }

    // Sắp xếp lại theo thứ tự gốc (index tăng dần) để giữ mạch logic
    chosenChunks.sort((a, b) => a.index - b.index);

    // Gắn nhãn sectionLabel cho từng chunk để prompt phân chia rõ ràng
    const totalSelected = chosenChunks.length;
    const labeledChunks = chosenChunks.map((chunk, idx) => ({
        ...chunk,
        sectionIndex: idx + 1,
        totalSections: totalSelected,
        sectionLabel: `Phân đoạn ${idx + 1}/${totalSelected} (Vị trí: ${getPositionDescription(chunk.index, total)})`,
    }));

    // Khống chế tổng độ dài ngữ cảnh không vượt quá maxTotalLength
    const selected = [];
    let currentLength = 0;

    for (const chunk of labeledChunks) {
        const chunkLength = chunk.text.length;
        if (currentLength + chunkLength <= maxTotalLength) {
            selected.push(chunk);
            currentLength += chunkLength + 4;
        } else {
            const remainingSpace = maxTotalLength - currentLength;
            if (remainingSpace > 100) {
                selected.push({
                    ...chunk,
                    text: `${chunk.text.slice(0, remainingSpace - 3).trim()}...`,
                });
            }
            break;
        }
    }

    if (selected.length === 0 && labeledChunks.length > 0) {
        selected.push({
            ...labeledChunks[0],
            text: labeledChunks[0].text.slice(0, maxTotalLength).trim(),
        });
    }

    return selected;
}

module.exports = {
    countWords,
    chunkDocument,
    scoreChunks,
    selectTopChunks,
    isMetadataOrToc,
};
