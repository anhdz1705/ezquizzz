const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    buildQuestionGenerationPrompt,
    buildContextualPrompt,
    buildEnglishContextualPrompt,
    buildSystemInstruction,
    buildQuestionResponseSchema,
    buildDefaultMixedDistribution,
    detectContentLanguage,
    generateQuestionsWithAI,
    parseAndNormalizeAIResponse,
    repairJsonLatexBackslashes,
    DEFAULT_MAX_CONTENT_LENGTH,
} = require('../../src/infrastructure/ai/aiQuestionService');
const {
    sanitizeAcademicQuestion,
    sanitizeAcademicExplanation,
    validateGeneratedQuestions,
    sanitizeSvgCode,
    hasVietnameseDiacritics,
    isForbiddenLazyOption,
} = require('../../src/infrastructure/ai/aiQuestionValidator');
const { schemas } = require('../../src/http/validation/writeSchemas');

test('buildContextualPrompt tạo đúng cấu trúc prompt kèm ngữ cảnh trích xuất', () => {
    const input = {
        questionCount: 5,
        difficulty: 'medium',
        topic: 'Lập trình Web RESTful API',
        content: 'Nội dung đầy đủ ban đầu',
        context: 'Đoạn ngữ cảnh trích xuất từ tài liệu về RESTful API.',
    };

    const prompt = buildContextualPrompt(input);

    assert.ok(prompt.includes('5 câu hỏi trắc nghiệm bằng tiếng Việt'), 'Contains question count');
    assert.ok(prompt.includes('"difficulty": "medium"') && prompt.includes('100% Trung bình (medium)'), 'Contains strict medium difficulty');
    assert.ok(prompt.includes('Chủ đề: Lập trình Web RESTful API'), 'Contains topic');
    assert.ok(prompt.includes('Ngữ cảnh trích xuất từ tài liệu:'), 'Contains context section header');
    assert.ok(prompt.includes('Đoạn ngữ cảnh trích xuất từ tài liệu về RESTful API.'), 'Contains context text');
    assert.ok(prompt.includes('Schema JSON bắt buộc:'), 'Contains schema requirements');
});

test('buildQuestionGenerationPrompt duy trì khả năng tương thích ngược', () => {
    const prompt = buildQuestionGenerationPrompt({
        questionCount: 3,
        topic: 'CSDL',
        content: 'Nội dung bài học SQL',
    });

    assert.ok(prompt.includes('Nội dung bài học:'));
    assert.ok(prompt.includes('Nội dung bài học SQL'));
});

test('DEFAULT_MAX_CONTENT_LENGTH hỗ trợ tài liệu dài đến 300000 ký tự (~100-150 trang)', () => {
    assert.equal(DEFAULT_MAX_CONTENT_LENGTH, 300000);
});

test('generateQuestionsWithAI kích hoạt pipeline RAG-lite và trả về metadata rag', async () => {
    // Đoạn văn bản dài chứa nhiều chủ đề khác nhau
    const topic1 = 'Chủ đề Docker: Dockerfile định nghĩa các bước xây dựng container image cho ứng dụng web. Mỗi lệnh RUN tạo một layer mới và docker build biên dịch các chỉ thị này thành artifact có thể chạy được.';
    const topic2 = 'Chủ đề Kubernetes: Pod là đơn vị triển khai nhỏ nhất trong cụm K8s bao gồm một hoặc nhiều container chia sẻ chung mạng network và storage volume.';
    const topic3 = 'Chủ đề CI CD: Pipeline tự động hóa quy trình kiểm thử đơn vị, kiểm tra chất lượng mã nguồn và triển khai liên tục lên môi trường máy chủ staging.';

    const fullContent = [
        topic1,
        'Một số thông tin bổ sung về container runtime và bảo mật image.',
        topic2,
        'Cấu hình replica set và rolling update không làm gián đoạn dịch vụ người dùng.',
        topic3,
        'Cài đặt web hook từ GitHub gửi tín hiệu kích hoạt runner tự động build.',
    ].join('\n\n');

    const mockCallGemini = async () => ({
        candidates: [{
            content: {
                parts: [{
                    text: JSON.stringify({
                        questions: [
                            {
                                questionText: 'Pod trong Kubernetes là gì?',
                                difficulty: 'medium',
                                explanation: 'Pod là đơn vị triển khai nhỏ nhất trong K8s.',
                                options: [
                                    { optionText: 'Đơn vị triển khai nhỏ nhất', isCorrect: true },
                                    { optionText: 'Container registry', isCorrect: false },
                                    { optionText: 'CI/CD pipeline runner', isCorrect: false },
                                    { optionText: 'Load balancer phần cứng', isCorrect: false },
                                ],
                            },
                        ],
                    }),
                }],
            },
        }],
    });

    const result = await generateQuestionsWithAI({
        topic: 'Kubernetes Pod và ReplicaSet',
        difficulty: 'medium',
        questionCount: 1,
        content: fullContent,
    }, { callGeminiFn: mockCallGemini });

    assert.ok(result.questions.length > 0, 'Questions must be generated');
    assert.equal(result.provider, 'gemini');
    assert.ok(result.rag, 'RAG metadata must be present');
    assert.ok(result.rag.totalChunks >= 1, 'Total chunks must be >= 1');
    assert.ok(result.rag.selectedChunks >= 1, 'Selected chunks must be >= 1');

    for (const q of result.questions) {
        assert.ok(q.questionText && q.questionText.length > 0);
        assert.equal(q.options.length, 4);
        assert.equal(q.options.filter((o) => o.isCorrect).length, 1);
    }
});

test('buildContextualPrompt và generateQuestionsWithAI hỗ trợ phân bổ ma trận độ khó (mixed)', async () => {
    const input = {
        questionCount: 3,
        difficulty: 'mixed',
        distribution: { easy: 1, medium: 1, hard: 1 },
        topic: 'Lập trình hướng đối tượng OOP',
        content: 'Tính kế thừa cho phép lớp con tái sử dụng thuộc tính. Tính đóng gói bảo vệ trạng thái nội bộ. Tính đa hình cho phép các đối tượng khác nhau phản ứng với cùng một thông điệp.',
    };

    const prompt = buildContextualPrompt(input);
    assert.ok(prompt.includes('Phân bổ ma trận độ khó (3 câu)'));
    assert.ok(prompt.includes('1 câu mức Dễ (easy)'));
    assert.ok(prompt.includes('1 câu mức Trung bình (medium)'));
    assert.ok(prompt.includes('1 câu mức Khó (hard)'));
    assert.ok(prompt.includes('CHỐNG TRÙNG LẶP NỘI DUNG'));

    const mockCallGemini = async () => ({
        candidates: [{
            content: {
                parts: [{
                    text: JSON.stringify({
                        questions: [
                            {
                                questionText: 'Tính kế thừa trong OOP có tác dụng gì?',
                                difficulty: 'easy',
                                explanation: 'Tái sử dụng thuộc tính và phương thức',
                                options: [
                                    { optionText: 'Tái sử dụng thuộc tính', isCorrect: true },
                                    { optionText: 'Bảo vệ biến riêng tư', isCorrect: false },
                                    { optionText: 'Biên dịch mã nguồn', isCorrect: false },
                                    { optionText: 'Định tuyến mạng', isCorrect: false },
                                ],
                            },
                            {
                                questionText: 'Ý nghĩa của tính đóng gói là gì?',
                                difficulty: 'medium',
                                explanation: 'Bảo vệ trạng thái nội bộ',
                                options: [
                                    { optionText: 'Bảo vệ trạng thái nội bộ', isCorrect: true },
                                    { optionText: 'Chạy song song nhiều luồng', isCorrect: false },
                                    { optionText: 'Nạp chồng phương thức', isCorrect: false },
                                    { optionText: 'Kế thừa đa lớp', isCorrect: false },
                                ],
                            },
                            {
                                questionText: 'Phân tích cơ chế tính đa hình trong lập trình?',
                                difficulty: 'hard',
                                explanation: 'Cho phép phản ứng linh hoạt với thông điệp',
                                options: [
                                    { optionText: 'Phản ứng linh hoạt theo đối tượng', isCorrect: true },
                                    { optionText: 'Khởi tạo bộ nhớ tĩnh', isCorrect: false },
                                    { optionText: 'Định nghĩa biến toàn cục', isCorrect: false },
                                    { optionText: 'Tối ưu hóa database', isCorrect: false },
                                ],
                            },
                        ],
                    }),
                }],
            },
        }],
    });

    const result = await generateQuestionsWithAI(input, { callGeminiFn: mockCallGemini });
    assert.equal(result.questions.length, 3);
    const difficulties = result.questions.map((q) => q.difficulty);
    assert.equal(difficulties.filter((d) => d === 'easy').length, 1);
    assert.equal(difficulties.filter((d) => d === 'medium').length, 1);
    assert.equal(difficulties.filter((d) => d === 'hard').length, 1);
});

test('generateQuestionsWithAI ném lỗi trực tiếp khi AI gặp sự cố (không còn fallback cục bộ)', async () => {
    const input = {
        questionCount: 2,
        difficulty: 'medium',
        topic: 'Thử nghiệm lỗi',
        content: 'Nội dung bài học kiểm thử ngắn nhưng đủ dài để qua bước kiểm tra tối thiểu 80 ký tự của hệ thống.',
    };

    const failingCallGemini = async () => {
        const error = new Error('This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.');
        error.status = 503;
        throw error;
    };

    await assert.rejects(
        async () => {
            await generateQuestionsWithAI(input, { callGeminiFn: failingCallGemini });
        },
        (err) => {
            assert.equal(err.statusCode, 503);
            assert.ok(err.message.includes('quá tải') || err.message.includes('không khả dụng'));
            return true;
        }
    );
});

