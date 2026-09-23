const { compactText, validateGeneratedQuestions } = require('./aiQuestionValidator');
const {
    chunkDocument,
    scoreChunks,
    selectTopChunks,
} = require('./documentChunker');

const DEFAULT_MAX_COUNT = 50;
const HARD_MAX_COUNT = 50;
const DEFAULT_MAX_CONTENT_LENGTH = 300000;
const PERSONAL_DOMAINS = new Set(['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com']);

function getMaxQuestionCount() {
    const configuredCount = Number(process.env.AI_QUESTION_MAX_COUNT);
    const normalizedCount = Number.isInteger(configuredCount) && configuredCount > 0
        ? configuredCount
        : DEFAULT_MAX_COUNT;
    return Math.max(1, Math.min(normalizedCount, HARD_MAX_COUNT));
}

function getMaxContentLength() {
    return Math.max(500, Number(process.env.AI_QUESTION_MAX_CONTENT_LENGTH || DEFAULT_MAX_CONTENT_LENGTH));
}

function normalizeInput(input = {}) {
    const questionCount = Math.max(1, Math.min(
        Number(input.questionCount ?? input.count ?? 5) || 5,
        getMaxQuestionCount()
    ));

    return {
        teacherId: input.teacherId,
        categoryId: Number(input.categoryId ?? input.category_id),
        topic: compactText(input.topic || ''),
        difficulty: ['easy', 'medium', 'hard'].includes(input.difficulty) ? input.difficulty : 'medium',
        questionCount,
        content: compactText(input.content || input.sourceText || ''),
    };
}

function buildQuestionGenerationPrompt(input = {}) {
    const normalized = normalizeInput(input);
    const topic = normalized.topic || 'Nội dung bài học được cung cấp';

    return `Bạn là trợ lý tạo câu hỏi trắc nghiệm cho hệ thống học tập EZQuizzz.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên nội dung bài học được cung cấp.

Yêu cầu:
- Câu hỏi phải dựa trên nội dung được cung cấp.
- Không bịa kiến thức ngoài nội dung.
- Mỗi câu có đúng 4 lựa chọn.
- Chỉ có 1 đáp án đúng.
- Không dùng đáp án "Tất cả các đáp án trên".
- Không dùng đáp án "Cả A và B".
- Không tạo câu hỏi quá mơ hồ.
- Không tạo câu hỏi mẹo quá mức.
- Mỗi câu có explanation ngắn.
- Độ khó: ${normalized.difficulty}.
- Chủ đề: ${topic}.
- Ngôn ngữ: tiếng Việt.
- Chỉ trả JSON hợp lệ, không markdown, không code fence, không giải thích thêm.

Schema JSON bắt buộc:
{
  "questions": [
    {
      "questionText": "string",
      "difficulty": "easy|medium|hard",
      "explanation": "string",
      "options": [
        { "optionText": "string", "isCorrect": false },
        { "optionText": "string", "isCorrect": true },
        { "optionText": "string", "isCorrect": false },
        { "optionText": "string", "isCorrect": false }
      ]
    }
  ]
}

Nội dung bài học:
"""
${normalized.content}
"""`;
}

function buildContextualPrompt(input = {}) {
    const normalized = normalizeInput(input);
    const topic = normalized.topic || 'Nội dung bài học được cung cấp';
    const context = compactText(input.context || normalized.content);

    return `Bạn là trợ lý tạo câu hỏi trắc nghiệm cho hệ thống học tập EZQuizzz.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên ngữ cảnh được trích xuất từ tài liệu bài học.

Yêu cầu:
- Các đoạn dưới đây là phần được trích xuất và chọn lọc từ tài liệu gốc, tập trung vào chủ đề yêu cầu. Chỉ sinh câu hỏi dựa trên nội dung này.
- Câu hỏi phải dựa trên nội dung được cung cấp, tuyệt đối không bịa kiến thức ngoài ngữ cảnh.
- Mỗi câu có đúng 4 lựa chọn.
- Chỉ có 1 đáp án đúng.
- Không dùng đáp án "Tất cả các đáp án trên".
- Không dùng đáp án "Cả A và B".
- Không tạo câu hỏi quá mơ hồ.
- Không tạo câu hỏi mẹo quá mức.
- Mỗi câu có explanation ngắn giải thích vì sao đáp án đúng dựa vào ngữ cảnh.
- Độ khó: ${normalized.difficulty}.
- Chủ đề: ${topic}.
- Ngôn ngữ: tiếng Việt.
- Chỉ trả JSON hợp lệ, không markdown, không code fence, không giải thích thêm.

Schema JSON bắt buộc:
{
  "questions": [
    {
      "questionText": "string",
      "difficulty": "easy|medium|hard",
      "explanation": "string",
      "options": [
        { "optionText": "string", "isCorrect": false },
        { "optionText": "string", "isCorrect": true },
        { "optionText": "string", "isCorrect": false },
        { "optionText": "string", "isCorrect": false }
      ]
    }
  ]
}

Ngữ cảnh trích xuất từ tài liệu:
"""
${context}
"""`;
}

