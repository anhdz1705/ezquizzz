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

    // Chạy với local fallback (không cần API key bên ngoài)
    const result = await generateQuestionsWithAI({
        topic: 'Kubernetes Pod và ReplicaSet',
        difficulty: 'medium',
        questionCount: 3,
        content: fullContent,
    });

    assert.ok(result.questions.length > 0, 'Questions must be generated');
    assert.ok(result.rag, 'RAG metadata must be present');
    assert.ok(result.rag.totalChunks >= 1, 'Total chunks must be >= 1');
    assert.ok(result.rag.selectedChunks >= 1, 'Selected chunks must be >= 1');

    // Các câu hỏi sinh ra có cấu trúc hợp lệ
    for (const q of result.questions) {
        assert.ok(q.questionText && q.questionText.length > 0);
        assert.equal(q.options.length, 4);
        assert.equal(q.options.filter((o) => o.isCorrect).length, 1);
    }
});

test('buildContextualPrompt và generateQuestionsWithAI hỗ trợ phân bổ ma trận độ khó (mixed)', async () => {
    const input = {
        questionCount: 6,
        difficulty: 'mixed',
        distribution: { easy: 2, medium: 3, hard: 1 },
        topic: 'Lập trình hướng đối tượng OOP',
        content: 'Tính kế thừa cho phép lớp con tái sử dụng thuộc tính. Tính đóng gói bảo vệ trạng thái nội bộ. Tính đa hình cho phép các đối tượng khác nhau phản ứng với cùng một thông điệp.',
    };

    const prompt = buildContextualPrompt(input);
    assert.ok(prompt.includes('Phân bổ ma trận độ khó (6 câu)'));
    assert.ok(prompt.includes('2 câu mức Dễ (easy)'));
    assert.ok(prompt.includes('3 câu mức Trung bình (medium)'));
    assert.ok(prompt.includes('1 câu mức Khó (hard)'));
    assert.ok(prompt.includes('CHỐNG TRÙNG LẶP NỘI DUNG'));

    const result = await generateQuestionsWithAI(input);
    assert.equal(result.questions.length, 6);
    const difficulties = result.questions.map((q) => q.difficulty);
    assert.equal(difficulties.filter((d) => d === 'easy').length, 2);
    assert.equal(difficulties.filter((d) => d === 'medium').length, 3);
    assert.equal(difficulties.filter((d) => d === 'hard').length, 1);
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