test('schemas.aiGenerate chấp nhận difficulty mixed, distribution và nội dung lớn lên tới 300,000 ký tự', () => {
    const { schemas } = require('../../src/http/validation/writeSchemas');

    // 1. Mixed difficulty với distribution hợp lệ
    const mixedPayload = {
        categoryId: 1,
        topic: 'Lập trình hướng đối tượng OOP',
        difficulty: 'mixed',
        distribution: { easy: 2, medium: 3, hard: 1 },
        questionCount: 6,
        content: 'Nội dung bài học kiểm thử '.repeat(10), // > 80 chars
    };
    const { error: mixedError } = schemas.aiGenerate.validate(mixedPayload);
    assert.equal(mixedError, undefined, 'mixed difficulty with distribution must pass validation');

    // 2. Nội dung lớn (ví dụ 100,000 ký tự - trước đây chỉ cho 50,000)
    const largePayload = {
        category_id: 2,
        count: 5,
        sourceText: 'Tài liệu giáo trình dài '.repeat(5000), // > 100k chars
    };
    const { error: largeError } = schemas.aiGenerate.validate(largePayload);
    assert.equal(largeError, undefined, 'large content > 50,000 chars must pass validation');

    // 3. Difficulty không hợp lệ phải bị từ chối
    const invalidPayload = {
        categoryId: 1,
        difficulty: 'impossible',
        questionCount: 5,
        content: 'Nội dung bài học kiểm thử '.repeat(10),
    };
    const { error: invalidError } = schemas.aiGenerate.validate(invalidPayload);
    assert.ok(invalidError, 'invalid difficulty must fail validation');
    assert.ok(invalidError.message.includes('difficulty'));
});

test('sanitizeAcademicQuestion và sanitizeAcademicExplanation loại bỏ triệt để các cụm từ meta-tài liệu máy móc', () => {
    const {
        sanitizeAcademicQuestion,
        sanitizeAcademicExplanation,
        validateGeneratedQuestions,
    } = require('../../src/infrastructure/ai/aiQuestionValidator');

    // 1. "Theo [Học giả] và tài liệu"
    assert.equal(
        sanitizeAcademicQuestion('Theo Lênin và tài liệu, con đường nhận thức chân lý trải qua những giai đoạn nào?'),
        'Theo Lênin, con đường nhận thức chân lý trải qua những giai đoạn nào?'
    );

    // 2. "Theo tài liệu," ở đầu câu
    assert.equal(
        sanitizeAcademicQuestion('Theo tài liệu, quy luật mâu thuẫn vạch ra điều gì?'),
        'Quy luật mâu thuẫn vạch ra điều gì?'
    );

    // 3. "Được nêu trong tài liệu," ở đầu hoặc giữa câu
    assert.equal(
        sanitizeAcademicQuestion('Các nguyên lý cơ bản được nêu trong tài liệu bao gồm những yếu tố nào?'),
        'Các nguyên lý cơ bản bao gồm những yếu tố nào?'
    );

    // 4. "được trích dẫn trong bài giảng"
    assert.equal(
        sanitizeAcademicQuestion('Đặc trưng cốt lõi được trích dẫn trong bài giảng là gì?'),
        'Đặc trưng cốt lõi là gì?'
    );

    // 5. "Giáo trình trong tài liệu tiếp"
    assert.equal(
        sanitizeAcademicQuestion('Giáo trình trong tài liệu tiếp tục phân tích vấn đề nào?'),
        'Phân tích vấn đề nào?'
    );

    // 6. Lời giải thích: "Tài liệu nêu rõ giáo trình..."
    assert.equal(
        sanitizeAcademicExplanation('Tài liệu nêu rõ giáo trình: Con đường nhận thức từ trực quan sinh động đến tư duy trừu tượng.'),
        'Con đường nhận thức từ trực quan sinh động đến tư duy trừu tượng.'
    );

    // 7. Lời giải thích: "Tài liệu nêu rõ: Quy luật..."
    assert.equal(
        sanitizeAcademicExplanation('Tài liệu nêu rõ: Quy luật giá trị thặng dư là quy luật kinh tế tuyệt đối của CNTB.'),
        'Quy luật giá trị thặng dư là quy luật kinh tế tuyệt đối của CNTB.'
    );

    // 8. Tích hợp tự động trong validateGeneratedQuestions
    const rawQuestions = [
        {
            questionText: 'Theo Lênin và tài liệu, con đường nhận thức chân lý là gì?',
            difficulty: 'easy',
            explanation: 'Tài liệu nêu rõ: Từ trực quan sinh động đến tư duy trừu tượng.',
            options: [
                { optionText: 'Nhận thức cảm tính đến lý tính', isCorrect: true },
                { optionText: 'Trực giác tâm linh', isCorrect: false },
                { optionText: 'Kinh nghiệm thuần túy', isCorrect: false },
                { optionText: 'Tư duy tiên nghiệm', isCorrect: false },
            ],
        },
    ];

    const validated = validateGeneratedQuestions(rawQuestions, 1);
    assert.equal(validated[0].questionText, 'Theo Lênin, con đường nhận thức chân lý là gì?');
    assert.equal(validated[0].explanation, 'Từ trực quan sinh động đến tư duy trừu tượng.');
});

test('buildContextualPrompt chứa đầy đủ negative rules và chỉ thị bao quát toàn bộ tài liệu', () => {
    const prompt = buildContextualPrompt({
        questionCount: 5,
        topic: 'Triết học Mác - Lênin',
        content: 'Nội dung giáo trình',
        context: '--- [Phân đoạn 1/4 (Vị trí: Đầu tài liệu)] ---\nNội dung A\n\n--- [Phân đoạn 4/4 (Vị trí: Cuối tài liệu)] ---\nNội dung B',
    });

    // Chỉ thị bao quát
    assert.ok(prompt.includes('ĐỘ BAO QUÁT TOÀN DIỆN (COMPREHENSIVE COVERAGE)'));
    assert.ok(prompt.includes('rải đều các câu hỏi qua TẤT CẢ các phân đoạn'));

    // Negative constraints
    assert.ok(prompt.includes('TUYỆT ĐỐI CẤM dùng các cụm từ tham chiếu meta'));
    assert.ok(prompt.includes('CẤM viết: "Theo tài liệu..."'));
    assert.ok(prompt.includes('CẤM ghép tên tác giả/học giả với tài liệu'));
    assert.ok(prompt.includes('VĂN PHONG HỌC THUẬT TỰ NHIÊN, CHUẨN ĐỀ THI'));
    assert.ok(prompt.includes('LỜI GIẢI THÍCH (explanation)'));
});

test('Pha 1: validateGeneratedQuestions hỗ trợ 4 định dạng câu hỏi và citation grounding', () => {
    const {
        validateGeneratedQuestions,
        VALID_QUESTION_TYPES,
    } = require('../../src/infrastructure/ai/aiQuestionValidator');

    assert.ok(VALID_QUESTION_TYPES.has('single_choice'));
    assert.ok(VALID_QUESTION_TYPES.has('multiple_choice'));
    assert.ok(VALID_QUESTION_TYPES.has('true_false'));
    assert.ok(VALID_QUESTION_TYPES.has('fill_blank'));
    assert.equal(VALID_QUESTION_TYPES.size, 4);

    const rawMultiTypeQuestions = [
        {
            questionType: 'single_choice',
            questionText: 'TCP là giao thức hoạt động ở tầng nào trong mô hình OSI?',
            difficulty: 'easy',
            citation: 'Giáo trình Mạng máy tính - Chương 3, mục 3.2',
            explanation: 'TCP thuộc tầng Giao vận (Transport Layer).',
            options: [
                { optionText: 'Tầng mạng', isCorrect: false },
                { optionText: 'Tầng giao vận', isCorrect: true },
                { optionText: 'Tầng liên kết dữ liệu', isCorrect: false },
                { optionText: 'Tầng ứng dụng', isCorrect: false },
            ],
        },
        {
            questionType: 'multiple_choice',
            questionText: 'Các giao thức nào sau đây thuộc tầng ứng dụng?',
            difficulty: 'medium',
            citation: 'Chương 4: Các giao thức ứng dụng phổ biến',
            explanation: 'HTTP, DNS và FTP đều thuộc tầng ứng dụng.',
            options: [
                { optionText: 'HTTP', isCorrect: true },
                { optionText: 'DNS', isCorrect: true },
                { optionText: 'FTP', isCorrect: true },
                { optionText: 'IP', isCorrect: false },
            ],
        },
        {
            questionType: 'true_false',
            questionText: 'Địa chỉ IPv4 có độ dài là 32 bit.',
            difficulty: 'easy',
            citation: 'Mục 2.1: Cấu trúc địa chỉ IPv4',
            explanation: 'IPv4 gồm 4 byte tương đương 32 bit.',
            options: [
                { optionText: 'Đúng', isCorrect: true },
                { optionText: 'Sai', isCorrect: false },
            ],
        },
        {
            questionType: 'fill_blank',
            questionText: 'Giao thức [...] được sử dụng để phân giải tên miền thành địa chỉ IP.',
            difficulty: 'easy',
            citation: 'Mục 4.2: Dịch vụ tên miền DNS',
            explanation: 'DNS thực hiện nhiệm vụ ánh xạ tên miền sang IP.',
            options: [
                { optionText: 'DNS', isCorrect: true },
            ],
        },
    ];

    const validated = validateGeneratedQuestions(rawMultiTypeQuestions, 4);
    assert.equal(validated.length, 4);

    // 1. single_choice
    assert.equal(validated[0].questionType, 'single_choice');
    assert.equal(validated[0].options.length, 4);
    assert.equal(validated[0].citation, 'Giáo trình Mạng máy tính - Chương 3, mục 3.2');

    // 2. multiple_choice (tự động gắn gợi ý nếu thiếu)
    assert.equal(validated[1].questionType, 'multiple_choice');
    assert.ok(validated[1].questionText.includes('(Chọn các phương án đúng)'));
    assert.equal(validated[1].options.filter(o => o.isCorrect).length, 3);
    assert.equal(validated[1].citation, 'Chương 4: Các giao thức ứng dụng phổ biến');

    // 3. true_false
    assert.equal(validated[2].questionType, 'true_false');
    assert.equal(validated[2].options.length, 2);
    assert.equal(validated[2].options[0].optionText, 'Đúng');
    assert.equal(validated[2].options[1].optionText, 'Sai');

    // 4. fill_blank
    assert.equal(validated[3].questionType, 'fill_blank');
    assert.equal(validated[3].options.length, 1);
    assert.equal(validated[3].options[0].optionText, 'DNS');
    assert.ok(validated[3].questionText.includes('[...]'));
});