function stripJsonFences(value = '') {
    return String(value)
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
}

function extractResponseText(response) {
    if (!response) return '';
    if (typeof response === 'string') return response;
    if (typeof response.text === 'string') return response.text;
    if (typeof response.text === 'function') return response.text();
    if (response.candidates?.[0]?.content?.parts?.length) {
        return response.candidates[0].content.parts.map((part) => part.text || '').join('\n');
    }
    return '';
}

function parseAndNormalizeAIResponse(response, requestedCount) {
    const text = stripJsonFences(extractResponseText(response));
    let parsed;

    try {
        parsed = JSON.parse(text);
    } catch {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            const error = new Error('AI trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại với nội dung rõ ràng hơn.');
            error.statusCode = 422;
            throw error;
        }
        parsed = JSON.parse(jsonMatch[0]);
    }

    const questions = Array.isArray(parsed) ? parsed : parsed.questions;
    return validateGeneratedQuestions(questions, requestedCount, { maxCount: getMaxQuestionCount() });
}

async function callGemini(prompt) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured');
    }

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    return ai.models.generateContent({
        model,
        contents: prompt,
        config: {
            temperature: 0.35,
            responseMimeType: 'application/json',
        },
    });
}

function splitSentences(content) {
    const sentences = compactText(content)
        .replace(/([.!?。])\s+/g, '$1|')
        .split('|')
        .map((sentence) => sentence.replace(/^[-•\d.)\s]+/, '').trim())
        .filter((sentence) => sentence.length >= 35);

    return sentences.length ? sentences : [compactText(content).slice(0, 220)];
}

function extractKeywords(content) {
    const stopWords = new Set([
        'của', 'và', 'là', 'có', 'cho', 'trong', 'với', 'được', 'những', 'các',
        'một', 'này', 'đó', 'theo', 'khi', 'về', 'từ', 'để', 'hoặc', 'không',
        'người', 'nội', 'dung', 'bài', 'học', 'liệu', 'phần', 'trên',
    ]);
    const words = compactText(content).toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu) || [];
    const counts = new Map();

    words.forEach((word) => {
        if (stopWords.has(word) || PERSONAL_DOMAINS.has(word)) return;
        counts.set(word, (counts.get(word) || 0) + 1);
    });

    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 16)
        .map(([word]) => word);
}

function shorten(value = '', length = 170) {
    const text = compactText(value);
    return text.length <= length ? text : `${text.slice(0, length - 3).trim()}...`;
}

function buildDistractors(sentences, correctIndex) {
    const distractors = sentences
        .filter((_, index) => index !== correctIndex)
        .map((sentence) => shorten(sentence, 150))
        .filter(Boolean);

    return [
        ...distractors,
        'Nhận định này chưa phản ánh đúng trọng tâm của tài liệu.',
        'Nội dung này không được tài liệu nhấn mạnh như ý chính.',
        'Đây là cách diễn giải quá rộng so với nội dung đã cung cấp.',
    ].slice(0, 3);
}

