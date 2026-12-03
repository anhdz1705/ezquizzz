const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    removeDiacritics,
    stripLatexCommands,
    tokenize,
    tokenizeToSet,
    VIETNAMESE_STOP_WORDS,
    ENGLISH_STOP_WORDS,
    STOP_WORDS_SET,
} = require('../../src/infrastructure/ai/textUtils');

test('removeDiacritics loại bỏ chính xác dấu tiếng Việt và ký tự đ/Đ', () => {
    assert.equal(removeDiacritics('Cơ sở dữ liệu quan hệ'), 'Co so du lieu quan he');
    assert.equal(removeDiacritics('Hệ quản trị CSDL MySQL và PostgreSQL'), 'He quan tri CSDL MySQL va PostgreSQL');
    assert.equal(removeDiacritics('Đại học Bách Khoa TP.HCM'), 'Dai hoc Bach Khoa TP.HCM');
    assert.equal(removeDiacritics('đường dẫn thư mục'), 'duong dan thu muc');
    assert.equal(removeDiacritics('ĐỒ ÁN TỐT NGHIỆP'), 'DO AN TOT NGHIEP');

    // 5 chữ a có dấu, 6 chữ ă có dấu, 3 chữ â có dấu = 14 chữ a không dấu
    const allAccents = 'á à ả ã ạ ă ắ ằ ẳ ẵ ặ â ấ ầ ổ ơ ớ ờ ở ỡ ợ ú ù ủ ũ ụ ư ứ ừ ử ữ ự ý ỳ ỷ ỹ ỵ đ Đ';
    const expected = 'a a a a a a a a a a a a a a o o o o o o o u u u u u u u u u u u y y y y y d D';
    assert.equal(removeDiacritics(allAccents), expected);
});

test('removeDiacritics xử lý an toàn các giá trị biên null, undefined, rỗng, không phải chuỗi', () => {
    assert.equal(removeDiacritics(''), '');
    assert.equal(removeDiacritics(null), '');
    assert.equal(removeDiacritics(undefined), '');
    assert.equal(removeDiacritics(12345), '');
    assert.equal(removeDiacritics('Simple text without accents'), 'Simple text without accents');
});

test('VIETNAMESE_STOP_WORDS và STOP_WORDS_SET mở rộng đầy đủ', () => {
    assert.ok(VIETNAMESE_STOP_WORDS.length >= 80, `Stop words list should have >= 80 words, got ${VIETNAMESE_STOP_WORDS.length}`);

    // Kiểm tra các từ nguyên bản từ extractKeywords
    const sampleWords = ['của', 'và', 'là', 'có', 'cho', 'trong', 'với', 'được', 'những', 'các', 'không'];
    sampleWords.forEach((word) => {
        assert.ok(STOP_WORDS_SET.has(word), `STOP_WORDS_SET must contain raw word: ${word}`);
        assert.ok(STOP_WORDS_SET.has(removeDiacritics(word).toLowerCase()), `STOP_WORDS_SET must contain normalized word: ${word}`);
    });
});

test('tokenize chuẩn hóa, loại dấu, loại stop words và tách từ đúng logic', () => {
    const text = 'Lệnh SQL nào dùng để lọc nhóm trong cơ sở dữ liệu?';
    const tokens = tokenize(text);

    // "nào", "để", "trong", "dữ", "liệu" là stop words
    // các từ có ý nghĩa: "lenh", "sql", "loc", "nhom", "co", "so"
    assert.ok(tokens.includes('lenh'), 'Must contain lenh');
    assert.ok(tokens.includes('sql'), 'Must contain sql');
    assert.ok(tokens.includes('loc'), 'Must contain loc');
    assert.ok(tokens.includes('nhom'), 'Must contain nhom');
    assert.ok(!tokens.includes('trong'), 'Should not contain stop word trong');
    assert.ok(!tokens.includes('nao'), 'Should not contain stop word nao');
    assert.ok(!tokens.includes('de'), 'Should not contain stop word de');
});