test('Pha 1: buildContextualPrompt tích hợp chỉ thị loại câu hỏi và citation', () => {
    const promptAuto = buildContextualPrompt({
        questionCount: 4,
        topic: 'Mạng máy tính',
        content: 'Nội dung',
        questionType: 'auto',
    });
    assert.ok(promptAuto.includes('LOẠI CÂU HỎI ĐA DẠNG'));
    assert.ok(promptAuto.includes('single_choice'));
    assert.ok(promptAuto.includes('multiple_choice'));
    assert.ok(promptAuto.includes('true_false'));
    assert.ok(promptAuto.includes('fill_blank'));
    assert.ok(promptAuto.includes('CĂN CỨ TÀI LIỆU (citation)'));

    const promptTF = buildContextualPrompt({
        questionCount: 3,
        topic: 'Mạng máy tính',
        content: 'Nội dung',
        questionType: 'true_false',
    });
    assert.ok(promptTF.includes('Đúng / Sai (true_false)'));
});

test('Pha 2: detectContentLanguage phát hiện chính xác ngôn ngữ', () => {
    // 1. Explicit
    assert.equal(detectContentLanguage({ language: 'en' }), 'en');
    assert.equal(detectContentLanguage({ language: 'vi' }), 'vi');

    // 2. Tự động qua từ khóa chuyên ngành môn học
    assert.equal(detectContentLanguage({ topic: 'English Grammar Tenses', content: 'Simple past vs Present perfect' }), 'en');
    assert.equal(detectContentLanguage({ categoryName: 'Tiếng Anh B1', content: 'Vocabulary unit 1' }), 'en');
    assert.equal(detectContentLanguage({ topic: 'TOEIC Reading Comprehension Part 5' }), 'en');

    // 3. Tự động qua nội dung tiếng Anh
    const englishArticle = 'Artificial intelligence is transforming education worldwide. Large language models provide students with personalized tutoring, while teachers can automate grading and question generation.';
    assert.equal(detectContentLanguage({ content: englishArticle }), 'en');

    // 4. Tự động qua nội dung tiếng Việt có dấu
    const vietnameseArticle = 'Trí tuệ nhân tạo đang làm thay đổi nền giáo dục trên toàn thế giới. Các mô hình ngôn ngữ lớn giúp cá nhân hóa lộ trình học tập cho sinh viên.';
    assert.equal(detectContentLanguage({ content: vietnameseArticle }), 'vi');
});

test('Pha 2: buildEnglishContextualPrompt và buildEnglishQuestionGenerationPrompt xây dựng chuẩn khảo thí tiếng Anh', () => {
    const englishInput = {
        questionCount: 4,
        topic: 'English Verb Tenses',
        content: 'The present perfect tense is used to describe an action that occurred at an indefinite time in the past.',
        context: '--- [Section 1] ---\nThe present perfect tense connects the past with the present.',
        questionType: 'auto',
        language: 'en',
    };

    const prompt = buildEnglishContextualPrompt(englishInput);
    assert.ok(prompt.includes('standardized examination specialist (such as Cambridge, ETS, TOEIC, IELTS)'));
    assert.ok(prompt.includes('Create 4 high-quality examination questions in English'));
    assert.ok(prompt.includes('single_choice'));
    assert.ok(prompt.includes('multiple_choice'));
    assert.ok(prompt.includes('true_false'));
    assert.ok(prompt.includes('fill_blank'));
    assert.ok(prompt.includes('NATURAL ACADEMIC EXAMINATION STYLE'));
    assert.ok(prompt.includes('STRICTLY FORBIDDEN'));
    assert.ok(prompt.includes('According to the text'));
    assert.ok(prompt.includes('Language: English'));

    // buildContextualPrompt tự động dispatch sang prompt tiếng Anh khi language: 'en'
    const dispatchedPrompt = buildContextualPrompt(englishInput);
    assert.ok(dispatchedPrompt.includes('examination specialist'));
});

test('Pha 2: sanitizeAcademicQuestion và sanitizeAcademicExplanation làm sạch meta-phrases tiếng Anh', () => {
    // Thân câu hỏi tiếng Anh
    assert.equal(
        sanitizeAcademicQuestion('According to the text, what is the primary role of an operating system?'),
        'What is the primary role of an operating system?'
    );
    assert.equal(
        sanitizeAcademicQuestion('Based on the reading passage, which of the following is true?'),
        'Which of the following is true?'
    );
    assert.equal(
        sanitizeAcademicQuestion('According to Noam Chomsky and the text, language acquisition is innate.'),
        'According to Noam Chomsky, language acquisition is innate.'
    );
    assert.equal(
        sanitizeAcademicQuestion('The passage clearly states that memory paging prevents external fragmentation.'),
        'Memory paging prevents external fragmentation.'
    );

    // Lời giải thích tiếng Anh
    assert.equal(
        sanitizeAcademicExplanation('The reading clearly states that Python uses automated garbage collection.'),
        'Python uses automated garbage collection.'
    );
    assert.equal(
        sanitizeAcademicExplanation('According to the article, TCP provides reliable ordered data transfer.'),
        'TCP provides reliable ordered data transfer.'
    );
});

test('Pha 2: validateGeneratedQuestions chuẩn hóa True/False và multiple choice suffix tiếng Anh', () => {
    const rawEnglishQuestions = [
        {
            questionText: 'Which protocols operate at the transport layer of the OSI model?',
            questionType: 'multiple_choice',
            difficulty: 'medium',
            citation: 'Transport layer protocols include TCP and UDP.',
            options: [
                { optionText: 'TCP', isCorrect: true },
                { optionText: 'UDP', isCorrect: true },
                { optionText: 'HTTP', isCorrect: false },
                { optionText: 'IP', isCorrect: false },
            ],
        },
        {
            questionText: 'TCP is a connection-oriented protocol that guarantees packet delivery.',
            questionType: 'true_false',
            difficulty: 'easy',
            citation: 'TCP establishes a connection via a 3-way handshake.',
            options: [
                { optionText: 'True', isCorrect: true },
                { optionText: 'False', isCorrect: false },
            ],
        },
    ];

    const validated = validateGeneratedQuestions(rawEnglishQuestions, 2);
    assert.equal(validated.length, 2);

    // Multiple choice có hậu tố tiếng Anh chuẩn
    assert.ok(validated[0].questionText.includes('(Select all correct answers)'));

    // True/False giữ nhãn True/False
    assert.equal(validated[1].options[0].optionText, 'True');
    assert.equal(validated[1].options[1].optionText, 'False');
});

test('Pha 3: buildContextualPrompt và buildEnglishContextualPrompt tích hợp quy chuẩn công thức toán học LaTeX', () => {
    const viPrompt = buildContextualPrompt({
        questionCount: 3,
        topic: 'Giải tích 1: Tích phân',
        content: 'Nội dung toán học',
    });
    assert.ok(viPrompt.includes('QUY CHUẨN CÔNG THỨC TOÁN HỌC & KHTN (LaTeX / KaTeX)'));
    assert.ok(viPrompt.includes('$ ... $'));
    assert.ok(viPrompt.includes('$$ ... $$'));

    const enPrompt = buildContextualPrompt({
        questionCount: 3,
        topic: 'Calculus: Derivatives and Integrals',
        content: 'Mathematical content in English',
        language: 'en',
    });
    assert.ok(enPrompt.includes('MATHEMATICAL & SCIENTIFIC FORMULA STANDARDS (LaTeX / KaTeX)'));
    assert.ok(enPrompt.includes('$ ... $'));
    assert.ok(enPrompt.includes('$$ ... $$'));
});

test('Pha 3: repairJsonLatexBackslashes tự động sửa các lỗi Bad escaped character do công thức LaTeX xác suất thống kê', () => {
    // Chuỗi JSON chứa các lệnh LaTeX không được escape: \mu, \sigma, \frac, \Phi, \approx,...
    const badJson = '{"questionText": "Cho biến ngẫu nhiên $X \\sim \\mathcal{N}(\\mu, \\sigma^2)$ với kỳ vọng $\\mu = 10$ và phương sai $\\sigma^2 = 4$.", "explanation": "Áp dụng công thức chuẩn hóa $Z = \\frac{X - \\mu}{\\sigma}$ để tính xác suất."}';

    // Parse thông thường sẽ văng lỗi Bad escaped character
    assert.throws(() => {
        JSON.parse(badJson);
    }, /Bad escaped character/);

    // Sau khi qua repairJsonLatexBackslashes thì parse thành công 100%
    const repaired = repairJsonLatexBackslashes(badJson);
    const parsed = JSON.parse(repaired);
    assert.ok(parsed.questionText.includes('\\mu'));
    assert.ok(parsed.questionText.includes('\\sigma'));
    assert.ok(parsed.explanation.includes('\\frac'));
});

