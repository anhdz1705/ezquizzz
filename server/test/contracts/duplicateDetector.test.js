const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    jaccardSimilarity,
    detectDuplicates,
    loadExistingQuestions,
    DEFAULT_DUPLICATE_THRESHOLD,
    DEFAULT_SIMILAR_THRESHOLD,
} = require('../../src/infrastructure/ai/duplicateDetector');
const { tokenizeToSet } = require('../../src/infrastructure/ai/textUtils');

test('jaccardSimilarity tính toán chính xác trên các tập hợp tokens', () => {
    // 1. Hai tập trùng khớp 100%
    const setA = new Set(['co', 'so', 'du', 'lieu', 'quan', 'he']);
    assert.equal(jaccardSimilarity(setA, setA), 1.0);

    // 2. Hai tập hoàn toàn tách biệt
    const setB = new Set(['react', 'vue', 'angular']);
    assert.equal(jaccardSimilarity(setA, setB), 0.0);

    // 3. Hai tập giao nhau một phần:
    // setC = { 'sql', 'select', 'where' } (3 từ)
    // setD = { 'sql', 'select', 'join', 'group' } (4 từ)
    // Intersection = { 'sql', 'select' } (2 từ)
    // Union = { 'sql', 'select', 'where', 'join', 'group' } (5 từ)
    // Jaccard = 2 / 5 = 0.4
    const setC = new Set(['sql', 'select', 'where']);
    const setD = new Set(['sql', 'select', 'join', 'group']);
    assert.equal(jaccardSimilarity(setC, setD), 0.4);

    // 4. Kiểm tra đối xứng: J(A, B) === J(B, A)
    assert.equal(jaccardSimilarity(setD, setC), 0.4);
});

test('jaccardSimilarity xử lý an toàn các giá trị rỗng hoặc không hợp lệ', () => {
    const validSet = new Set(['test']);

    assert.equal(jaccardSimilarity(new Set(), validSet), 0);
    assert.equal(jaccardSimilarity(validSet, new Set()), 0);
    assert.equal(jaccardSimilarity(null, validSet), 0);
    assert.equal(jaccardSimilarity(undefined, validSet), 0);
    assert.equal(jaccardSimilarity(validSet, null), 0);
    assert.equal(jaccardSimilarity({}, validSet), 0);
});

test('detectDuplicates phân loại chính xác câu hỏi mới (status = new)', () => {
    const existing = [
        {
            id: 101,
            content: 'Giao thức HTTP hoạt động ở tầng nào trong mô hình OSI?',
            normalizedTokens: tokenizeToSet('Giao thức HTTP hoạt động ở tầng nào trong mô hình OSI?'),
        },
    ];

    const aiQuestions = [
        {
            tempId: 'ai-1',
            questionText: 'Thuật toán sắp xếp QuickSort có độ phức tạp trung bình là bao nhiêu?',
        },
    ];

    const tagged = detectDuplicates(aiQuestions, existing);

    assert.equal(tagged.length, 1);
    assert.equal(tagged[0].similarity.status, 'new');
    assert.ok(tagged[0].similarity.score < DEFAULT_SIMILAR_THRESHOLD);
});

test('detectDuplicates phát hiện câu hỏi trùng lặp cao (status = duplicate, score >= 0.85)', () => {
    const existing = [
        {
            id: 102,
            content: 'Khóa chính trong bảng cơ sở dữ liệu quan hệ dùng để làm gì?',
            normalizedTokens: tokenizeToSet('Khóa chính trong bảng cơ sở dữ liệu quan hệ dùng để làm gì?'),
        },
    ];

    const aiQuestions = [
        {
            tempId: 'ai-2',
            // Câu hỏi chỉ khác từ chức năng/mạo từ, tập từ khóa hoàn toàn trùng khớp (100% >= 0.85)
            questionText: 'Khóa chính của các bảng cơ sở dữ liệu quan hệ dùng để làm gì?',
        },
    ];

    const tagged = detectDuplicates(aiQuestions, existing);

    assert.equal(tagged.length, 1);
    assert.equal(tagged[0].similarity.status, 'duplicate');
    assert.ok(tagged[0].similarity.score >= DEFAULT_DUPLICATE_THRESHOLD);
    assert.equal(tagged[0].similarity.matchedQuestionId, 102);
    assert.ok(tagged[0].similarity.matchedContent.includes('Khóa chính'));
});

