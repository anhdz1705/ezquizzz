const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    buildQuestionGenerationPrompt,
    buildContextualPrompt,
    generateQuestionsWithAI,
    DEFAULT_MAX_CONTENT_LENGTH,
} = require('../../src/infrastructure/ai/aiQuestionService');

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
    assert.ok(prompt.includes('Độ khó: medium'), 'Contains difficulty');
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