test('Pha 3: parseAndNormalizeAIResponse tự động khắc phục phản hồi AI chứa công thức toán/thống kê có unescaped backslashes', () => {
    const rawAiResponse = '```json\n{\n  "questions": [\n    {\n      "questionText": "Cho biến ngẫu nhiên $X \\sim \\mathcal{N}(\\mu, \\sigma^2)$ với $\\mu = 5$ và $\\sigma = 2$. Tính $P(X > 7)$:",\n      "questionType": "single_choice",\n      "difficulty": "medium",\n      "options": [\n        { "optionText": "$P(Z > 1) \\approx 0.1587$", "isCorrect": true },\n        { "optionText": "$P(Z > 1) \\approx 0.8413$", "isCorrect": false },\n        { "optionText": "$P(Z < 1) = 0.5$", "isCorrect": false },\n        { "optionText": "$\\Phi(1) = 0.5$", "isCorrect": false }\n      ],\n      "explanation": "Ta có: $Z = \\frac{7 - 5}{2} = 1$. Tra bảng phân phối: $P(X > 7) = 1 - \\Phi(1) \\approx 0.1587$."\n    }\n  ]\n}\n```';

    const result = parseAndNormalizeAIResponse(rawAiResponse, 1);
    assert.equal(result.length, 1);
    assert.ok(result[0].questionText.includes('\\mu'));
    assert.ok(result[0].questionText.includes('\\sigma'));
    assert.equal(result[0].options.length, 4);
    assert.ok(result[0].options[0].isCorrect);
    assert.ok(result[0].explanation.includes('\\frac'));
});

test('Tối ưu hóa: Prompt tích hợp nguyên tắc ĐỘC LẬP TỰ ĐỦ (100% SELF-CONTAINED) và chống lệch đáp án', () => {
    const promptVi = buildContextualPrompt({
        questionCount: 5,
        topic: 'Xác suất thống kê',
        content: 'Nội dung bài học',
        context: 'Nội dung phân đoạn',
    });

    assert.ok(promptVi.includes('100% SELF-CONTAINED'));
    assert.ok(promptVi.includes('Sinh viên/thí sinh làm bài thi KHÔNG nhìn thấy tài liệu gốc'));
    assert.ok(promptVi.includes('TUYỆT ĐỐI CẤM hỏi các câu hỏi meta dựa vào vị trí hay số hiệu câu trong tài liệu'));
    assert.ok(promptVi.includes('BẮT BUỘC CHUYỂN HÓA BÀI TẬP'));
    assert.ok(promptVi.includes('TUYỆT ĐỐI TRÁNH "câu hỏi một đường, đáp án một nẻo"'));

    const promptEn = buildEnglishContextualPrompt({
        questionCount: 5,
        topic: 'Probability and Statistics',
        content: 'Lesson content',
        context: 'Context segment',
        language: 'en',
    });

    assert.ok(promptEn.includes('100% SELF-CONTAINED & INDEPENDENT QUESTIONS'));
    assert.ok(promptEn.includes('STRICT COHERENCE (NO STEM-OPTION MISMATCH)'));
    assert.ok(promptEn.includes('ZERO META-REFERENCES (DE-INDEXING)'));
});

test('Tối ưu hóa: Làm sạch toàn bộ các dạng sạn số bài tập, phân đoạn, câu con và tài liệu', () => {
    // 1. "Theo bài tập 1.11,"
    assert.equal(
        sanitizeAcademicExplanation('Theo bài tập 1.11, xác suất của biến ngẫu nhiên là 0.5.'),
        'Xác suất của biến ngẫu nhiên là 0.5.'
    );

    // 2. "Theo nội dung phân đoạn 2,"
    assert.equal(
        sanitizeAcademicExplanation('Theo nội dung phân đoạn 2, hàm mật độ xác suất liên tục.'),
        'Hàm mật độ xác suất liên tục.'
    );

    // 3. "Nội dung bài tập 3.18 đề cập đến việc"
    assert.equal(
        sanitizeAcademicExplanation('Nội dung bài tập 3.18 đề cập đến việc xác định kỳ vọng của X.'),
        'Xác định kỳ vọng của X.'
    );

    // 4. "Dựa vào nội dung Bài tập 4.2,"
    assert.equal(
        sanitizeAcademicExplanation('Dựa vào nội dung Bài tập 4.2, hãy tính phương sai.'),
        'Hãy tính phương sai.'
    );

    // 5. "Theo Bài tập 4.3,"
    assert.equal(
        sanitizeAcademicExplanation('Theo Bài tập 4.3, mức ý nghĩa alpha = 0.05.'),
        'Mức ý nghĩa alpha = 0.05.'
    );

    // 6. "Nội dung phần điều tra doanh thu hộ gia đình nêu rõ:"
    assert.equal(
        sanitizeAcademicExplanation('Nội dung phần điều tra doanh thu hộ gia đình nêu rõ: doanh thu trung bình tăng 10%.'),
        'Doanh thu trung bình tăng 10%.'
    );

    // 7. "Dựa vào nội dung câu (c) trong phần cuối tài liệu,"
    assert.equal(
        sanitizeAcademicExplanation('Dựa vào nội dung câu (c) trong phần cuối tài liệu, hãy kết luận kiểm định.'),
        'Hãy kết luận kiểm định.'
    );

    // 8. "Các câu hỏi (b), (d), (e) trong phần cuối tài liệu sử dụng..."
    assert.equal(
        sanitizeAcademicExplanation('Các câu hỏi (b), (d), (e) trong phần cuối tài liệu sử dụng các mức ý nghĩa 1% và 5% để kiểm định và kết luận.'),
        'Sử dụng các mức ý nghĩa 1% và 5% để kiểm định và kết luận.'
    );

    // 9. Câu hỏi chứa "tại câu (a) của bài toán này"
    const rawQuestion = 'Cho hai biến ngẫu nhiên $X$ và $Y$ có hàm mật độ đồng thời $f_{X,Y}(x,y) = \\frac{2}{5}(2x + 3y)$ khi $0 < x, y < 1$. Đại lượng nào được khảo sát tại câu (a) của bài toán này?';
    const cleanedQuestion = sanitizeAcademicQuestion(rawQuestion);
    assert.ok(!cleanedQuestion.includes('câu (a)'));
    assert.ok(cleanedQuestion.includes('Đại lượng nào sau đây cần xác định từ các giả thiết trên?'));

    // 10. Options cũng được tự động làm sạch
    const validated = validateGeneratedQuestions([
        {
            questionText: 'Biến ngẫu nhiên rời rạc có tính chất nào?',
            questionType: 'single_choice',
            options: [
                { optionText: 'Theo bài tập 1.11, tổng xác suất bằng 1', isCorrect: true },
                { optionText: 'Theo tài liệu, kỳ vọng luôn âm', isCorrect: false },
                { optionText: 'Phương sai luôn nhỏ hơn 0', isCorrect: false },
                { optionText: 'Xác suất có thể lớn hơn 1', isCorrect: false },
            ],
            explanation: 'Theo phân đoạn 2, tổng xác suất của toàn không gian mẫu luôn bằng 1.',
        },
    ], 1);

    assert.equal(validated[0].options[0].optionText, 'Tổng xác suất bằng 1');
    assert.equal(validated[0].options[1].optionText, 'Kỳ vọng luôn âm');
    assert.equal(validated[0].explanation, 'Tổng xác suất của toàn không gian mẫu luôn bằng 1.');

    // 11. Các dạng mới: "Từ Bài tập...", "Xét Bài tập...", "Theo mục lục..."
    assert.equal(
        sanitizeAcademicQuestion('Từ Bài tập 3.17, hãy tính kỳ vọng E[X].'),
        'Hãy tính kỳ vọng E[X].'
    );
    assert.equal(
        sanitizeAcademicQuestion('Xét Bài tập 3.13, cho hai biến ngẫu nhiên X và Y có hàm mật độ đồng thời...'),
        'Cho hai biến ngẫu nhiên X và Y có hàm mật độ đồng thời...'
    );
    assert.equal(
        sanitizeAcademicQuestion('Theo mục lục của tài liệu bài học, nội dung nào được trình bày tại Chương 1?'),
        'Nội dung nào được trình bày tại Chương 1?'
    );
    assert.equal(
        sanitizeAcademicExplanation('Dựa vào mục lục của tài liệu, Chương 1 có tiêu đề là \'Sự kiện ngẫu nhiên và phép tính xác suất\'.'),
        'Chương 1 có tiêu đề là \'Sự kiện ngẫu nhiên và phép tính xác suất\'.'
    );
});

test('Tối ưu hóa: isJunkMetadataQuestion và validateGeneratedQuestions tự động loại bỏ câu hỏi rác về tác giả, NXB, năm xuất bản và mục lục', () => {
    const { isJunkMetadataQuestion } = require('../../src/infrastructure/ai/aiQuestionValidator');

    const authorQuestion = 'Tác giả biên soạn tài liệu tham khảo Xác suất thống kê (MI2020) xuất bản năm 2025 là ai?';
    const tocQuestion = 'Theo mục lục của tài liệu bài học, nội dung nào được trình bày tại Chương 1?';
    const legitimateQuestion = 'Cho biến ngẫu nhiên $X \\sim \\mathcal{B}(n, p)$. Kỳ vọng của $X$ được tính theo công thức nào sau đây?';

    assert.equal(isJunkMetadataQuestion(authorQuestion), true, 'Author question must be identified as junk');
    assert.equal(isJunkMetadataQuestion(tocQuestion), true, 'TOC question must be identified as junk');
    assert.equal(isJunkMetadataQuestion(legitimateQuestion), false, 'Academic math question must not be marked as junk');

    // validateGeneratedQuestions phải tự động bỏ qua các câu hỏi rác và giữ lại câu hỏi chuyên môn
    const aiOutput = [
        {
            questionText: authorQuestion,
            questionType: 'single_choice',
            options: [
                { optionText: 'PGS. TS Nguyễn Văn A', isCorrect: true },
                { optionText: 'ThS Trần B', isCorrect: false },
                { optionText: 'GS Lê C', isCorrect: false },
                { optionText: 'TS Phạm D', isCorrect: false },
            ],
            explanation: 'Tài liệu do PGS. TS Nguyễn Văn A biên soạn.',
        },
        {
            questionText: legitimateQuestion,
            questionType: 'single_choice',
            options: [
                { optionText: '$E[X] = np$', isCorrect: true },
                { optionText: '$E[X] = np(1-p)$', isCorrect: false },
                { optionText: '$E[X] = \\sqrt{np}$', isCorrect: false },
                { optionText: '$E[X] = p$', isCorrect: false },
            ],
            explanation: 'Đối với biến ngẫu nhiên nhị thức, kỳ vọng $E[X] = np$.',
        },
    ];

    const validated = validateGeneratedQuestions(aiOutput, 1);
    assert.equal(validated.length, 1);
    assert.equal(validated[0].questionText, legitimateQuestion);
    assert.equal(validated[0].options[0].optionText, '$E[X] = np$');
});

