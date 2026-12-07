/**
 * Utility xử lý văn bản tiếng Việt cho pipeline AI (RAG-lite & Duplicate Detection).
 * Cung cấp các hàm chuẩn hóa, loại bỏ dấu tiếng Việt, tách từ và lọc stop words.
 */

// Danh sách stop words tiếng Việt mở rộng (~90-100 từ) phục vụ bài toán trích xuất
// ngữ cảnh (RAG-lite) và đo độ tương đồng câu hỏi (Jaccard Similarity).
// Danh sách được tinh chỉnh kỹ lưỡng để KHÔNG loại bỏ các thuật ngữ kỹ thuật
// quan trọng như 'bảng' (CSDL), 'máy' (máy chủ/máy tính), 'song song' (xử lý).
const VIETNAMESE_STOP_WORDS = [
    // 28 từ gốc từ extractKeywords hiện tại
    'của', 'và', 'là', 'có', 'cho', 'trong', 'với', 'được', 'những', 'các',
    'một', 'này', 'đó', 'theo', 'khi', 'về', 'từ', 'để', 'hoặc', 'không',
    'người', 'nội', 'dung', 'bài', 'học', 'liệu', 'phần', 'trên',

    // Giới từ, vị trí, phương hướng
    'dưới', 'sau', 'trước', 'giữa', 'bên', 'ngoài', 'tại', 'đến', 'tới',
    'qua', 'ra', 'vào', 'lại', 'lên', 'xuống', 'cùng',

    // Quan hệ từ, liên từ, điều kiện
    'như', 'vì', 'do', 'nên', 'nếu', 'thì', 'mà', 'nhưng', 'tuy', 'dù',
    'bởi', 'rằng',

    // Phó từ thời gian, tiếp diễn, mệnh lệnh
    'sẽ', 'đã', 'đang', 'vừa', 'mới', 'xong', 'rồi',
    'cũng', 'đều', 'vẫn', 'chỉ', 'cứ', 'mãi', 'hãy', 'đừng', 'chớ',

    // Mức độ, tần suất
    'rất', 'quá', 'lắm', 'luôn', 'thường', 'hay', 'khá', 'hơi',

    // Đại từ, từ nghi vấn, chỉ định
    'ai', 'gì', 'nào', 'sao', 'đâu', 'nhiêu',
    'cả', 'mỗi', 'từng', 'toàn', 'hết', 'khác', 'nhau',
    'đây', 'kia', 'đấy', 'thế', 'vậy',
    'ta', 'chúng', 'tôi', 'bạn', 'họ', 'nó', 'mình',

    // Trợ từ, từ định lượng/phụ trợ chung trong văn bản giáo trình & câu hỏi
    'sự', 'việc', 'cách', 'nhất', 'hơn', 'kém', 'chính', 'thực', 'hiện',

    // Từ chức năng tiếng Anh phổ biến trong câu hỏi kỹ thuật/CNTT
    'the', 'a', 'an', 'is', 'are', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'and', 'or',
];

// Danh sách stop words tiếng Anh mở rộng để tránh trùng lặp giả trên câu hỏi tiếng Anh
const ENGLISH_STOP_WORDS = [
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about', 'into',
    'through', 'during', 'before', 'after', 'between', 'over', 'under', 'up', 'out',
    'and', 'or', 'but', 'not', 'nor', 'so', 'if', 'then', 'than', 'because', 'while',
    'although', 'however', 'therefore', 'as', 'that', 'this', 'these', 'those',
    'which', 'what', 'who', 'whom', 'whose', 'when', 'where', 'why', 'how',
    'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall', 'should',
    'can', 'could', 'may', 'might', 'must', 'following', 'statement', 'statements',
    'correct', 'incorrect', 'true', 'false', 'choose', 'select', 'best', 'most',
    'more', 'some', 'any', 'each', 'every', 'all', 'both', 'such', 'only', 'very',
    'also', 'just', 'its', 'their', 'our', 'your', 'his', 'her', 'they', 'them',
    'we', 'you', 'he', 'she', 'it', 'one', 'used', 'using', 'based',
];

const LATEX_COMMAND_REGEX = /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|iint|oint|lim|left|right|text|textbf|textit|mathrm|mathbf|mathcal|mathbb|cdot|times|div|pm|mp|leq|geq|le|ge|neq|ne|approx|equiv|sim|infty|to|rightarrow|leftarrow|Rightarrow|Leftarrow|bar|hat|vec|tilde|overline|underline|begin|end|displaystyle|quad|qquad|binom|choose)(?![a-zA-Z])/g;

