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
 * Lựa chọn top-K chunks có điểm liên quan cao nhất, sau đó sắp xếp lại theo
 * thứ tự xuất hiện gốc trong tài liệu để giữ mạch logic ngữ cảnh.
 * Đồng thời bảo đảm tổng độ dài ký tự không vượt quá `maxTotalLength`.
 *
 * @param {Array<{ index: number, text: string, score: number }>} scoredChunks
 * @param {object} [options]
 * @param {number} [options.maxChunks=3] - Số lượng chunk tối đa cần chọn.
 * @param {number} [options.maxTotalLength=6000] - Giới hạn tổng ký tự ngữ cảnh.
 * @returns {Array<{ index: number, text: string, score: number }>}
 */
function selectTopChunks(scoredChunks = [], options = {}) {
    if (!Array.isArray(scoredChunks) || scoredChunks.length === 0) return [];

    const {
        maxChunks = 3,
        maxTotalLength = 6000,
    } = options;

    // 1. Lấy top-K chunk có điểm cao nhất
    const topK = scoredChunks.slice(0, Math.max(1, maxChunks));

    // 2. Sắp xếp lại theo thứ tự gốc (index tăng dần) để mạch đọc tài liệu logic
    topK.sort((a, b) => a.index - b.index);

    // 3. Khống chế tổng độ dài ngữ cảnh
    const selected = [];
    let currentLength = 0;

    for (const chunk of topK) {
        const chunkLength = chunk.text.length;
        if (currentLength + chunkLength <= maxTotalLength) {
            selected.push(chunk);
            currentLength += chunkLength + 4; // bù khoảng cách ngăn cách giữa các chunk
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

    // Nếu không chunk nào được đưa vào do giới hạn quá nhỏ, giữ chunk đầu tiên được cắt
    if (selected.length === 0 && topK.length > 0) {
        selected.push({
            ...topK[0],
            text: topK[0].text.slice(0, maxTotalLength).trim(),
        });
    }

    return selected;
}

module.exports = {
    countWords,
    chunkDocument,
    scoreChunks,
    selectTopChunks,
};