test('Pha 4: buildContextualPrompt và buildEnglishContextualPrompt tích hợp quy chuẩn Visual Hint và Sơ đồ vector SVG', () => {
    const viPrompt = buildContextualPrompt({
        questionCount: 3,
        topic: 'Hình học không gian và Đồ thị hàm số',
        content: 'Khối chóp S.ABCD có đáy là hình vuông cạnh a.',
        context: 'Nội dung khối chóp S.ABCD',
    });

    assert.ok(viPrompt.includes('QUY CHUẨN HÌNH ẢNH MINH HỌA & SƠ ĐỒ VECTOR SVG'));
    assert.ok(viPrompt.includes('"visualHint"'));
    assert.ok(viPrompt.includes('"svgDiagram"'));

    const enPrompt = buildEnglishContextualPrompt({
        questionCount: 3,
        topic: 'Coordinate Geometry & Functions',
        content: 'Graph of parabola y = x^2 - 4x + 3',
        context: 'Parabola coordinates and vertex.',
    });

    assert.ok(enPrompt.includes('VISUAL ILLUSTRATIONS & VECTOR SVG DIAGRAM STANDARDS'));
    assert.ok(enPrompt.includes('"visualHint"'));
    assert.ok(enPrompt.includes('"svgDiagram"'));
});

test('Pha 4: sanitizeSvgCode làm sạch mã vector SVG an toàn tuyệt đối', () => {
    // 1. SVG hợp lệ được bóc tách từ code block
    const rawMarkdownSvg = `\`\`\`svg
<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
  <circle cx="150" cy="100" r="50" fill="#3b82f6" />
  <text x="150" y="105" text-anchor="middle" fill="#ffffff">A</text>
</svg>
\`\`\``;
    const cleanSvg = sanitizeSvgCode(rawMarkdownSvg);
    assert.ok(cleanSvg);
    assert.ok(cleanSvg.startsWith('<svg'));
    assert.ok(cleanSvg.endsWith('</svg>'));
    assert.ok(cleanSvg.includes('circle'));
    assert.ok(cleanSvg.includes('text-anchor'));

    // 2. Chống XSS: tự động loại bỏ thẻ script, foreignObject và thuộc tính on*
    const maliciousSvg = `<svg viewBox="0 0 100 100" onload="alert('xss')" onclick="hack()">
  <script>evil()</script>
  <foreignObject><iframe src="javascript:bad()"></iframe></foreignObject>
  <rect x="0" y="0" width="50" height="50" fill="red" onerror="steal()" />
  <a href="javascript:attack()">Click</a>
</svg>`;
    const sanitized = sanitizeSvgCode(maliciousSvg);
    assert.ok(sanitized);
    assert.ok(!sanitized.includes('<script>'), 'Loại bỏ thẻ script');
    assert.ok(!sanitized.includes('evil()'), 'Loại bỏ nội dung script');
    assert.ok(!sanitized.includes('foreignObject'), 'Loại bỏ foreignObject');
    assert.ok(!sanitized.includes('iframe'), 'Loại bỏ iframe');
    assert.ok(!sanitized.includes('onload='), 'Loại bỏ onload');
    assert.ok(!sanitized.includes('onclick='), 'Loại bỏ onclick');
    assert.ok(!sanitized.includes('onerror='), 'Loại bỏ onerror');
    assert.ok(!sanitized.includes('javascript:'), 'Loại bỏ javascript: URL');
    assert.ok(sanitized.includes('<rect'), 'Bảo toàn thẻ hình khối rect');
    assert.ok(sanitized.includes('xmlns="http://www.w3.org/2000/svg"'), 'Tự động bổ sung xmlns');

    // 3. Chuỗi rỗng hoặc không phải SVG trả về null
    assert.equal(sanitizeSvgCode(''), null);
    assert.equal(sanitizeSvgCode('không có thẻ đồ họa nào'), null);
    assert.equal(sanitizeSvgCode(null), null);
});

test('Pha 4: validateGeneratedQuestions chuẩn hóa và bảo toàn trường visualHint và svgDiagram', () => {
    const aiOutput = [
        {
            questionText: 'Cho hình chóp tam giác đều $S.ABC$ có cạnh đáy bằng $a$. Tính thể tích khối chóp?',
            questionType: 'single_choice',
            difficulty: 'medium',
            citation: 'Thể tích khối chóp bằng một phần ba diện tích đáy nhân chiều cao.',
            visualHint: {
                hasImage: true,
                description: 'Hình chóp tam giác đều S.ABC với đáy ABC là tam giác đều cạnh a, đỉnh S.',
                suggestedCaption: 'Khối chóp tam giác đều S.ABC',
            },
            svgDiagram: '<svg viewBox="0 0 300 200"><polygon points="150,20 60,170 240,170" fill="none" stroke="#2563eb" stroke-width="2"/><text x="150" y="15">S</text></svg>',
            options: [
                { optionText: '$V = \\frac{a^3 \\sqrt{2}}{12}$', isCorrect: true },
                { optionText: '$V = \\frac{a^3 \\sqrt{3}}{12}$', isCorrect: false },
                { optionText: '$V = \\frac{a^3}{6}$', isCorrect: false },
                { optionText: '$V = \\frac{a^3 \\sqrt{2}}{4}$', isCorrect: false },
            ],
            explanation: 'Thể tích khối chóp tam giác đều $V = \\frac{1}{3} S_{ đáy} \\cdot h = \\frac{a^3 \\sqrt{2}}{12}$.',
        },
        {
            questionText: 'Hàm số $y = x^3 - 3x$ đồng biến trên khoảng nào?',
            questionType: 'single_choice',
            difficulty: 'easy',
            citation: 'Đạo hàm $y\' = 3x^2 - 3 > 0$ khi $x \\in (-\\infty, -1) \\cup (1, +\\infty)$.',
            visualHint: null,
            svgDiagram: null,
            options: [
                { optionText: '$(1, +\\infty)$', isCorrect: true },
                { optionText: '$(-1, 1)$', isCorrect: false },
                { optionText: '$(-1, 0)$', isCorrect: false },
                { optionText: '$(0, 1)$', isCorrect: false },
            ],
            explanation: 'Đạo hàm mang dấu dương trên $(1, +\\infty)$.',
        },
    ];

    const validated = validateGeneratedQuestions(aiOutput, 2);
    assert.equal(validated.length, 2);

    // Câu 1 có visualHint và svgDiagram
    assert.equal(validated[0].visualHint.hasImage, true);
    assert.ok(validated[0].visualHint.description.includes('S.ABC'));
    assert.ok(validated[0].svgDiagram.includes('<polygon'));
    assert.ok(validated[0].svgDiagram.includes('xmlns="http://www.w3.org/2000/svg"'));

    // Câu 2 không có visualHint
    assert.equal(validated[1].visualHint, null);
    assert.equal(validated[1].svgDiagram, null);
});

test('Pha 4: schemas.bulkQuestions chấp nhận visualHint, svgDiagram và imageUrl trong request payload', () => {
    const payload = {
        categoryId: 1,
        topic: 'Hình học không gian',
        questions: [
            {
                questionText: 'Tính thể tích khối chóp tam giác đều $S.ABC$?',
                questionType: 'single_choice',
                difficulty: 'medium',
                citation: 'Tài liệu hình học 12',
                visualHint: {
                    hasImage: true,
                    description: 'Hình chóp tam giác đều',
                    suggestedCaption: 'Hình chóp S.ABC',
                },
                svgDiagram: '<svg viewBox="0 0 300 200"><rect width="100" height="100"/></svg>',
                imageUrl: 'https://example.com/diagram.png',
                options: [
                    { optionText: 'Phương án A', isCorrect: true },
                    { optionText: 'Phương án B', isCorrect: false },
                    { optionText: 'Phương án C', isCorrect: false },
                    { optionText: 'Phương án D', isCorrect: false },
                ],
                explanation: 'Lời giải chi tiết...',
            },
        ],
    };

    const { error, value } = schemas.bulkQuestions.validate(payload);
    assert.equal(error, undefined, 'Schema bulkQuestions không được báo lỗi với visualHint, svgDiagram, imageUrl');
    assert.equal(value.questions[0].svgDiagram, payload.questions[0].svgDiagram);
    assert.equal(value.questions[0].imageUrl, payload.questions[0].imageUrl);
});

test('generateQuestionsWithAI ánh xạ lỗi timeout (AI_TIMEOUT) thành 504 rõ ràng thay vì treo vô hạn', async () => {
    const input = {
        questionCount: 2,
        difficulty: 'medium',
        topic: 'Kiểm thử timeout AI',
        content: 'Nội dung bài học mẫu đủ dài trên 50 ký tự để kiểm tra cơ chế timeout và báo lỗi rõ ràng.',
    };

    const timedOutCallGemini = async () => {
        const err = new Error('Model timed out');
        err.code = 'AI_TIMEOUT';
        err.statusCode = 504;
        throw err;
    };

    await assert.rejects(
        async () => {
            await generateQuestionsWithAI(input, { callGeminiFn: timedOutCallGemini });
        },
        (err) => {
            assert.equal(err.statusCode, 504);
            assert.equal(err.code, 'AI_TIMEOUT');
            assert.ok(err.message.includes('quá thời gian chờ'));
            return true;
        }
    );
});

