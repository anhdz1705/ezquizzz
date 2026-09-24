const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    jaccardSimilarity,
    detectDuplicates,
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
