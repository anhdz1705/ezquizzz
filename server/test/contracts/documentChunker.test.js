const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    countWords,
    chunkDocument,
    scoreChunks,
    selectTopChunks,
} = require('../../src/infrastructure/ai/documentChunker');

test('countWords đếm chính xác số từ trong chuỗi tiếng Việt và tiếng Anh', () => {
    assert.equal(countWords(''), 0);
    assert.equal(countWords(null), 0);
    assert.equal(countWords(undefined), 0);
    assert.equal(countWords('   \n\t  '), 0);
    assert.equal(countWords('Cơ sở dữ liệu'), 4);
    assert.equal(countWords('Node.js REST API with Express and MySQL'), 7);
});

test('chunkDocument trả về 1 chunk duy nhất khi văn bản ngắn hơn chunkSize (bypass mode)', () => {
    const shortText = 'Hệ quản trị cơ sở dữ liệu quan hệ tổ chức dữ liệu dưới dạng các bảng hai chiều.';
    const chunks = chunkDocument(shortText, { chunkSize: 50 });

    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].index, 0);
    assert.equal(chunks[0].text, shortText);
    assert.equal(chunks[0].wordCount, countWords(shortText));
    assert.equal(chunks[0].startPosition, 0);
});

test('chunkDocument phân tách văn bản dài thành nhiều chunk và có phần overlap', () => {
    // Tạo 4 đoạn văn bản, mỗi đoạn ~25 từ
    const p1 = 'Đoạn một bàn về khái niệm tổng quan của kiến trúc microservices và những ưu điểm trong khả năng mở rộng hệ thống phần mềm doanh nghiệp hiện đại.';
    const p2 = 'Đoạn hai tập trung vào việc quản trị dữ liệu phân tán với cơ chế eventual consistency và triển khai saga pattern để xử lý giao dịch phức tạp.';
    const p3 = 'Đoạn ba mô tả cách thức cấu hình API gateway nhằm điều phối lưu lượng mạng, chứng thực bảo mật và giới hạn tần suất gọi request client.';
    const p4 = 'Đoạn bốn tổng kết về chiến lược giám sát hệ thống với OpenTelemetry và tập trung nhật ký log phục vụ truy vết sự cố trong môi trường production.';

    const fullText = [p1, p2, p3, p4].join('\n\n');

    // chunkSize = 40 từ, overlap = 15 từ, minChunkSize = 10 từ
    const chunks = chunkDocument(fullText, { chunkSize: 40, overlapSize: 15, minChunkSize: 10 });

    assert.ok(chunks.length > 1, `Chunks count should be > 1, got ${chunks.length}`);

    // Kiểm tra cấu trúc metadata mỗi chunk
    chunks.forEach((chunk, i) => {
        assert.equal(chunk.index, i);
        assert.ok(chunk.wordCount > 0);
        assert.ok(typeof chunk.text === 'string' && chunk.text.length > 0);
        assert.ok(typeof chunk.startPosition === 'number');
    });

    // Chunk sau có chứa phần overlap từ chunk trước
    assert.ok(chunks[1].text.includes('Đoạn hai') || chunks[1].text.includes('khả năng mở rộng'));
});

test('chunkDocument xử lý an toàn giá trị rỗng hoặc không hợp lệ', () => {
    assert.deepEqual(chunkDocument(''), []);
    assert.deepEqual(chunkDocument(null), []);
    assert.deepEqual(chunkDocument(undefined), []);
    assert.deepEqual(chunkDocument('   '), []);
});

test('scoreChunks chấm điểm TF-IDF chính xác và ưu tiên chunk liên quan nhất đến topic', () => {
    const chunks = [
        { index: 0, text: 'HTML và CSS là các công nghệ nền tảng để xây dựng giao diện trang web hiện đại.' },
        { index: 1, text: 'Cơ sở dữ liệu quan hệ MySQL sử dụng câu lệnh SQL SELECT và JOIN để truy vấn dữ liệu từ nhiều bảng.' },
        { index: 2, text: 'Docker và Kubernetes hỗ trợ đóng gói ứng dụng container và tự động hóa quy trình triển khai máy chủ.' },
    ];

    const scored = scoreChunks(chunks, 'truy vấn SQL MySQL');

    assert.equal(scored.length, 3);
    // Chunk 1 phải có điểm số cao nhất vì chứa các từ khóa truy vấn, SQL, MySQL
    assert.equal(scored[0].index, 1);
    assert.ok(scored[0].score > scored[1].score);
    assert.ok(scored[0].score > scored[2].score);
});

test('scoreChunks giữ điểm 0 và bảo toàn thứ tự ban đầu khi query rỗng', () => {
    const chunks = [
        { index: 0, text: 'Nội dung một' },
        { index: 1, text: 'Nội dung hai' },
    ];

    const scored = scoreChunks(chunks, '');
    assert.equal(scored[0].score, 0);
    assert.equal(scored[1].score, 0);
    assert.equal(scored[0].index, 0);
    assert.equal(scored[1].index, 1);
});

test('selectTopChunks chọn đúng top-K chunks và sắp xếp lại theo thứ tự tự nhiên (index tăng dần)', () => {
    const scoredChunks = [
        { index: 2, text: 'Nội dung C liên quan nhất', score: 0.95 },
        { index: 0, text: 'Nội dung A liên quan nhì', score: 0.80 },
        { index: 1, text: 'Nội dung B ít liên quan', score: 0.10 },
        { index: 3, text: 'Nội dung D không liên quan', score: 0.00 },
    ];

    const top2 = selectTopChunks(scoredChunks, { maxChunks: 2, maxTotalLength: 5000 });

    assert.equal(top2.length, 2);
    // Được chọn là index 2 và index 0, sau đó sắp xếp lại theo index: 0 rồi đến 2
    assert.equal(top2[0].index, 0);
    assert.equal(top2[1].index, 2);
});