test('generateQuestionsWithAI tự động bù thêm câu hỏi khi lượt đầu thiếu do lọc câu không hợp lệ', async () => {
    const input = {
        questionCount: 3,
        difficulty: 'mixed',
        distribution: { easy: 1, medium: 1, hard: 1 },
        topic: 'Chuẩn hóa CSDL 3NF',
        content: 'Chuẩn hóa cơ sở dữ liệu gồm 1NF loại bỏ nhóm lặp, 2NF loại bỏ phụ thuộc bộ phận và 3NF loại bỏ phụ thuộc bắc cầu để tránh dị thường dữ liệu.',
    };

    let callCount = 0;
    const mockCallGemini = async (prompt) => {
        callCount += 1;
        if (callCount === 1) {
            // Trả 3 câu nhưng 1 câu multiple_choice sai chuẩn (chỉ có 1 đáp án đúng) -> bị lọc còn 2 câu
            return {
                text: JSON.stringify({
                    questions: [
                        {
                            questionText: 'Dạng chuẩn 1NF yêu cầu điều gì?',
                            questionType: 'single_choice',
                            difficulty: 'easy',
                            explanation: 'Thuộc tính phải nguyên tố.',
                            options: [
                                { optionText: 'Giá trị nguyên tố', isCorrect: true },
                                { optionText: 'Không có khóa chính', isCorrect: false },
                                { optionText: 'Cho phép nhóm lặp', isCorrect: false },
                                { optionText: 'Chỉ có 1 bảng', isCorrect: false },
                            ],
                        },
                        {
                            questionText: 'Dạng chuẩn 2NF loại bỏ loại phụ thuộc nào?',
                            questionType: 'single_choice',
                            difficulty: 'medium',
                            explanation: '2NF loại bỏ phụ thuộc bộ phận.',
                            options: [
                                { optionText: 'Phụ thuộc bộ phận', isCorrect: true },
                                { optionText: 'Phụ thuộc đầy đủ', isCorrect: false },
                                { optionText: 'Khóa ngoại', isCorrect: false },
                                { optionText: 'Ràng buộc miền', isCorrect: false },
                            ],
                        },
                        {
                            questionText: 'Câu lỗi định dạng multiple_choice chỉ có 1 đáp án đúng',
                            questionType: 'multiple_choice',
                            difficulty: 'hard',
                            explanation: 'Sẽ bị validator loại bỏ.',
                            options: [
                                { optionText: 'A', isCorrect: true },
                                { optionText: 'B', isCorrect: false },
                                { optionText: 'C', isCorrect: false },
                                { optionText: 'D', isCorrect: false },
                            ],
                        },
                    ],
                }),
            };
        }

        // Lượt bù phải yêu cầu đúng 1 câu mức hard và chứa danh sách câu đã sinh để tránh trùng
        assert.ok(prompt.includes('1 câu mức Khó (hard)'), 'Top-up prompt must request remaining hard difficulty');
        assert.ok(prompt.includes('Dạng chuẩn 1NF yêu cầu điều gì?'), 'Top-up prompt must include existing stems');
        return {
            text: JSON.stringify({
                questions: [
                    {
                        questionText: 'Dạng chuẩn 3NF loại bỏ loại phụ thuộc nào?',
                        questionType: 'single_choice',
                        difficulty: 'hard',
                        explanation: '3NF loại bỏ phụ thuộc bắc cầu.',
                        options: [
                            { optionText: 'Phụ thuộc bắc cầu', isCorrect: true },
                            { optionText: 'Phụ thuộc phản xạ', isCorrect: false },
                            { optionText: 'Khóa ứng viên', isCorrect: false },
                            { optionText: 'Toàn vẹn thực thể', isCorrect: false },
                        ],
                    },
                ],
            }),
        };
    };

    const result = await generateQuestionsWithAI(input, { callGeminiFn: mockCallGemini });
    assert.equal(callCount, 2, 'Should trigger exactly 1 top-up pass');
    assert.equal(result.questions.length, 3, 'Should return exact requested count after top-up');
    assert.equal(result.warning, undefined, 'No shortage warning when top-up fills exact count');
});

test('Đợt 1: detectContentLanguage nhận diện chuẩn tài liệu song ngữ Anh–Việt và tên/mã học phần Tiếng Anh', () => {
    // 1. Mã học phần / tên học phần Tiếng Anh kể cả khi topic CLO viết bằng tiếng Việt
    assert.equal(detectContentLanguage({
        courseCode: 'ENG201',
        courseName: 'Tiếng Anh chuyên ngành CNTT',
        topic: 'CLO1: Đọc hiểu văn bản và từ vựng học thuật',
        content: 'Tài liệu ôn tập học phần. Read the passage carefully.',
    }), 'en');

    // 2. Tài liệu song ngữ (bài đọc/ngữ pháp tiếng Anh có chú thích tiếng Việt) KHÔNG có tên môn tiếng Anh
    const bilingualEnglishMaterial = `
        Hướng dẫn ôn tập: Đọc kỹ đoạn văn và nắm cấu trúc ngữ pháp dưới đây.
        Passage: In recent decades, renewable energy technologies have transformed how nations generate electricity.
        Although fossil fuels were once the primary source of industrial power, solar and wind installations have become significantly more cost-effective.
        Present Perfect is used when an action started in the past and continues to the present.
        Lưu ý: Phân biệt với thì quá khứ đơn khi có mốc thời gian cụ thể.
        Choose the correct answer based on the information provided above.
    `;
    assert.equal(detectContentLanguage({
        topic: 'CLO2: Vận dụng ngữ pháp và đọc hiểu',
        content: bilingualEnglishMaterial,
    }), 'en');

    // 3. Tài liệu CNTT tiếng Việt có xen thuật ngữ tiếng Anh phải vẫn là tiếng Việt
    const vietnameseTechMaterial = `
        Trong kiến trúc microservices, mỗi dịch vụ triển khai độc lập bằng Docker container và giao tiếp qua RESTful API hoặc message queue như Kafka.
        Thuật toán QuickSort có độ phức tạp trung bình O(n log n), còn cơ sở dữ liệu quan hệ sử dụng chuẩn hóa 3NF để tránh dư thừa dữ liệu.
    `;
    assert.equal(detectContentLanguage({
        courseCode: 'SE301',
        courseName: 'Kiến trúc Phần mềm',
        topic: 'CLO1: Thiết kế hệ thống',
        content: vietnameseTechMaterial,
    }), 'vi');
});

test('Đợt 1: validateGeneratedQuestions chặn rò rỉ tiếng Việt ở đề tiếng Anh, chặn đáp án trùng lặp và đáp án "Tất cả đều đúng"', () => {
    assert.equal(hasVietnameseDiacritics('Which sentence is correct?'), false);
    assert.equal(hasVietnameseDiacritics('Câu nào sau đây đúng?'), true);
    assert.equal(isForbiddenLazyOption('Tất cả các đáp án trên'), true);
    assert.equal(isForbiddenLazyOption('Cả A và B đều đúng.'), true);
    assert.equal(isForbiddenLazyOption('All of the above'), true);
    assert.equal(isForbiddenLazyOption('A distributed database'), false);

    const rawMixed = [
        // 1. Rò rỉ tiếng Việt trong đề tiếng Anh -> bị loại
        {
            questionText: 'What is the Present Perfect tense? (Thì hiện tại hoàn thành)',
            questionType: 'single_choice',
            difficulty: 'easy',
            explanation: 'Dùng have/has + V3.',
            options: [
                { optionText: 'have/has + V3', isCorrect: true },
                { optionText: 'had + V3', isCorrect: false },
                { optionText: 'will + V', isCorrect: false },
                { optionText: 'was + V-ing', isCorrect: false },
            ],
        },
        // 2. Có 2 đáp án trùng nội dung trong cùng 1 câu -> bị loại
        {
            questionText: 'Which auxiliary verb is used with singular third-person subjects in Present Perfect?',
            questionType: 'single_choice',
            difficulty: 'easy',
            explanation: 'Third-person singular subjects use "has".',
            options: [
                { optionText: 'has', isCorrect: true },
                { optionText: 'has', isCorrect: false },
                { optionText: 'have', isCorrect: false },
                { optionText: 'had', isCorrect: false },
            ],
        },
        // 3. Có phương án "All of the above" -> bị loại
        {
            questionText: 'Which of the following is a renewable energy source?',
            questionType: 'single_choice',
            difficulty: 'easy',
            explanation: 'Solar energy is renewable.',
            options: [
                { optionText: 'Solar power', isCorrect: true },
                { optionText: 'Coal', isCorrect: false },
                { optionText: 'Natural gas', isCorrect: false },
                { optionText: 'All of the above', isCorrect: false },
            ],
        },
        // 4. Câu tiếng Anh thuần, chuẩn học thuật -> giữ lại
        {
            questionText: 'Which sentence correctly uses the Present Perfect tense?',
            questionType: 'single_choice',
            difficulty: 'easy',
            explanation: 'Present Perfect combines "has" with the past participle "worked".',
            options: [
                { optionText: 'She has worked here since 2020.', isCorrect: true },
                { optionText: 'She worked here since 2020.', isCorrect: false },
                { optionText: 'She is working here since 2020.', isCorrect: false },
                { optionText: 'She will work here since 2020.', isCorrect: false },
            ],
        },
    ];

    const validated = validateGeneratedQuestions(rawMixed, 4, { language: 'en' });
    assert.equal(validated.length, 1);
    assert.equal(validated[0].questionText, 'Which sentence correctly uses the Present Perfect tense?');
});

