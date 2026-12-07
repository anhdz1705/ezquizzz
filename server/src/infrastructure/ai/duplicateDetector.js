const db = require('../database/pool');
const { removeDiacritics, stripLatexCommands, tokenizeToSet } = require('./textUtils');

/**
 * Ngưỡng tương đồng mặc định (có thể ghi đè qua biến môi trường).
 * DUPLICATE_THRESHOLD: >= 0.85 coi là trùng lặp nghiêm trọng.
 * SIMILAR_THRESHOLD: 0.60 - 0.84 coi là có khả năng tương đồng cao, cần giảng viên lưu ý.
 */
const DEFAULT_DUPLICATE_THRESHOLD = 0.85;
const DEFAULT_SIMILAR_THRESHOLD = 0.60;
const MIN_ANSWER_TOKENS_FOR_MATCH = 3;
const MIN_ANSWER_CHARS_FOR_EXACT = 14;

function normalizeAnswerPhrase(text = '') {
    return removeDiacritics(stripLatexCommands(String(text || '')))
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function extractOptionFeatures(options = []) {
    const safeOptions = Array.isArray(options) ? options : [];
    const correctTexts = [];
    const allTexts = [];

    for (const opt of safeOptions) {
        const text = String(opt?.optionText ?? opt?.option_text ?? opt?.text ?? '').trim();
        if (!text) continue;
        allTexts.push(text);
        if (opt?.isCorrect ?? opt?.is_correct ?? opt?.correct) {
            correctTexts.push(text);
        }
    }

    const correctAnswerText = correctTexts.join(' | ');
    const correctNormalized = normalizeAnswerPhrase(correctTexts.join(' '));
    const correctTokens = tokenizeToSet(correctTexts.join(' '));
    const allOptionsTokens = tokenizeToSet(allTexts.join(' '));

    return {
        correctAnswerText,
        correctNormalized,
        correctTokens,
        allOptionsTokens,
    };
}

/**
 * Tải danh sách câu hỏi hiện có (kèm phương án đáp án) để kiểm tra trùng lặp.
 * - Khi có `courseId`: quét toàn bộ ngân hàng câu hỏi đang hoạt động của học phần
 *   (không giới hạn `created_by` hay `category_id`, bỏ qua câu đã bị `rejected`)
 *   để chống trùng chéo giữa nhiều giảng viên cùng biên soạn một học phần.
 * - Khi không có `courseId` (tương thích ngược): quét theo `created_by` và `categoryId`.
 *
 * @param {number|string} teacherId - ID của giảng viên.
 * @param {number|string|object|null} [categoryIdOrOptions=null] - categoryId hoặc `{ courseId, categoryId, connection }`.
 * @param {object} [connection=db] - Database connection hoặc pool.
 * @returns {Promise<Array<object>>}
 */
async function loadExistingQuestions(teacherId, categoryIdOrOptions = null, connection = db) {
    let categoryId = null;
    let courseId = null;
    let conn = connection || db;

    if (categoryIdOrOptions && typeof categoryIdOrOptions === 'object') {
        categoryId = categoryIdOrOptions.categoryId ?? categoryIdOrOptions.category_id ?? null;
        courseId = categoryIdOrOptions.courseId ?? categoryIdOrOptions.course_id ?? null;
        if (categoryIdOrOptions.connection) {
            conn = categoryIdOrOptions.connection;
        }
    } else {
        categoryId = categoryIdOrOptions;
    }

    const numericCourseId = Number(courseId);
    const numericCategoryId = Number(categoryId);
    const conds = ["status = 'active'", "COALESCE(review_status, 'approved') <> 'rejected'"];
    const vals = [];

    if (Number.isInteger(numericCourseId) && numericCourseId > 0) {
        conds.push('course_id = ?');
        vals.push(numericCourseId);
    } else {
        if (!teacherId) return [];
        conds.push('created_by = ?');
        vals.push(teacherId);
        if (Number.isInteger(numericCategoryId) && numericCategoryId > 0) {
            conds.push('category_id = ?');
            vals.push(numericCategoryId);
        }
    }

    const sql = `
        SELECT id, content, topic, difficulty, course_id
        FROM questions
        WHERE ${conds.join(' AND ')}
        ORDER BY id DESC
    `;

    const [rows] = await conn.query(sql, vals);
    const safeRows = Array.isArray(rows) ? rows : [];

    // Tải kèm đáp án trong 1 query duy nhất để phát hiện câu khác thân nhưng trùng đáp án đúng/phương án
    const optionsByQuestionId = new Map();
    const questionIds = safeRows.map((row) => Number(row.id)).filter((n) => Number.isInteger(n) && n > 0);
    if (questionIds.length > 0) {
        try {
            const placeholders = questionIds.map(() => '?').join(', ');
            const optRes = await conn.query(
                `SELECT question_id, option_text, is_correct
                 FROM question_options
                 WHERE question_id IN (${placeholders})
                 ORDER BY id ASC`,
                questionIds
            );
            const optRows = Array.isArray(optRes?.[0]) ? optRes[0] : [];
            for (const opt of optRows) {
                const qId = Number(opt.question_id);
                if (!optionsByQuestionId.has(qId)) {
                    optionsByQuestionId.set(qId, []);
                }
                optionsByQuestionId.get(qId).push(opt);
            }
        } catch {
            // Bỏ qua an toàn nếu mock connection không hỗ trợ truy vấn bảng question_options
        }
    }

    return safeRows.map((row) => {
        const rowOptions = optionsByQuestionId.get(Number(row.id)) || row.options || [];
        const optFeatures = extractOptionFeatures(rowOptions);
        return {
            id: row.id,
            content: row.content || '',
            topic: row.topic || '',
            difficulty: row.difficulty || 'medium',
            courseId: row.course_id ?? null,
            options: rowOptions,
            normalizedTokens: tokenizeToSet(row.content || ''),
            ...optFeatures,
        };
    });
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

function computeQuestionPairSimilarity(candidate, target, { duplicateThreshold, similarThreshold }) {
    const stemScore = jaccardSimilarity(candidate.stemTokens, target.stemTokens);

    // Đánh giá trùng đáp án đúng (chỉ áp dụng cho đáp án đủ ý nghĩa >= 3 từ khóa hoặc >= 14 ký tự chuẩn hóa
    // để tránh báo trùng giả với các đáp án ngắn như "Đúng", "Sai", "DNS", "3NF"...)
    let answerScore = 0;
    const hasSubstantialAnswers = (
        (candidate.correctTokens.size >= MIN_ANSWER_TOKENS_FOR_MATCH && target.correctTokens.size >= MIN_ANSWER_TOKENS_FOR_MATCH)
        || (
            candidate.correctNormalized.length >= MIN_ANSWER_CHARS_FOR_EXACT
            && target.correctNormalized.length >= MIN_ANSWER_CHARS_FOR_EXACT
            && candidate.correctNormalized === target.correctNormalized
        )
    );
    if (hasSubstantialAnswers) {
        if (
            candidate.correctNormalized.length >= MIN_ANSWER_CHARS_FOR_EXACT
            && candidate.correctNormalized === target.correctNormalized
        ) {
            answerScore = 1.0;
        } else {
            answerScore = jaccardSimilarity(candidate.correctTokens, target.correctTokens);
        }
    }

    const optionsScore = (candidate.allOptionsTokens.size >= 4 && target.allOptionsTokens.size >= 4)
        ? jaccardSimilarity(candidate.allOptionsTokens, target.allOptionsTokens)
        : 0;

    let score = stemScore;
    let matchType = 'stem';

    if (answerScore >= 0.85) {
        // Trùng đáp án đúng hoàn toàn hoặc gần tuyệt đối (vd: "The sun rises in the East.")
        if (stemScore >= 0.45 || optionsScore >= 0.55) {
            score = Math.max(score, duplicateThreshold, (stemScore * 0.4) + (answerScore * 0.6));
            matchType = 'stem_and_answer';
        } else {
            // Khác cách hỏi nhưng kiểm tra đúng 1 câu trả lời giống hệt nhau -> gắn cảnh báo tương tự cao
            const floorSimilar = Math.min(duplicateThreshold - 0.05, Math.max(similarThreshold, 0.72));
            score = Math.max(score, floorSimilar);
            matchType = 'answer';
        }
    } else if (optionsScore >= 0.75 && stemScore >= 0.40) {
        score = Math.max(score, duplicateThreshold);
        matchType = 'stem_and_answer';
    } else if (answerScore >= 0.65 && stemScore >= 0.35) {
        const blended = (stemScore * 0.45) + (answerScore * 0.55);
        if (blended > score) {
            score = blended;
            matchType = 'stem_and_answer';
        }
    }

    return { score, matchType, answerScore };
}

/**
 * Phát hiện trùng lặp giữa tập câu hỏi AI vừa sinh với ngân hàng câu hỏi hiện có.
 * Đồng thời kiểm tra chéo giữa các câu hỏi trong cùng đợt sinh (batch duplicate)
 * trên cả thân câu hỏi lẫn đáp án đúng / tập phương án A/B/C/D.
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

    const safeExisting = (Array.isArray(existingQuestions) ? existingQuestions : []).map((existing) => {
        const stemTokens = existing.normalizedTokens || tokenizeToSet(existing.content || '');
        const optFeatures = existing.correctTokens
            ? {
                correctAnswerText: existing.correctAnswerText || '',
                correctNormalized: existing.correctNormalized || '',
                correctTokens: existing.correctTokens,
                allOptionsTokens: existing.allOptionsTokens || new Set(),
            }
            : extractOptionFeatures(existing.options || []);
        return {
            ...existing,
            stemTokens,
            ...optFeatures,
        };
    });

    // Lưu các câu hỏi AI đã xử lý trước đó trong batch để phát hiện trùng nội bộ
    const processedInBatch = [];

    return aiQuestions.map((question, index) => {
        const questionText = question.questionText || question.content || '';
        const candidate = {
            stemTokens: tokenizeToSet(questionText),
            ...extractOptionFeatures(question.options || []),
        };

        let bestScore = 0;
        let bestMatch = null;
        let matchSource = null; // 'bank' | 'batch'
        let matchType = 'stem'; // 'stem' | 'answer' | 'stem_and_answer'

        // 1. So khớp với ngân hàng câu hỏi hiện có
        if ((candidate.stemTokens.size > 0 || candidate.correctTokens.size > 0) && safeExisting.length > 0) {
            for (const existing of safeExisting) {
                const { score, matchType: pairType } = computeQuestionPairSimilarity(
                    candidate,
                    existing,
                    { duplicateThreshold, similarThreshold }
                );

                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = existing;
                    matchSource = 'bank';
                    matchType = pairType;
                }

                if (bestScore >= 0.999) {
                    break;
                }
            }
        }

        // 2. So khớp với các câu hỏi AI đã duyệt trước đó trong cùng đợt sinh (in-batch check)
        if ((candidate.stemTokens.size > 0 || candidate.correctTokens.size > 0) && processedInBatch.length > 0 && bestScore < duplicateThreshold) {
            for (const sibling of processedInBatch) {
                const { score, matchType: pairType } = computeQuestionPairSimilarity(
                    candidate,
                    sibling,
                    { duplicateThreshold, similarThreshold }
                );
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = sibling;
                    matchSource = 'batch';
                    matchType = pairType;
                }
            }
        }

        // Ghi nhận câu hỏi này vào batch đã xử lý
        processedInBatch.push({
            id: null,
            index,
            content: questionText,
            ...candidate,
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
                matchedAnswer: matchType !== 'stem' ? (bestMatch?.correctAnswerText || null) : null,
                matchSource,
                matchType: status === 'new' ? null : matchType,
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
    extractOptionFeatures,
};