test('detectDuplicates phát hiện câu hỏi tương tự (status = similar, 0.60 <= score < 0.85)', () => {
    const existing = [
        {
            id: 103,
            content: 'Lệnh SQL nào dùng để lọc các nhóm bản ghi sau khi thực hiện GROUP BY?',
            normalizedTokens: tokenizeToSet('Lệnh SQL nào dùng để lọc các nhóm bản ghi sau khi thực hiện GROUP BY?'),
        },
    ];

    const aiQuestions = [
        {
            tempId: 'ai-3',
            // Câu hỏi có 5 từ khóa chung trên tổng số 7 từ (score ≈ 0.71)
            questionText: 'Lệnh SQL nào dùng để lọc điều kiện cho các nhóm bản ghi GROUP BY?',
        },
    ];

    const tagged = detectDuplicates(aiQuestions, existing);

    assert.equal(tagged.length, 1);
    assert.equal(tagged[0].similarity.status, 'similar');
    assert.ok(tagged[0].similarity.score >= DEFAULT_SIMILAR_THRESHOLD && tagged[0].similarity.score < DEFAULT_DUPLICATE_THRESHOLD);
    assert.equal(tagged[0].similarity.matchedQuestionId, 103);
});

test('detectDuplicates phát hiện trùng lặp giữa các câu trong cùng một đợt sinh (in-batch duplicate)', () => {
    const existing = []; // Ngân hàng trống

    const aiQuestions = [
        {
            tempId: 'ai-1',
            questionText: 'Mô hình MVC gồm những thành phần cơ bản nào?',
        },
        {
            tempId: 'ai-2',
            // Câu hỏi thứ 2 trong cùng batch chỉ khác từ nối, tập tokens giống 100%
            questionText: 'Mô hình MVC gồm các thành phần cơ bản nào?',
        },
    ];

    const tagged = detectDuplicates(aiQuestions, existing);

    assert.equal(tagged.length, 2);
    assert.equal(tagged[0].similarity.status, 'new');
    assert.equal(tagged[1].similarity.status, 'duplicate');
    assert.equal(tagged[1].similarity.matchSource, 'batch');
});

test('detectDuplicates xử lý an toàn khi ngân hàng rỗng hoặc đầu vào rỗng', () => {
    assert.deepEqual(detectDuplicates([]), []);
    assert.deepEqual(detectDuplicates(null), []);

    const single = [{ tempId: 'ai-single', questionText: 'Một câu hỏi bất kỳ' }];
    const tagged = detectDuplicates(single, []);

    assert.equal(tagged.length, 1);
    assert.equal(tagged[0].similarity.status, 'new');
    assert.equal(tagged[0].similarity.score, 0);
    assert.equal(tagged[0].similarity.matchedQuestionId, null);
});

test('loadExistingQuestions khi có courseId quét toàn bộ câu hỏi của học phần (mọi giảng viên) và loại bỏ câu đã bị từ chối', async () => {
    const captured = [];
    const mockConn = {
        query: async (sql, params) => {
            captured.push({ sql, params });
            if (sql.includes('FROM question_options')) {
                return [[
                    { question_id: 501, option_text: 'Phụ thuộc bắc cầu', is_correct: true },
                    { question_id: 501, option_text: 'Phụ thuộc bộ phận', is_correct: false },
                ]];
            }
            return [[
                {
                    id: 501,
                    content: 'Dạng chuẩn 3NF loại bỏ loại phụ thuộc nào trong cơ sở dữ liệu quan hệ?',
                    topic: 'CLO3',
                    difficulty: 'medium',
                    course_id: 12,
                },
            ]];
        },
    };

    const existing = await loadExistingQuestions(7, { courseId: 12, categoryId: 3 }, mockConn);
    assert.equal(captured.length, 2, 'Phải tải câu hỏi và tải kèm đáp án từ question_options');
    assert.ok(captured[0].sql.includes('course_id = ?'), 'Phải lọc theo course_id');
    assert.ok(!captured[0].sql.includes('created_by = ?'), 'Không giới hạn theo một giảng viên khi quét theo học phần');
    assert.ok(!captured[0].sql.includes('category_id = ?'), 'Không giới hạn theo category_id khi đã có học phần');
    assert.ok(captured[0].sql.includes("<> 'rejected'"), 'Loại bỏ các câu hỏi đã bị từ chối khỏi tập so trùng');
    assert.deepEqual(captured[0].params, [12]);
    assert.ok(captured[1].sql.includes('FROM question_options'), 'Phải nạp phương án đáp án để so trùng đáp án');
    assert.deepEqual(captured[1].params, [501]);

    assert.equal(existing.length, 1);
    assert.equal(existing[0].courseId, 12);
    assert.ok(existing[0].normalizedTokens.size > 0);

    // So trùng với câu AI sinh ra trùng ý câu của giảng viên khác trong cùng học phần
    const tagged = detectDuplicates(
        [{ tempId: 'ai-c1', questionText: 'Dạng chuẩn 3NF loại bỏ loại phụ thuộc nào trong bảng cơ sở dữ liệu quan hệ?' }],
        existing
    );
    assert.equal(tagged[0].similarity.status, 'duplicate');
    assert.equal(tagged[0].similarity.matchedQuestionId, 501);
    assert.equal(tagged[0].similarity.matchSource, 'bank');
});