test('Đợt 1: buildDefaultMixedDistribution không bao giờ lệch tổng ở count = 1, 2 và buildSystemInstruction tách bảo vệ prompt injection', () => {
    for (const count of [1, 2, 3, 5, 8, 10]) {
        const dist = buildDefaultMixedDistribution(count);
        assert.equal(dist.easy + dist.medium + dist.hard, count, `Sum must equal ${count}`);
    }
    const enSys = buildSystemInstruction('en');
    assert.ok(enSys.includes('<source_material>'));
    assert.ok(enSys.includes('ABSOLUTE LANGUAGE PURITY'));
    const viSys = buildSystemInstruction('vi');
    assert.ok(viSys.includes('<source_material>'));
});

test('Đợt 2: verifyQuestionGrounding phân biệt rõ câu bám sát tài liệu (verified) và câu ảo giác ngoài nguồn (unverified)', () => {
    const { verifyQuestionGrounding } = require('../../src/infrastructure/ai/groundingVerifier');
    const source = `
        Hệ quản trị cơ sở dữ liệu quan hệ sử dụng chuẩn hóa 3NF để loại bỏ phụ thuộc bắc cầu giữa các thuộc tính không khóa.
        Giao dịch ACID đảm bảo 4 tính chất: tính nguyên tử, tính nhất quán, tính cô lập và tính bền vững.
    `;
    const checked = verifyQuestionGrounding([
        {
            questionText: 'Chuẩn hóa 3NF trong cơ sở dữ liệu quan hệ giúp loại bỏ điều gì?',
            citation: 'Hệ quản trị cơ sở dữ liệu quan hệ sử dụng chuẩn hóa 3NF để loại bỏ phụ thuộc bắc cầu giữa các thuộc tính không khóa.',
            options: [{ optionText: 'Phụ thuộc bắc cầu', isCorrect: true }],
        },
        {
            questionText: 'Nhiệt độ bề mặt của sao Hỏa vào mùa đông là bao nhiêu độ C?',
            citation: 'Sao Hỏa có nhiệt độ trung bình âm 60 độ C với khí quyển chủ yếu là CO2.',
            options: [{ optionText: '-60 độ C', isCorrect: true }],
        },
    ], source);

    assert.equal(checked[0].grounding.status, 'verified');
    assert.equal(checked[0].grounding.exactCitationMatch, true);
    assert.ok(checked[0].grounding.score >= 0.85);

    assert.equal(checked[1].grounding.status, 'unverified');
    assert.equal(checked[1].grounding.exactCitationMatch, false);
    assert.ok(checked[1].grounding.score < 0.22);
});

test('Đợt 2: createConcurrencyGuard giới hạn luồng đồng thời, xếp hàng mượt, hủy qua AbortSignal và trả 503 khi quá tải', async () => {
    const { createConcurrencyGuard } = require('../../src/infrastructure/ai/aiConcurrencyGuard');
    const guard = createConcurrencyGuard({ maxConcurrent: 2, queueTimeoutMs: 120 });

    let activePeak = 0;
    let currentActive = 0;
    const hold = (ms) => guard.run(async () => {
        currentActive += 1;
        activePeak = Math.max(activePeak, currentActive);
        await new Promise((r) => setTimeout(r, ms));
        currentActive -= 1;
        return 'ok';
    });

    // 1. 3 tác vụ cùng lúc với maxConcurrent=2 -> chạy mượt, peak không vượt quá 2
    const results = await Promise.all([hold(40), hold(40), hold(20)]);
    assert.deepEqual(results, ['ok', 'ok', 'ok']);
    assert.equal(activePeak, 2);
    assert.equal(guard.getStats().active, 0);

    // 2. Quá thời gian chờ hàng đợi -> ném 503 AI_CONCURRENCY_BUSY
    const blockers = [hold(220), hold(220)];
    await assert.rejects(
        () => guard.run(async () => 'late', { queueTimeoutMs: 60 }),
        (err) => err.statusCode === 503 && err.code === 'AI_CONCURRENCY_BUSY'
    );

    // 3. Hủy yêu cầu đang chờ bằng AbortSignal -> dừng ngay với 499 CLIENT_ABORTED
    const ac = new AbortController();
    const pendingAbort = guard.run(async () => 'aborted', { signal: ac.signal, queueTimeoutMs: 500 });
    ac.abort();
    await assert.rejects(
        () => pendingAbort,
        (err) => err.statusCode === 499 && err.code === 'CLIENT_ABORTED'
    );

    await Promise.all(blockers);
    assert.equal(guard.getStats().active, 0);
    assert.equal(guard.getStats().queued, 0);
});

test('Regression: Khóa chặt độ khó (100% easy) ở prompt CLO, responseSchema enum và validator top-up', async () => {
    const clo = { id: 10, code: 'CLO2', description: 'Thiết kế cơ sở dữ liệu quan hệ chuẩn hóa', bloom_level: 'apply' };
    const promptEasy = buildContextualPrompt({
        questionCount: 4,
        difficulty: 'easy',
        clos: [clo],
        topic: 'Cơ sở dữ liệu',
        content: 'Dư thừa dữ liệu xảy ra khi cùng một thông tin được lưu trữ lặp lại ở nhiều bảng khác nhau gây dị thường cập nhật.',
    });

    assert.match(promptEasy, /100% Dễ \(easy\)/i);
    assert.match(promptEasy, /TUYỆT ĐỐI KHÔNG sinh bất kỳ câu hỏi nào có độ khó "medium" hay "hard"/i);
    assert.doesNotMatch(promptEasy, /phải có đủ các câu hỏi mức Dễ \(easy\), Trung bình \(medium\) và Khó \(hard\)/i);

    const mockType = { OBJECT: 'OBJECT', ARRAY: 'ARRAY', STRING: 'STRING', BOOLEAN: 'BOOLEAN' };
    const lockedSchema = buildQuestionResponseSchema(mockType, {
        difficulty: 'easy',
        questionType: 'single_choice',
    });
    assert.deepEqual(lockedSchema.properties.questions.items.properties.difficulty.enum, ['easy']);
    assert.deepEqual(lockedSchema.properties.questions.items.properties.questionType.enum, ['single_choice']);

    const partialMixedSchema = buildQuestionResponseSchema(mockType, {
        difficulty: 'mixed',
        distribution: { easy: 3, medium: 0, hard: 2 },
    });
    assert.deepEqual(partialMixedSchema.properties.questions.items.properties.difficulty.enum, ['easy', 'hard']);

    let callIdx = 0;
    const mockCallGemini = async () => {
        callIdx += 1;
        if (callIdx === 1) {
            return {
                text: JSON.stringify({
                    questions: [
                        {
                            questionText: 'Khóa chính trong bảng quan hệ dùng để làm gì?',
                            questionType: 'single_choice',
                            difficulty: 'easy',
                            explanation: 'Khóa chính xác định duy nhất mỗi bản ghi trong bảng.',
                            citation: 'Khóa chính xác định duy nhất mỗi bản ghi.',
                            options: [
                                { optionText: 'Định danh duy nhất mỗi bản ghi', isCorrect: true },
                                { optionText: 'Sắp xếp thứ tự cột tự động', isCorrect: false },
                                { optionText: 'Nén dung lượng tệp dữ liệu', isCorrect: false },
                                { optionText: 'Mã hóa mật khẩu người dùng', isCorrect: false },
                            ],
                        },
                        {
                            questionText: 'Câu lệch độ khó phải bị lọc bỏ ngay',
                            questionType: 'single_choice',
                            difficulty: 'hard',
                            explanation: 'Câu hỏi mức khó không khớp yêu cầu 100% dễ.',
                            citation: 'Khóa chính xác định duy nhất mỗi bản ghi.',
                            options: [
                                { optionText: 'Phương án 1', isCorrect: true },
                                { optionText: 'Phương án 2', isCorrect: false },
                                { optionText: 'Phương án 3', isCorrect: false },
                                { optionText: 'Phương án 4', isCorrect: false },
                            ],
                        },
                    ],
                }),
            };
        }
        return {
            text: JSON.stringify({
                questions: [
                    {
                        questionText: 'Dư thừa dữ liệu là hiện tượng gì trong cơ sở dữ liệu?',
                        questionType: 'single_choice',
                        difficulty: 'easy',
                        explanation: 'Dư thừa dữ liệu là việc lưu trữ lặp lại cùng một dữ liệu ở nhiều nơi.',
                        citation: 'Dư thừa dữ liệu xảy ra khi cùng một thông tin được lưu trữ lặp lại.',
                        options: [
                            { optionText: 'Lưu trữ lặp lại cùng một thông tin ở nhiều nơi', isCorrect: true },
                            { optionText: 'Xóa toàn bộ bảng dữ liệu cũ', isCorrect: false },
                            { optionText: 'Tạo chỉ mục cho cột khóa ngoại', isCorrect: false },
                            { optionText: 'Phân quyền truy cập cho quản trị viên', isCorrect: false },
                        ],
                    },
                ],
            }),
        };
    };

    const result = await generateQuestionsWithAI({
        questionCount: 2,
        difficulty: 'easy',
        questionType: 'single_choice',
        clos: [clo],
        content: 'Khóa chính xác định duy nhất mỗi bản ghi trong bảng. Dư thừa dữ liệu xảy ra khi cùng một thông tin được lưu trữ lặp lại ở nhiều bảng khác nhau gây dị thường cập nhật.',
    }, { callGeminiFn: mockCallGemini, bypassConcurrencyGuard: true });

    assert.equal(callIdx, 2, 'Phải lọc câu hard và bù thêm đúng 1 câu easy');
    assert.equal(result.questions.length, 2);
    assert.ok(result.questions.every((q) => q.difficulty === 'easy'), '100% câu hỏi trả về phải ở mức easy');
});

