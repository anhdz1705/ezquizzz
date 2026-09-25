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

    const difficulty = ['easy', 'medium', 'hard', 'mixed'].includes(input.difficulty) ? input.difficulty : 'medium';
    let distribution = null;
    if (difficulty === 'mixed') {
        const raw = input.distribution || {};
        let easy = Math.max(0, Number(raw.easy) || 0);
        let medium = Math.max(0, Number(raw.medium) || 0);
        let hard = Math.max(0, Number(raw.hard) || 0);

        if (easy + medium + hard === 0) {
            easy = Math.round(questionCount * 0.3) || 1;
            hard = Math.round(questionCount * 0.2) || 1;
            medium = Math.max(0, questionCount - easy - hard);
        }
        distribution = { easy, medium, hard };
    }

    const rawQuestionType = input.questionType || input.question_type || 'auto';
    const questionType = ['auto', 'single_choice', 'multiple_choice', 'true_false', 'fill_blank'].includes(rawQuestionType)
        ? rawQuestionType
        : 'auto';

    return {
        teacherId: input.teacherId,
        categoryId: Number(input.categoryId ?? input.category_id),
        topic: compactText(input.topic || ''),
        difficulty,
        distribution,
        questionType,
        questionCount,
        content: compactText(input.content || input.sourceText || ''),
    };
}

function formatDifficultyInstructions(normalized) {
    if (normalized.difficulty === 'mixed' && normalized.distribution) {
        const { easy, medium, hard } = normalized.distribution;
        return `- Phân bổ ma trận độ khó (${normalized.questionCount} câu):
  + ${easy} câu mức Dễ (easy): Đánh giá nhận biết, ghi nhớ thuật ngữ, định nghĩa.
  + ${medium} câu mức Trung bình (medium): Đánh giá thông hiểu, giải thích và vận dụng cơ bản.
  + ${hard} câu mức Khó (hard): Đánh giá phân tích, so sánh, vận dụng nâng cao hoặc giải quyết tình huống.
- QUAN TRỌNG: Gán giá trị trường "difficulty" ("easy", "medium", "hard") chính xác cho từng câu hỏi theo đúng phân bổ trên.
- CHỐNG TRÙNG LẶP NỘI DUNG: Các câu hỏi giữa các mức độ khó KHÔNG ĐƯỢC lặp lại cùng một câu hỏi hay khái niệm giống nhau, mà phải phân tầng độ sâu tư duy của tài liệu.`;
    }
    return `- Độ khó: ${normalized.difficulty}.`;
}

function formatQuestionTypeInstructions(normalized) {
    if (normalized.questionType === 'single_choice') {
        return `- Loại câu hỏi: Trắc nghiệm 1 đáp án đúng (single_choice). Mỗi câu có đúng 4 lựa chọn, chỉ có đúng 1 lựa chọn isCorrect = true. Gán "questionType": "single_choice".`;
    }
    if (normalized.questionType === 'multiple_choice') {
        return `- Loại câu hỏi: Trắc nghiệm NHIỀU đáp án đúng (multiple_choice). Mỗi câu có 4 lựa chọn, trong đó CÓ TỪ 2 ĐẾN 3 ĐÁP ÁN ĐÚNG (isCorrect = true). Cuối thân câu hỏi ghi rõ: "(Chọn các phương án đúng)". Gán "questionType": "multiple_choice".`;
    }
    if (normalized.questionType === 'true_false') {
        return `- Loại câu hỏi: Đúng / Sai (true_false). Đưa ra một nhận định học thuật rõ ràng. Mỗi câu có ĐÚNG 2 LỰA CHỌN: "Đúng" và "Sai", trong đó CHỈ CÓ 1 LỰA CHỌN isCorrect = true. Gán "questionType": "true_false".`;
    }
    if (normalized.questionType === 'fill_blank') {
        return `- Loại câu hỏi: Điền vào chỗ trống (fill_blank). Thân câu hỏi chứa vị trí khuyết được đánh dấu bằng "[...]". Danh sách options CHỈ CÓ ĐÚNG 1 PHẦN TỬ với isCorrect = true là từ hoặc cụm từ chuẩn xác cần điền vào chỗ trống. Gán "questionType": "fill_blank".`;
    }
    return `- Phân bổ LOẠI CÂU HỎI ĐA DẠNG (questionType: "single_choice" | "multiple_choice" | "true_false" | "fill_blank"):
  + Hãy kết hợp phong phú các dạng câu hỏi sau:
    * single_choice (~60%): 4 lựa chọn, đúng 1 đáp án đúng.
    * multiple_choice (~20%): 4 lựa chọn, có từ 2-3 đáp án đúng. Cuối câu hỏi ghi "(Chọn các phương án đúng)".
    * true_false (~10%): Đúng 2 lựa chọn "Đúng" và "Sai", đúng 1 đáp án đúng.
    * fill_blank (~10%): Thân câu hỏi có chỗ trống "[...]", options chỉ gồm 1 lựa chọn là từ/cụm từ điền vào.
  + QUAN TRỌNG: Gán chính xác trường "questionType" ("single_choice", "multiple_choice", "true_false", "fill_blank") cho từng câu hỏi.`;
}