test('loadExistingQuestions giữ tương thích ngược theo teacherId + categoryId khi không truyền courseId', async () => {
    const captured = [];
    const mockConn = {
        query: async (sql, params) => {
            captured.push({ sql, params });
            return [[]];
        },
    };

    await loadExistingQuestions(9, 4, mockConn);
    assert.equal(captured.length, 1);
    assert.ok(captured[0].sql.includes('created_by = ?'));
    assert.ok(captured[0].sql.includes('category_id = ?'));
    assert.deepEqual(captured[0].params, [9, 4]);
});

test('detectDuplicates bắt được 2 câu khác thân nhưng trùng đáp án đúng dài (vd: "The sun rises in the East.") và không báo trùng giả với đáp án ngắn', () => {
    const existing = [
        {
            id: 701,
            content: 'Which sentence expresses a general scientific truth in Present Simple?',
            options: [
                { option_text: 'The sun rises in the East.', is_correct: true },
                { option_text: 'The sun rose in the East yesterday.', is_correct: false },
                { option_text: 'The sun is rising in the East now.', is_correct: false },
                { option_text: 'The sun will rise tomorrow.', is_correct: false },
            ],
        },
        {
            id: 702,
            content: 'Giao thức phân giải tên miền sang địa chỉ IP là gì?',
            options: [
                { option_text: 'DNS', is_correct: true },
                { option_text: 'HTTP', is_correct: false },
                { option_text: 'FTP', is_correct: false },
                { option_text: 'SMTP', is_correct: false },
            ],
        },
    ];

    const tagged = detectDuplicates([
        // 1. Khác thân câu hỏi nhưng trùng hệt đáp án đúng "The sun rises in the East."
        {
            tempId: 'ai-ans-1',
            questionText: 'Select an example demonstrating an unchanging natural fact.',
            options: [
                { optionText: 'The sun rises in the East.', isCorrect: true },
                { optionText: 'She works at a hospital.', isCorrect: false },
                { optionText: 'They arrived late last night.', isCorrect: false },
                { optionText: 'He is reading a novel.', isCorrect: false },
            ],
        },
        // 2. Trùng cả đáp án đúng lẫn phần lớn phương án nhiễu -> nâng thành duplicate
        {
            tempId: 'ai-ans-2',
            questionText: 'Pick the sentence describing a universal fact.',
            options: [
                { optionText: 'The sun rises in the East.', isCorrect: true },
                { optionText: 'The sun rose in the East yesterday.', isCorrect: false },
                { optionText: 'The sun is rising in the East now.', isCorrect: false },
                { optionText: 'The sun will rise tomorrow.', isCorrect: false },
            ],
        },
        // 3. Đáp án ngắn "DNS" cho 1 câu hỏi khác hẳn chủ đề -> KHÔNG được báo trùng giả
        {
            tempId: 'ai-short-ok',
            questionText: 'Dịch vụ nào lưu bản ghi MX và A record cho hệ thống quản trị máy chủ web?',
            options: [
                { optionText: 'DNS', isCorrect: true },
                { optionText: 'SSH', isCorrect: false },
                { optionText: 'IMAP', isCorrect: false },
                { optionText: 'ICMP', isCorrect: false },
            ],
        },
    ], existing);

    assert.equal(tagged[0].similarity.status, 'similar');
    assert.equal(tagged[0].similarity.matchType, 'answer');
    assert.equal(tagged[0].similarity.matchedQuestionId, 701);
    assert.ok(tagged[0].similarity.matchedAnswer.includes('The sun rises in the East'));

    assert.equal(tagged[1].similarity.status, 'duplicate');
    assert.equal(tagged[1].similarity.matchType, 'stem_and_answer');
    assert.equal(tagged[1].similarity.matchedQuestionId, 701);

    assert.equal(tagged[2].similarity.status, 'new');
});