test('Regression: sanitizeAcademicExplanation làm sạch triệt để Tài liệu định nghĩa, Theo chương 5 và Trong phần..., tài liệu nêu rõ', () => {
    assert.equal(
        sanitizeAcademicExplanation('Tài liệu định nghĩa dư thừa dữ liệu là sự lặp lại dữ liệu ở nhiều nơi.'),
        'Dư thừa dữ liệu là sự lặp lại dữ liệu ở nhiều nơi.'
    );
    assert.equal(
        sanitizeAcademicExplanation('Theo chương 5, khóa ngoại đảm bảo tính toàn vẹn tham chiếu giữa các bảng.'),
        'Khóa ngoại đảm bảo tính toàn vẹn tham chiếu giữa các bảng.'
    );
    assert.equal(
        sanitizeAcademicExplanation('Trong phần phân tích ràng buộc toàn vẹn của ứng dụng quản lý đăng ký chuyên đề, tài liệu nêu rõ mỗi ngành học tối đa là 8 chuyên đề.'),
        'Mỗi ngành học tối đa là 8 chuyên đề.'
    );
    assert.equal(
        sanitizeAcademicExplanation('Khóa chính không được chứa giá trị NULL. Tài liệu định nghĩa khóa chính dùng để định danh duy nhất bản ghi.'),
        'Khóa chính không được chứa giá trị NULL. Khóa chính dùng để định danh duy nhất bản ghi.'
    );
    assert.equal(
        sanitizeAcademicQuestion('Theo chương 5, ràng buộc toàn vẹn nào áp dụng cho khóa ngoại?'),
        'Ràng buộc toàn vẹn nào áp dụng cho khóa ngoại?'
    );
});

test('Bảng biểu & Chống bảng/hình ma: bảo toàn bảng Markdown qua pipeline và tự động loại bỏ câu tham chiếu bảng/hình không tồn tại', async () => {
    const { hasMarkdownTable, hasOrphanVisualReference } = require('../../src/infrastructure/ai/aiQuestionValidator');
    const { normalizeInput } = require('../../src/infrastructure/ai/aiQuestionService');

    const mdTable = '| Thuật toán | Độ phức tạp TB | Ổn định |\n| --- | --- | --- |\n| QuickSort | $O(n \\log n)$ | Không |\n| MergeSort | $O(n \\log n)$ | Có |';
    const normalized = normalizeInput({
        content: `So sánh thuật toán sắp xếp:\n\n${mdTable}\n\nMergeSort đảm bảo độ ổn định khi sắp xếp dữ liệu.`,
        questionCount: 2,
    });
    assert.ok(hasMarkdownTable(normalized.content), 'normalizeInput phải giữ nguyên dấu xuống dòng của bảng Markdown');

    const orphanTableQ = {
        questionText: 'Dựa vào bảng sau, thuật toán nào có tính ổn định cao hơn?',
        questionType: 'single_choice',
        difficulty: 'medium',
        options: [
            { optionText: 'MergeSort', isCorrect: true },
            { optionText: 'QuickSort', isCorrect: false },
            { optionText: 'HeapSort', isCorrect: false },
            { optionText: 'SelectionSort', isCorrect: false },
        ],
        explanation: 'MergeSort giữ nguyên thứ tự các phần tử bằng nhau.',
    };
    const orphanFigureQ = {
        questionText: 'Quan sát Hình 2.1, tầng nào đảm nhiệm xử lý nghiệp vụ chính?',
        questionType: 'single_choice',
        difficulty: 'easy',
        options: [
            { optionText: 'Tầng nghiệp vụ', isCorrect: true },
            { optionText: 'Tầng trình bày', isCorrect: false },
            { optionText: 'Tầng dữ liệu', isCorrect: false },
            { optionText: 'Tầng vật lý', isCorrect: false },
        ],
        explanation: 'Tầng nghiệp vụ xử lý logic chính.',
    };
    const validEmbeddedTableQ = {
        ...orphanTableQ,
        questionText: `Cho bảng so sánh các thuật toán sắp xếp sau:\n\n${mdTable}\n\nThuật toán nào vừa có độ phức tạp trung bình $O(n \\log n)$ vừa ổn định?`,
    };
    const validSvgFigureQ = {
        ...orphanFigureQ,
        svgDiagram: '<svg viewBox="0 0 300 180"><rect x="10" y="10" width="280" height="40" /></svg>',
    };

    assert.equal(hasOrphanVisualReference(orphanTableQ), true, 'Phải chặn câu tham chiếu bảng ma');
    assert.equal(hasOrphanVisualReference(orphanFigureQ), true, 'Phải chặn câu tham chiếu hình ma');
    assert.equal(hasOrphanVisualReference(validEmbeddedTableQ), false, 'Câu nhúng trực tiếp bảng Markdown là hợp lệ');
    assert.equal(hasOrphanVisualReference(validSvgFigureQ), false, 'Câu có svgDiagram đi kèm là hợp lệ');

    const validated = validateGeneratedQuestions([orphanTableQ, orphanFigureQ, validEmbeddedTableQ, validSvgFigureQ], 4);
    assert.equal(validated.length, 2, 'Phải loại bỏ 2 câu ma và giữ lại 2 câu hợp lệ');
    assert.ok(hasMarkdownTable(validated[0].questionText), 'Bảng Markdown phải giữ nguyên cấu trúc nhiều dòng');

    // Khi AI trả về 1 câu hợp lệ + 1 câu bảng ma -> tự động kích hoạt top-up bù đủ 2 câu hợp lệ
    let calls = 0;
    const result = await generateQuestionsWithAI({
        questionCount: 2,
        difficulty: 'medium',
        questionType: 'single_choice',
        content: `So sánh các thuật toán sắp xếp:\n\n${mdTable}\n\nQuickSort có độ phức tạp trường hợp xấu nhất là $O(n^2)$ còn MergeSort luôn là $O(n \\log n)$ và ổn định.`,
    }, {
        bypassConcurrencyGuard: true,
        callGeminiFn: async () => {
            calls += 1;
            if (calls === 1) {
                return { text: JSON.stringify({ questions: [validEmbeddedTableQ, orphanTableQ] }) };
            }
            return {
                text: JSON.stringify({
                    questions: [{
                        questionText: 'Độ phức tạp thời gian trong trường hợp xấu nhất của thuật toán QuickSort là bao nhiêu?',
                        questionType: 'single_choice',
                        difficulty: 'medium',
                        citation: 'QuickSort có độ phức tạp trường hợp xấu nhất là $O(n^2)$.',
                        options: [
                            { optionText: '$O(n^2)$', isCorrect: true },
                            { optionText: '$O(n)$', isCorrect: false },
                            { optionText: '$O(\\log n)$', isCorrect: false },
                            { optionText: '$O(1)$', isCorrect: false },
                        ],
                        explanation: 'QuickSort đạt $O(n^2)$ khi chốt chia mảng mất cân đối liên tiếp.',
                    }],
                }),
            };
        },
    });
    assert.equal(calls, 2, 'Phải tự động chạy top-up để bù câu bảng ma bị loại');
    assert.equal(result.questions.length, 2);
});

test('Định dạng mã nguồn: tự động bọc đoạn hàm C viết dồn 1 dòng vào khối ```c có thụt lề và bảo toàn thụt lề trong code block', () => {
    const { autoFenceInlineCodeBlocks } = require('../../src/infrastructure/ai/aiQuestionValidator');

    const rawInline = 'Xét hàm đệ quy tính tổng các chữ số của một số nguyên không âm n: int tongChuSo(int n) { if (n < 10) return n; return (n % 10) + tongChuSo(n / 10); }. Khi gọi hàm tongChuSo(2026), kết quả trả về là bao nhiêu?';
    const validated = validateGeneratedQuestions([{
        questionText: rawInline,
        questionType: 'single_choice',
        difficulty: 'medium',
        options: [
            { optionText: '10', isCorrect: true },
            { optionText: '8', isCorrect: false },
            { optionText: '12', isCorrect: false },
            { optionText: '6', isCorrect: false },
        ],
        explanation: '2 + 0 + 2 + 6 = 10.',
    }], 1);

    const formatted = validated[0].questionText;
    assert.ok(formatted.includes('```c\nint tongChuSo(int n) {\n    if (n < 10) return n;\n    return (n % 10) + tongChuSo(n / 10);\n}\n```'), `Formatted output was:\n${formatted}`);
    assert.ok(formatted.includes('Khi gọi hàm tongChuSo(2026)'));
    assert.ok(!formatted.includes('```.\n'), 'Không để sót dấu chấm thừa ngay sau khối code');

    // Bảo toàn nguyên vẹn thụt lề 4 khoảng trắng khi AI đã chủ động trả về code block
    const alreadyFenced = 'Cho đoạn mã sau:\n\n```c\nfor (int i = 0; i < 3; i++) {\n    printf("%d", i);\n}\n```\n\nKết quả in ra là gì?';
    const validatedFenced = validateGeneratedQuestions([{
        questionText: alreadyFenced,
        questionType: 'single_choice',
        difficulty: 'easy',
        options: [
            { optionText: '012', isCorrect: true },
            { optionText: '123', isCorrect: false },
            { optionText: '0123', isCorrect: false },
            { optionText: '01', isCorrect: false },
        ],
        explanation: 'In 0, 1, 2.',
    }], 1);
    assert.ok(validatedFenced[0].questionText.includes('\n    printf("%d", i);\n'), 'Phải giữ nguyên thụt lề 4 dấu cách trong code block');

    // Không can thiệp vào công thức LaTeX chứa dấu ngoặc nhọn và dấu chấm phẩy
    const latexQ = 'Cho tập hợp $A = \\{x \\in \\mathbb{Z} ; x > 0\\}$, số nhỏ nhất thuộc $A$ là?';
    assert.equal(autoFenceInlineCodeBlocks(latexQ), latexQ);
});