test('tokenize tôn trọng độ dài tối thiểu (minLength) và giữ nguyên thuật ngữ kỹ thuật', () => {
    // Từ đơn 1 ký tự bị loại, từ 2 ký tự trở lên được giữ
    const text = 'Một bảng a có 2 cột x và y trong CSDL';
    const tokens = tokenize(text, { minLength: 2 });

    assert.ok(!tokens.includes('a'), 'Single letter a should be excluded');
    assert.ok(!tokens.includes('x'), 'Single letter x should be excluded');
    assert.ok(!tokens.includes('y'), 'Single letter y should be excluded');
    assert.ok(tokens.includes('bang'), 'Word bang (table) should be included as a content term');
    assert.ok(tokens.includes('cot'), 'Word cot should be included');
    assert.ok(tokens.includes('csdl'), 'Word csdl should be included');
});

test('tokenize hỗ trợ tùy chọn giữ dấu và bỏ qua lọc stop words', () => {
    const text = 'Cơ sở dữ liệu quan hệ';

    const tokensWithAccents = tokenize(text, { removeAccents: false, filterStopWords: false });
    assert.deepEqual(tokensWithAccents, ['cơ', 'sở', 'dữ', 'liệu', 'quan', 'hệ']);

    const tokensNoFilter = tokenize(text, { removeAccents: true, filterStopWords: false });
    assert.deepEqual(tokensNoFilter, ['co', 'so', 'du', 'lieu', 'quan', 'he']);
});

test('tokenize hỗ trợ customStopWords', () => {
    const text = 'Mô hình MVC và kiến trúc Microservices';
    const tokens = tokenize(text, { customStopWords: ['mvc'] });

    assert.ok(!tokens.includes('mvc'), 'mvc should be filtered out by customStopWords');
    assert.ok(tokens.includes('mo'), 'mo should remain');
    assert.ok(tokens.includes('hinh'), 'hinh should remain');
    assert.ok(tokens.includes('kien'), 'kien should remain');
    assert.ok(tokens.includes('truc'), 'truc should remain');
    assert.ok(tokens.includes('microservices'), 'microservices should remain');
});

test('tokenizeToSet trả về Set các từ phân biệt, không trùng lặp', () => {
    const text = 'SQL query SQL database SQL table';
    const tokenSet = tokenizeToSet(text);

    assert.ok(tokenSet instanceof Set);
    assert.equal(tokenSet.size, 4); // sql, query, database, table
    assert.ok(tokenSet.has('sql'));
    assert.ok(tokenSet.has('query'));
    assert.ok(tokenSet.has('database'));
    assert.ok(tokenSet.has('table'));
});

test('Đợt 2: stripLatexCommands và ENGLISH_STOP_WORDS chống trùng lặp giả trên câu Toán LaTeX và tiếng Anh', () => {
    assert.ok(ENGLISH_STOP_WORDS.length >= 60);
    assert.equal(stripLatexCommands('$\\frac{x^2}{2} + \\sqrt{y}$').includes('frac'), false);

    const mathTokens = tokenize('Tính đạo hàm hàm số $\\int_0^1 \\frac{x^2}{2} dx + \\sqrt{4}$');
    assert.ok(!mathTokens.includes('frac'), 'Không giữ tên lệnh \\frac làm từ khóa');
    assert.ok(!mathTokens.includes('sqrt'), 'Không giữ tên lệnh \\sqrt làm từ khóa');
    assert.ok(!mathTokens.includes('int'), 'Không giữ tên lệnh \\int làm từ khóa');
    assert.ok(mathTokens.includes('dao'));
    assert.ok(mathTokens.includes('ham'));

    const enTokens = tokenize('Which of the following statements about Kubernetes pods is correct?');
    assert.ok(!enTokens.includes('which'));
    assert.ok(!enTokens.includes('following'));
    assert.ok(!enTokens.includes('statements'));
    assert.ok(!enTokens.includes('correct'));
    assert.ok(enTokens.includes('kubernetes'));
    assert.ok(enTokens.includes('pods'));
});