function buildQuestionGenerationPrompt(input = {}) {
    const normalized = normalizeInput(input);
    const topic = normalized.topic || 'Nội dung bài học được cung cấp';

    return `Bạn là chuyên gia khảo thí và biên soạn đề thi trắc nghiệm đại học chuyên nghiệp cho hệ thống học tập EZQuizzz.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên nội dung bài học được cung cấp.

Yêu cầu về độ bao quát và chất lượng câu hỏi:
- ĐỘ BAO QUÁT TOÀN DIỆN: Khai thác toàn diện các phần kiến thức quan trọng của tài liệu, phân bổ câu hỏi đồng đều, không dồn vào một đoạn văn duy nhất.
- ĐA DẠNG HÓA KIẾN THỨC: Mỗi câu hỏi phải tập trung vào một khái niệm, quy luật, nguyên lý hoặc tình huống vận dụng riêng biệt, không sinh câu hỏi tương tự nhau.
- Câu hỏi phải dựa trên nội dung được cung cấp, tuyệt đối không bịa kiến thức ngoài bài học.

Yêu cầu về văn phong và ngôn ngữ (BẮT BUỘC):
- VĂN PHONG HỌC THUẬT TỰ NHIÊN, CHUẨN ĐỀ THI: Câu hỏi phải được hành văn trực diện, gãy gọn, trang trọng như đề thi đại học chính thức, KHÔNG mang giọng điệu máy móc của AI.
- TUYỆT ĐỐI CẤM dùng các cụm từ tham chiếu meta vào tài liệu trong thân câu hỏi và đáp án:
  + CẤM viết: "Theo tài liệu...", "Theo bài giảng...", "Được nêu trong tài liệu...", "Trong tài liệu này...", "Giáo trình cho biết...", "Theo nội dung bài học...".
  + CẤM ghép tên tác giả/học giả với tài liệu (Ví dụ TUYỆT ĐỐI CẤM: "Theo Lênin và tài liệu", "Theo Mác và tài liệu"). Nếu hỏi về quan điểm của học giả hay học thuyết, hãy hỏi trực tiếp và tự nhiên: "Theo quan điểm của V.I. Lênin, ...", "Theo chủ nghĩa duy vật biện chứng, ...".
- LỜI GIẢI THÍCH (explanation): Giải thích súc tích, khách quan bản chất khoa học vì sao đáp án đúng. TUYỆT ĐỐI KHÔNG mở đầu bằng: "Tài liệu nêu rõ...", "Theo tài liệu...", "Giáo trình chỉ ra...", "Đoạn trích cho biết...".
- CĂN CỨ TÀI LIỆU (citation): Trích xuất 1-2 câu ngắn từ nội dung làm căn cứ chứng minh trực tiếp cho câu hỏi và đáp án.

Yêu cầu kỹ thuật & Loại câu hỏi:
${formatQuestionTypeInstructions(normalized)}
- Không dùng đáp án "Tất cả các đáp án trên" hoặc "Cả A và B".
- Không tạo câu hỏi quá mơ hồ hoặc câu hỏi mẹo đánh đố vô nghĩa.
${formatDifficultyInstructions(normalized)}
- Chủ đề: ${topic}.
- Ngôn ngữ: tiếng Việt.
- Chỉ trả JSON hợp lệ, không markdown, không code fence, không giải thích thêm.

Schema JSON bắt buộc:
{
  "questions": [
    {
      "questionText": "string",
      "questionType": "single_choice|multiple_choice|true_false|fill_blank",
      "difficulty": "easy|medium|hard",
      "explanation": "string",
      "citation": "string (đoạn trích 1-2 câu ngắn làm căn cứ)",
      "options": [
        { "optionText": "string", "isCorrect": true }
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

    return `Bạn là chuyên gia khảo thí và biên soạn đề thi trắc nghiệm đại học chuyên nghiệp cho hệ thống học tập EZQuizzz.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên các phân đoạn kiến thức được trích xuất từ tài liệu bài học.

Yêu cầu về độ bao quát và chất lượng câu hỏi:
- ĐỘ BAO QUÁT TOÀN DIỆN (COMPREHENSIVE COVERAGE): Ngữ cảnh trích xuất được phân bổ từ nhiều phân đoạn khác nhau trải dài từ đầu đến cuối tài liệu (được đánh dấu rõ ràng qua từng phân đoạn). Bạn PHẢI rải đều các câu hỏi qua TẤT CẢ các phân đoạn này, TUYỆT ĐỐI KHÔNG tập trung dồn nhiều câu hỏi vào một phân đoạn duy nhất.
- ĐA DẠNG HÓA KIẾN THỨC: Mỗi câu hỏi phải khai thác một khái niệm, thuật ngữ, quy luật hoặc ứng dụng khác nhau, không sinh các câu hỏi có nội dung tương tự hay lặp ý.
- Câu hỏi phải dựa trên nội dung được cung cấp, tuyệt đối không bịa kiến thức ngoài ngữ cảnh.

Yêu cầu về văn phong và ngôn ngữ (BẮT BUỘC):
- VĂN PHONG HỌC THUẬT TỰ NHIÊN, CHUẨN ĐỀ THI: Câu hỏi phải được hành văn trực diện, gãy gọn, trang trọng như đề thi đại học chính thức, KHÔNG mang giọng điệu máy móc của AI.
- TUYỆT ĐỐI CẤM dùng các cụm từ tham chiếu meta vào tài liệu trong thân câu hỏi và đáp án:
  + CẤM viết: "Theo tài liệu...", "Theo bài giảng...", "Được nêu trong tài liệu...", "Trong tài liệu này...", "Giáo trình cho biết...", "Theo nội dung bài học...".
  + CẤM ghép tên tác giả/học giả với tài liệu (Ví dụ TUYỆT ĐỐI CẤM: "Theo Lênin và tài liệu", "Theo Mác và tài liệu"). Nếu hỏi về quan điểm của học giả hay học thuyết, hãy hỏi trực tiếp và tự nhiên: "Theo quan điểm của V.I. Lênin, ...", "Theo chủ nghĩa duy vật biện chứng, ...".
- LỜI GIẢI THÍCH (explanation): Giải thích súc tích, khách quan bản chất khoa học vì sao đáp án đúng. TUYỆT ĐỐI KHÔNG mở đầu bằng: "Tài liệu nêu rõ...", "Theo tài liệu...", "Giáo trình chỉ ra...", "Đoạn trích cho biết...".
- CĂN CỨ TÀI LIỆU (citation): Trích xuất 1-2 câu ngắn từ ngữ cảnh tài liệu làm căn cứ trực tiếp chứng minh vì sao đáp án đúng.

Yêu cầu kỹ thuật & Loại câu hỏi:
${formatQuestionTypeInstructions(normalized)}
- Không dùng đáp án "Tất cả các đáp án trên" hoặc "Cả A và B".
- Không tạo câu hỏi quá mơ hồ hoặc câu hỏi mẹo đánh đố vô nghĩa.
${formatDifficultyInstructions(normalized)}
- Chủ đề: ${topic}.
- Ngôn ngữ: tiếng Việt.
- Chỉ trả JSON hợp lệ, không markdown, không code fence, không giải thích thêm.

Schema JSON bắt buộc:
{
  "questions": [
    {
      "questionText": "string",
      "questionType": "single_choice|multiple_choice|true_false|fill_blank",
      "difficulty": "easy|medium|hard",
      "explanation": "string",
      "citation": "string (đoạn trích 1-2 câu ngắn từ tài liệu làm căn cứ)",
      "options": [
        { "optionText": "string", "isCorrect": true }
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
        const error = new Error('Hệ thống chưa được cấu hình GEMINI_API_KEY. Vui lòng liên hệ quản trị viên.');
        error.statusCode = 503;
        throw error;
    }

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
    const fallbackModel = 'gemini-3.5-flash-lite';

    // Thử model chính kèm tự động retry khi gặp lỗi tạm thời (503 / high demand)
    const modelsToTry = primaryModel !== fallbackModel ? [primaryModel, fallbackModel] : [primaryModel];
    let lastError = null;

    for (const model of modelsToTry) {
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                if (attempt > 0) {
                    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
                }
                const response = await ai.models.generateContent({
                    model,
                    contents: prompt,
                    config: {
                        temperature: 0.35,
                        responseMimeType: 'application/json',
                    },
                });
                if (response && typeof response === 'object') {
                    response.modelUsed = model;
                }
                return response;
            } catch (err) {
                lastError = err;
                const status = err.status || err.statusCode;
                const msg = err.message || '';
                const isOverloaded = status === 503 || msg.includes('high demand') || msg.includes('UNAVAILABLE');
                if (!isOverloaded) {
                    break;
                }
            }
        }
    }

    throw lastError;
}

function mapGeminiError(error) {
    const status = error.status || error.statusCode || error.code;
    const msg = error.message || '';

    if (status === 503 || msg.includes('high demand') || msg.includes('UNAVAILABLE')) {
        const err = new Error('Mô hình AI Gemini hiện đang quá tải hoặc tạm thời không khả dụng. Vui lòng thử lại sau giây lát.');
        err.statusCode = 503;
        return err;
    }
    if (status === 429 || msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
        const err = new Error('Đã vượt quá hạn mức sử dụng AI Gemini. Vui lòng thử lại sau ít phút.');
        err.statusCode = 429;
        return err;
    }
    if (status === 401 || status === 403 || msg.includes('API key') || msg.includes('PERMISSION_DENIED')) {
        const err = new Error('GEMINI_API_KEY không hợp lệ hoặc không có quyền truy cập.');
        err.statusCode = 403;
        return err;
    }
    if (status === 404 || msg.includes('NOT_FOUND') || msg.includes('no longer available')) {
        const err = new Error(`Mô hình AI (${process.env.GEMINI_MODEL || 'gemini-3.6-flash'}) không tồn tại hoặc đã ngừng hỗ trợ.`);
        err.statusCode = 404;
        return err;
    }

    const err = new Error(error.statusCode && error.message ? error.message : `Không thể tạo câu hỏi từ AI: ${msg || 'Lỗi không xác định từ Gemini'}`);
    err.statusCode = status && Number.isInteger(Number(status)) ? Number(status) : 502;
    return err;
}

async function generateQuestionsWithAI(input = {}, options = {}) {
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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey && !options.callGeminiFn) {
        const error = new Error('Hệ thống chưa được cấu hình GEMINI_API_KEY. Vui lòng thiết lập khóa API để sử dụng tính năng sinh câu hỏi AI.');
        error.statusCode = 503;
        throw error;
    }

    // --- PHA 1: RAG-lite (Chunking + TF-IDF Retrieval + Distributed Stratified Sampling) ---
    const chunkSize = Number(process.env.AI_CHUNK_SIZE) || 500;
    const overlapSize = Number(process.env.AI_CHUNK_OVERLAP) || 50;
    const maxContextChunks = Number(process.env.AI_MAX_CONTEXT_CHUNKS) || 8;
    const maxContextLength = Number(process.env.AI_MAX_CONTEXT_LENGTH) || 24000;

    const chunks = chunkDocument(normalized.content, { chunkSize, overlapSize });
    const query = [normalized.topic, normalized.difficulty !== 'mixed' ? normalized.difficulty : ''].filter(Boolean).join(' ');
    const scoredChunks = scoreChunks(chunks, query);

    // Tính diversityOffset để các lần tạo câu hỏi liên tiếp từ cùng tài liệu quét qua các phân đoạn khác nhau
    const diversityOffset = Number.isInteger(input.diversityOffset)
        ? input.diversityOffset
        : Math.floor(Date.now() / 1000) % 100;

    const selectedChunks = selectTopChunks(scoredChunks, {
        maxChunks: maxContextChunks,
        maxTotalLength: maxContextLength,
        diversityOffset,
    });
    const contextText = selectedChunks.length > 0
        ? selectedChunks.map((c, idx) => {
            const header = c.sectionLabel ? `--- [${c.sectionLabel}] ---` : `--- [Phân đoạn ${idx + 1}/${selectedChunks.length}] ---`;
            return `${header}\n${c.text}`;
        }).join('\n\n')
        : normalized.content;

    const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

    try {
        const prompt = buildContextualPrompt({ ...normalized, context: contextText });
        const callFn = options.callGeminiFn || callGemini;
        const response = await callFn(prompt);
        const questions = parseAndNormalizeAIResponse(response, normalized.questionCount);
        return {
            provider: 'gemini',
            model: response?.modelUsed || model,
            status: 'success',
            rag: {
                totalChunks: chunks.length,
                selectedChunks: selectedChunks.length,
                diversityOffset,
            },
            questions,
        };
    } catch (error) {
        throw mapGeminiError(error);
    }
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
    normalizeInput,
    getMaxQuestionCount,
    getMaxContentLength,
};