/**
 * Loại bỏ tên lệnh định dạng LaTeX (\frac, \sqrt, \text, ...) trước khi tách từ
 * để các bài toán khác dữ kiện không bị báo trùng giả chỉ vì dùng chung ký hiệu LaTeX.
 */
function stripLatexCommands(text = '') {
    if (!text || typeof text !== 'string') return '';
    return text.replace(LATEX_COMMAND_REGEX, ' ');
}

/**
 * Loại bỏ dấu tiếng Việt khỏi chuỗi văn bản.
 * Chuyển đổi "Cơ sở dữ liệu" -> "Co so du lieu", "đ/Đ" -> "d/D".
 *
 * @param {string} text - Chuỗi văn bản đầu vào.
 * @returns {string} Chuỗi không dấu.
 */
function removeDiacritics(text = '') {
    if (!text || typeof text !== 'string') return '';
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, (char) => (char === 'đ' ? 'd' : 'D'));
}

/**
 * Tập hợp stop words ở cả 2 dạng: có dấu và không dấu (lowercase).
 * Đảm bảo việc lọc stop words hoạt động chính xác bất kể đầu vào đã bỏ dấu hay chưa.
 */
const STOP_WORDS_SET = new Set([
    ...VIETNAMESE_STOP_WORDS.map((word) => word.toLowerCase()),
    ...VIETNAMESE_STOP_WORDS.map((word) => removeDiacritics(word).toLowerCase()),
    ...ENGLISH_STOP_WORDS.map((word) => word.toLowerCase()),
]);

/**
 * Tách văn bản thành mảng các từ (tokens) đã chuẩn hóa.
 *
 * Quy trình:
 * 1. Bỏ dấu tiếng Việt (nếu removeAccents = true)
 * 2. Chuyển chữ thường (nếu lowercase = true)
 * 3. Tách từ theo ranh giới chữ cái/số Unicode (\p{L}\p{N})
 * 4. Lọc stop words tiếng Việt (nếu filterStopWords = true)
 * 5. Loại bỏ từ có độ dài < minLength (mặc định 2 ký tự)
 *
 * @param {string} text - Văn bản cần tokenize.
 * @param {object} [options] - Cấu hình tokenization.
 * @param {boolean} [options.removeAccents=true] - Có bỏ dấu tiếng Việt không.
 * @param {boolean} [options.lowercase=true] - Có chuyển chữ thường không.
 * @param {number} [options.minLength=2] - Độ dài tối thiểu của từ được giữ lại.
 * @param {boolean} [options.filterStopWords=true] - Có lọc stop words không.
 * @param {Set|Array} [options.customStopWords] - Stop words bổ sung nếu cần.
 * @returns {string[]} Mảng tokens đã lọc.
 */
function tokenize(text = '', options = {}) {
    if (!text || typeof text !== 'string') return [];

    const {
        removeAccents = true,
        lowercase = true,
        minLength = 2,
        filterStopWords = true,
        customStopWords = null,
    } = options;

    let processed = stripLatexCommands(text);
    if (removeAccents) {
        processed = removeDiacritics(processed);
    }
    if (lowercase) {
        processed = processed.toLowerCase();
    }

    const words = processed.match(/[\p{L}\p{N}]+/gu) || [];

    let activeStopWords = STOP_WORDS_SET;
    if (customStopWords) {
        const customSet = new Set(
            [...customStopWords].map((word) => (removeAccents ? removeDiacritics(word) : word).toLowerCase())
        );
        activeStopWords = new Set([...STOP_WORDS_SET, ...customSet]);
    }

    return words.filter((word) => {
        if (word.length < minLength) return false;
        if (filterStopWords && activeStopWords.has(word)) return false;
        return true;
    });
}

/**
 * Tokenize văn bản và trả về Set các từ phân biệt.
 * Thuận tiện cho việc tính toán tập giao (intersection) và tập hợp (union) trong Jaccard Similarity.
 *
 * @param {string} text - Văn bản cần tokenize.
 * @param {object} [options] - Cấu hình tokenization.
 * @returns {Set<string>} Tập hợp các tokens độc nhất.
 */
function tokenizeToSet(text = '', options = {}) {
    return new Set(tokenize(text, options));
}

module.exports = {
    removeDiacritics,
    stripLatexCommands,
    tokenize,
    tokenizeToSet,
    VIETNAMESE_STOP_WORDS,
    ENGLISH_STOP_WORDS,
    STOP_WORDS_SET,
};