test('selectTopChunks khống chế tổng độ dài ngữ cảnh không vượt quá maxTotalLength', () => {
    const scoredChunks = [
        { index: 0, text: 'A'.repeat(500), score: 0.9 },
        { index: 1, text: 'B'.repeat(500), score: 0.8 },
        { index: 2, text: 'C'.repeat(500), score: 0.7 },
    ];

    const selected = selectTopChunks(scoredChunks, { maxChunks: 3, maxTotalLength: 800 });

    const totalChars = selected.reduce((sum, c) => sum + c.text.length, 0);
    assert.ok(totalChars <= 800, `Total characters should be <= 800, got ${totalChars}`);
});

test('selectTopChunks phân bổ đều (strided sampling) bao quát từ đầu, giữa đến cuối tài liệu dài khi query rỗng', () => {
    // Giả lập tài liệu 30 chunks (~50-100 trang) không có từ khóa đặc thù (score đều = 0)
    const chunks = Array.from({ length: 30 }, (_, i) => ({
        index: i,
        text: `Nội dung phần ${i + 1} của tài liệu giáo trình tổng quan`,
        score: 0,
    }));

    const selected = selectTopChunks(chunks, { maxChunks: 5, maxTotalLength: 20000, diversityOffset: 0 });

    assert.equal(selected.length, 5);
    // Phải bao quát từ đầu (chunk 0), giữa (các chunk ~6, 12, 18), và cuối (chunk ~24)
    assert.equal(selected[0].index, 0);
    assert.ok(selected[selected.length - 1].index >= 24, 'Last chunk should be near the end of the document');

    // Kiểm tra metadata phân đoạn
    assert.equal(selected[0].sectionIndex, 1);
    assert.equal(selected[0].totalSections, 5);
    assert.ok(selected[0].sectionLabel.includes('Đầu tài liệu'));
    assert.ok(selected[selected.length - 1].sectionLabel.includes('Cuối tài liệu'));
});

test('selectTopChunks với diversityOffset khác nhau chọn các chunk khác nhau (chống lặp lại khi sinh nhiều lần)', () => {
    const chunks = Array.from({ length: 20 }, (_, i) => ({
        index: i,
        text: `Đoạn ${i + 1} của bài học`,
        score: 0,
    }));

    // Lần 1: diversityOffset = 0
    const run1 = selectTopChunks(chunks, { maxChunks: 4, diversityOffset: 0 });
    // Lần 2: diversityOffset = 1
    const run2 = selectTopChunks(chunks, { maxChunks: 4, diversityOffset: 1 });

    const indices1 = run1.map((c) => c.index);
    const indices2 = run2.map((c) => c.index);

    // Hai lần tạo không được trùng hoàn toàn các index chunk
    assert.notDeepEqual(indices1, indices2);
    // Kiểm tra độ phân kỳ: không chunk nào trùng nhau nếu bước nhảy đủ lớn
    const overlap = indices1.filter((idx) => indices2.includes(idx));
    assert.equal(overlap.length, 0, 'Consecutive generations should pick non-overlapping chunks');
});

test('isMetadataOrToc và selectTopChunks tự động nhận diện và loại trừ các chunk Trang bìa / Mục lục / Thông tin xuất bản', () => {
    const { isMetadataOrToc } = require('../../src/infrastructure/ai/documentChunker');

    const coverChunk = 'BÀI GIẢNG XÁC SUẤT THỐNG KÊ (MI2020)\nBiên soạn: PGS. TS Nguyễn Văn A\nNhà xuất bản Bách Khoa, năm xuất bản 2025\nMã học phần: MI2020\nChịu trách nhiệm xuất bản: Giám đốc Bách Khoa';
    const tocChunk = 'MỤC LỤC\nChương 1: Biến cố ngẫu nhiên .................... 5\nChương 2: Biến ngẫu nhiên ....................... 30\nChương 3: Lý thuyết mẫu ......................... 65';
    const contentChunk = 'Chương 1: Biến cố ngẫu nhiên và xác suất\nKhái niệm phép thử: Một phép thử ngẫu nhiên là quá trình quan sát một hiện tượng mà kết quả không thể đoán trước được với độ chắc chắn tuyệt đối.';

    assert.equal(isMetadataOrToc(coverChunk), true, 'Cover page chunk must be identified as metadata');
    assert.equal(isMetadataOrToc(tocChunk), true, 'TOC chunk must be identified as metadata');
    assert.equal(isMetadataOrToc(contentChunk), false, 'Content chunk must not be marked as metadata');

    // Khi chọn top chunks, cover & TOC phải bị loại bỏ nếu có đủ content chunks
    const chunks = [
        { index: 0, text: coverChunk, score: 10 }, // điểm cao vì chứa từ khóa trùng tên sách
        { index: 1, text: tocChunk, score: 9 },    // điểm cao vì chứa mục lục tên các chương
        { index: 2, text: contentChunk, score: 8 },
        { index: 3, text: 'Nội dung kiến thức về xác suất có điều kiện và công thức Bayes.', score: 7 },
        { index: 4, text: 'Nội dung kiến thức về biến ngẫu nhiên rời rạc và hàm phân phối.', score: 6 },
    ];

    const selected = selectTopChunks(chunks, { maxChunks: 3 });
    const selectedTexts = selected.map((c) => c.text);
    assert.ok(!selectedTexts.includes(coverChunk), 'Cover page must be filtered out');
    assert.ok(!selectedTexts.includes(tocChunk), 'TOC must be filtered out');
    assert.equal(selected.length, 3);
});