function generateLocalDraftQuestions(input = {}) {
    const normalized = normalizeInput(input);
    const sentences = splitSentences(normalized.content);
    const keywords = extractKeywords(normalized.content);
    const stems = [
        (keyword) => `Theo nội dung bài học, nhận định nào đúng về "${keyword}"?`,
        () => 'Ý nào sau đây phản ánh đúng nội dung trọng tâm của bài học?',
        () => 'Nhận định nào phù hợp nhất với tài liệu đã cung cấp?',
        (keyword) => `Khi phân tích chủ đề "${keyword}", lựa chọn nào là chính xác?`,
    ];

    const drafts = Array.from({ length: normalized.questionCount }, (_, index) => {
        const correctIndex = index % sentences.length;
        const keyword = normalized.topic || keywords[index % Math.max(keywords.length, 1)] || 'chủ đề chính';
        const correctText = shorten(sentences[correctIndex], 170);
        const correctPosition = index % 4;
        const optionTexts = buildDistractors(sentences, correctIndex);
        optionTexts.splice(correctPosition, 0, correctText);

        return {
            questionText: stems[index % stems.length](keyword),
            difficulty: normalized.difficulty,
            explanation: `Đáp án đúng được rút ra trực tiếp từ nội dung: "${correctText}"`,
            options: optionTexts.slice(0, 4).map((optionText, optionIndex) => ({
                optionText,
                isCorrect: optionIndex === correctPosition,
            })),
        };
    });

    return validateGeneratedQuestions(drafts, normalized.questionCount, { maxCount: getMaxQuestionCount() });
}

async function generateQuestionsWithAI(input = {}) {
    const normalized = normalizeInput(input);
    const maxContentLength = getMaxContentLength();

    if (!normalized.content || normalized.content.length < 80) {
        const error = new Error('Nội dung bài học quá ngắn. Vui lòng cung cấp thêm thông tin để AI tạo câu hỏi chất lượng hơn.');
        error.statusCode = 400;
        throw error;
    }
    if (normalized.content.length > maxContentLength) {
        const error = new Error(`Nội dung bài học không được vượt quá ${maxContentLength} ký tự.`);
        error.statusCode = 400;
        throw error;
    }

    // --- PHA 1: RAG-lite (Chunking + TF-IDF Retrieval) ---
    const chunkSize = Number(process.env.AI_CHUNK_SIZE) || 500;
    const overlapSize = Number(process.env.AI_CHUNK_OVERLAP) || 50;
    const maxContextChunks = Number(process.env.AI_MAX_CONTEXT_CHUNKS) || 3;
    const maxContextLength = Number(process.env.AI_MAX_CONTEXT_LENGTH) || 6000;

    const chunks = chunkDocument(normalized.content, { chunkSize, overlapSize });
    const query = [normalized.topic, normalized.difficulty].filter(Boolean).join(' ');
    const scoredChunks = scoreChunks(chunks, query);
    const selectedChunks = selectTopChunks(scoredChunks, {
        maxChunks: maxContextChunks,
        maxTotalLength: maxContextLength,
    });
    const contextText = selectedChunks.map((c) => c.text).join('\n\n---\n\n') || normalized.content;

    const provider = String(process.env.AI_PROVIDER || '').toLowerCase();
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
        try {
            const prompt = buildContextualPrompt({ ...normalized, context: contextText });
            const response = await callGemini(prompt);
            const questions = parseAndNormalizeAIResponse(response, normalized.questionCount);
            return {
                provider: 'gemini',
                model,
                status: 'success',
                rag: {
                    totalChunks: chunks.length,
                    selectedChunks: selectedChunks.length,
                },
                questions,
            };
        } catch (error) {
            const questions = generateLocalDraftQuestions({ ...normalized, content: contextText });
            return {
                provider: 'local-draft',
                model: 'local-draft',
                status: 'fallback',
                warning: 'AI provider chưa khả dụng, hệ thống đã tạo câu hỏi nháp bằng bộ sinh cục bộ.',
                internalError: error.message,
                rag: {
                    totalChunks: chunks.length,
                    selectedChunks: selectedChunks.length,
                },
                questions,
            };
        }
    }

    return {
        provider: 'local-draft',
        model: 'local-draft',
        status: 'fallback',
        warning: 'AI provider chưa khả dụng, hệ thống đã tạo câu hỏi nháp bằng bộ sinh cục bộ.',
        rag: {
            totalChunks: chunks.length,
            selectedChunks: selectedChunks.length,
        },
        questions: generateLocalDraftQuestions({ ...normalized, content: contextText }),
    };
}

module.exports = {
    DEFAULT_MAX_COUNT,
    HARD_MAX_COUNT,
    DEFAULT_MAX_CONTENT_LENGTH,
    generateQuestionsWithAI,
    buildQuestionGenerationPrompt,
    buildContextualPrompt,
    callGemini,
    parseAndNormalizeAIResponse,
    validateGeneratedQuestions,
    generateLocalDraftQuestions,
    normalizeInput,
    getMaxQuestionCount,
    getMaxContentLength,
};
