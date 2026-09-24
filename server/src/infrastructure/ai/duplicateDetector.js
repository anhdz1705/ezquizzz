const db = require('../database/pool');
const { tokenizeToSet } = require('./textUtils');

/**
 * Ngưỡng tương đồng mặc định (có thể ghi đè qua biến môi trường).
 * DUPLICATE_THRESHOLD: >= 0.85 coi là trùng lặp nghiêm trọng.
 * SIMILAR_THRESHOLD: 0.60 - 0.84 coi là có khả năng tương đồng cao, cần giảng viên lưu ý.
 */
const DEFAULT_DUPLICATE_THRESHOLD = 0.85;
const DEFAULT_SIMILAR_THRESHOLD = 0.60;

/**
 * Tải danh sách câu hỏi hiện có trong ngân hàng câu hỏi của Giảng viên.
 * Chỉ quét các câu hỏi đang hoạt động ('active') cùng giảng viên và cùng danh mục (nếu có).
 *
 * @param {number|string} teacherId - ID của giảng viên.
 * @param {number|string} [categoryId] - ID danh mục câu hỏi (tùy chọn).
 * @param {object} [connection=db] - Database connection hoặc pool.
 * @returns {Promise<Array<{ id: number, content: string, topic: string, difficulty: string, normalizedTokens: Set<string> }>>}
 */
async function loadExistingQuestions(teacherId, categoryId = null, connection = db) {
    if (!teacherId) return [];

    const conds = ['created_by = ?', "status = 'active'"];
    const vals = [teacherId];

    if (categoryId && Number(categoryId) > 0) {
        conds.push('category_id = ?');
        vals.push(Number(categoryId));
    }

    const sql = `
        SELECT id, content, topic, difficulty
        FROM questions
        WHERE ${conds.join(' AND ')}
        ORDER BY id DESC
    `;

    const [rows] = await connection.query(sql, vals);

    return (rows || []).map((row) => ({
        id: row.id,
        content: row.content || '',
        topic: row.topic || '',
        difficulty: row.difficulty || 'medium',
        normalizedTokens: tokenizeToSet(row.content || ''),
    }));
}

/**
 * Tính toán độ tương đồng Jaccard giữa hai tập hợp tokens (Set<string>).
 *
 * Công thức:
 *   J(A, B) = |A ∩ B| / |A ∪ B|
 *
 * Thuật toán tối ưu O(min(|A|, |B|)):
 *   Lặp qua tập nhỏ hơn để kiểm tra sự tồn tại trong tập lớn hơn.
 *
 * @param {Set<string>} setA - Tập từ khóa của câu hỏi A.
 * @param {Set<string>} setB - Tập từ khóa của câu hỏi B.
 * @returns {number} Giá trị tương đồng từ 0.0 (hoàn toàn khác) đến 1.0 (trùng khớp tuyệt đối).
 */
function jaccardSimilarity(setA, setB) {
    if (!setA || !setB || !(setA instanceof Set) || !(setB instanceof Set)) {
        return 0;
    }

    const sizeA = setA.size;
    const sizeB = setB.size;

    if (sizeA === 0 || sizeB === 0) {
        return 0;
    }

    // Chọn tập nhỏ hơn để duyệt qua, tập lớn hơn để tra cứu O(1)
    const [smaller, larger] = sizeA < sizeB ? [setA, setB] : [setB, setA];

    let intersectionCount = 0;
    for (const token of smaller) {
        if (larger.has(token)) {
            intersectionCount += 1;
        }
    }

    // Union = |A| + |B| - |A ∩ B|
    const unionCount = sizeA + sizeB - intersectionCount;
    if (unionCount <= 0) {
        return 0;
    }

    return intersectionCount / unionCount;
}

/**
 * Phát hiện trùng lặp giữa tập câu hỏi AI vừa sinh với ngân hàng câu hỏi hiện có.
 * Đồng thời kiểm tra chéo giữa các câu hỏi trong cùng đợt sinh (batch duplicate).
 *
 * @param {Array<object>} aiQuestions - Danh sách câu hỏi AI tạo ra.
 * @param {Array<object>} existingQuestions - Danh sách câu hỏi hiện có từ ngân hàng (đã kèm normalizedTokens).
 * @param {object} [options] - Cấu hình ngưỡng tương đồng.
 * @param {number} [options.duplicateThreshold] - Ngưỡng trùng lặp (mặc định 0.85).
 * @param {number} [options.similarThreshold] - Ngưỡng tương đồng (mặc định 0.60).
 * @returns {Array<object>} Danh sách câu hỏi AI kèm trường similarity metadata.
 */
function detectDuplicates(aiQuestions = [], existingQuestions = [], options = {}) {
    if (!Array.isArray(aiQuestions) || aiQuestions.length === 0) {
        return [];
    }

    const duplicateThreshold = typeof options.duplicateThreshold === 'number'
        ? options.duplicateThreshold
        : (Number(process.env.AI_DUPLICATE_THRESHOLD) || DEFAULT_DUPLICATE_THRESHOLD);

    const similarThreshold = typeof options.similarThreshold === 'number'
        ? options.similarThreshold
        : (Number(process.env.AI_SIMILAR_THRESHOLD) || DEFAULT_SIMILAR_THRESHOLD);

    const safeExisting = Array.isArray(existingQuestions) ? existingQuestions : [];

    // Lưu các câu hỏi AI đã xử lý trước đó trong batch để phát hiện trùng nội bộ
    const processedInBatch = [];

    return aiQuestions.map((question, index) => {
        const questionText = question.questionText || question.content || '';
        const aiTokens = tokenizeToSet(questionText);

        let bestScore = 0;
        let bestMatch = null;
        let matchSource = null; // 'bank' | 'batch'

        // 1. So khớp với ngân hàng câu hỏi hiện có
        if (aiTokens.size > 0 && safeExisting.length > 0) {
            for (const existing of safeExisting) {
                const tokens = existing.normalizedTokens || tokenizeToSet(existing.content || '');
                const score = jaccardSimilarity(aiTokens, tokens);

                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = existing;
                    matchSource = 'bank';
                }

                // Nếu đã đạt 1.0 (trùng tuyệt đối), không cần quét thêm
                if (bestScore >= 0.999) {
                    break;
                }
            }
        }

        // 2. So khớp với các câu hỏi AI đã duyệt trước đó trong cùng đợt sinh (in-batch check)
        if (aiTokens.size > 0 && processedInBatch.length > 0 && bestScore < duplicateThreshold) {
            for (const sibling of processedInBatch) {
                const score = jaccardSimilarity(aiTokens, sibling.tokens);
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = sibling;
                    matchSource = 'batch';
                }
            }
        }

        // Ghi nhận câu hỏi này vào batch đã xử lý
        processedInBatch.push({
            id: null,
            index,
            content: questionText,
            tokens: aiTokens,
        });

        // Phân loại trạng thái tương đồng
        const roundedScore = Math.round(bestScore * 100) / 100;
        let status = 'new';

        if (bestScore >= duplicateThreshold) {
            status = 'duplicate';
        } else if (bestScore >= similarThreshold) {
            status = 'similar';
        }

        return {
            ...question,
            similarity: {
                status,
                score: roundedScore,
                matchedQuestionId: bestMatch?.id || null,
                matchedContent: bestMatch?.content || null,
                matchSource,
            },
        };
    });
}

module.exports = {
    DEFAULT_DUPLICATE_THRESHOLD,
    DEFAULT_SIMILAR_THRESHOLD,
    loadExistingQuestions,
    jaccardSimilarity,
    detectDuplicates,
};
