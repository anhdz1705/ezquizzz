const { compactText, validateGeneratedQuestions } = require('./aiQuestionValidator');
const {
    chunkDocument,
    scoreChunks,
    selectTopChunks,
} = require('./documentChunker');

const DEFAULT_MAX_COUNT = 50;
const HARD_MAX_COUNT = 50;
const DEFAULT_MAX_CONTENT_LENGTH = 300000;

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

    const rawLanguage = input.language || 'auto';
    const language = ['auto', 'vi', 'en'].includes(rawLanguage) ? rawLanguage : 'auto';

    return {
        teacherId: input.teacherId,
        categoryId: Number(input.categoryId ?? input.category_id),
        topic: compactText(input.topic || ''),
        difficulty,
        distribution,
        questionType,
        language,
        questionCount,
        content: compactText(input.content || input.sourceText || ''),
        courseId: input.courseId ? Number(input.courseId) : null,
        cloId: input.cloId ? Number(input.cloId) : (input.clo_id ? Number(input.clo_id) : null),
        clos: Array.isArray(input.clos) ? input.clos : [],
    };
}

function formatDifficultyInstructions(normalized) {
    if (normalized.difficulty === 'mixed' && normalized.distribution) {
        const { easy, medium, hard } = normalized.distribution;
        return `- Phân bổ ma trận độ khó (${normalized.questionCount} câu) — BẮT BUỘC phân hóa đủ 3 mức độ khó ngay bên trong Chuẩn đầu ra (CLO) mục tiêu:
  + ${easy} câu mức Dễ (easy): Câu hỏi nền tảng, nhận diện trực tiếp khái niệm/nguyên lý hoặc áp dụng 1 bước suy luận cơ bản trong phạm vi chuẩn đầu ra.
  + ${medium} câu mức Trung bình (medium): Câu hỏi hiểu bản chất, giải thích mối quan hệ hoặc vận dụng chuẩn mực 2 bước suy luận trong phạm vi chuẩn đầu ra.
  + ${hard} câu mức Khó (hard): Câu hỏi tình huống phức tạp, nhiều điều kiện ràng buộc, phân tích sâu hoặc xử lý ngoại lệ nâng cao trong phạm vi chuẩn đầu ra.
- QUAN TRỌNG: Gán giá trị trường "difficulty" ("easy", "medium", "hard") chính xác cho từng câu hỏi theo đúng số lượng phân bổ trên (${easy} easy, ${medium} medium, ${hard} hard).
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

function detectContentLanguage(input = {}) {
    const explicit = String(input.language || '').toLowerCase().trim();
    if (explicit === 'vi' || explicit === 'en') return explicit;

    const topic = String(input.topic || '').toLowerCase();
    const categoryName = String(input.categoryName || input.category_name || '').toLowerCase();
    const content = String(input.content || input.sourceText || input.context || '').slice(0, 4000).toLowerCase();

    // Kiểm tra từ khóa môn Tiếng Anh trong chủ đề hoặc danh mục
    const englishKeywords = [
        'tiếng anh', 'tieng anh', 'english', 'toeic', 'ielts', 'toefl', 'cefr',
        'grammar', 'reading comprehension', 'vocabulary', 'english language', 'esl', 'efl'
    ];
    if (englishKeywords.some((kw) => topic.includes(kw) || categoryName.includes(kw))) {
        return 'en';
    }

    const sampleText = `${topic} ${content}`;
    const vietnameseMarkers = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    const hasVietnameseAccents = vietnameseMarkers.test(sampleText);

    const englishStopWords = new Set([
        'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i',
        'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at',
        'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
        'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
        'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me',
        'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take',
        'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other',
        'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also'
    ]);

    const tokens = sampleText.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 2);
    if (!tokens.length) return hasVietnameseAccents ? 'vi' : 'vi';

    let englishWordCount = 0;
    for (const token of tokens) {
        if (englishStopWords.has(token.toLowerCase())) {
            englishWordCount++;
        }
    }

    const stopWordRatio = englishWordCount / tokens.length;

    if (hasVietnameseAccents && stopWordRatio < 0.25) {
        return 'vi';
    }

    if (stopWordRatio >= 0.08 || (!hasVietnameseAccents && stopWordRatio >= 0.04)) {
        return 'en';
    }

    return 'vi';
}

function formatEnglishDifficultyInstructions(normalized) {
    if (normalized.difficulty === 'mixed' && normalized.distribution) {
        const { easy, medium, hard } = normalized.distribution;
        return `- Difficulty Matrix Distribution (${normalized.questionCount} questions):
  + ${easy} Easy questions (easy): Assessing recall, core definitions, and basic vocabulary/grammar recognition.
  + ${medium} Medium questions (medium): Assessing comprehension, interpretation, and standard contextual application.
  + ${hard} Hard questions (hard): Assessing deep inference, critical analysis, subtle nuances, or complex syntax.
- CRITICAL: Accurately assign "difficulty" ("easy", "medium", "hard") to each question according to the distribution above.
- NO REPETITION: Questions across difficulty levels MUST NOT repeat the same concept or stem; they must test progressive cognitive depths.`;
    }
    return `- Difficulty level: ${normalized.difficulty}.`;
}

function formatEnglishQuestionTypeInstructions(normalized) {
    if (normalized.questionType === 'single_choice') {
        return `- Question Type: Single choice with ONE correct answer (single_choice). Exactly 4 distinct options (A, B, C, D) with EXACTLY 1 option having isCorrect = true. Set "questionType": "single_choice".`;
    }
    if (normalized.questionType === 'multiple_choice') {
        return `- Question Type: Multiple choice with MULTIPLE correct answers (multiple_choice). 4 to 5 distinct options with 2 to 3 options having isCorrect = true. The question stem must end with: "(Select all correct answers)". Set "questionType": "multiple_choice".`;
    }
    if (normalized.questionType === 'true_false') {
        return `- Question Type: True / False (true_false). State a clear, objective academic assertion. Exactly 2 options: "True" and "False", with EXACTLY 1 option having isCorrect = true. Set "questionType": "true_false".`;
    }
    if (normalized.questionType === 'fill_blank') {
        return `- Question Type: Fill in the blank (fill_blank). The question stem contains a blank denoted by "[...]". The options array has EXACTLY 1 item with isCorrect = true representing the exact target word or phrase to fill in. Set "questionType": "fill_blank".`;
    }
    return `- Diverse QUESTION TYPES distribution (questionType: "single_choice" | "multiple_choice" | "true_false" | "fill_blank"):
  + Combine the following question formats:
    * single_choice (~60%): 4 options, exactly 1 correct answer.
    * multiple_choice (~20%): 4-5 options, 2-3 correct answers. End stem with "(Select all correct answers)".
    * true_false (~10%): Exactly 2 options ("True" and "False"), exactly 1 correct answer.
    * fill_blank (~10%): Stem contains "[...]", options array contains exactly 1 correct word/phrase.
  + CRITICAL: Accurately assign "questionType" ("single_choice", "multiple_choice", "true_false", "fill_blank") to each question.`;
}

function formatLatexInstructions() {
    return `- QUY CHUẨN CÔNG THỨC TOÁN HỌC & KHTN (LaTeX / KaTeX):
  + BẮT BUỘC sử dụng cú pháp LaTeX chuẩn khi câu hỏi hoặc đáp án chứa công thức toán, lý, hóa, thống kê:
    * Công thức cùng dòng (inline math): Luôn bọc trong một cặp dấu đô-la \`$ ... $\`. Ví dụ: \`$f(x) = x^2 - 4x + 3$\`, \`$\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$\`, \`$\\sqrt{x^2 + 1}$\`, \`$\\frac{a}{b}$\`, \`$\\mu = 5$\`, \`$\\sigma = 2$\`.
    * Công thức dạng khối (display math): Bọc trong cặp dấu hai đô-la \`$$ ... $$\`, ví dụ: \`$$\\int_{0}^{1} x e^x dx = 1$$\`.
    * Phản ứng hóa học / Ký hiệu khoa học: Sử dụng LaTeX chuẩn: \`$\\text{Fe} + 2\\text{HCl} \\to \\text{FeCl}_2 + \\text{H}_2 \\uparrow$\`.
  + TUYỆT ĐỐI KHÔNG dùng text ASCII thô (như x^2, sqrt(x), a/b) hay ký tự unicode nửa vời. Luôn dùng cú pháp LaTeX để giao diện KaTeX hiển thị chuẩn đẹp.
  + ĐẶC BIỆT LƯU Ý VỀ JSON ESCAPING: Trong chuỗi JSON, mọi dấu gạch chéo ngược \`\\\` của lệnh LaTeX PHẢI được escape thành hai dấu gạch chéo ngược \`\\\\\` (ví dụ: \`\\\\frac\`, \`\\\\mu\`, \`\\\\sigma\`, \`\\\\sqrt\`, \`\\\\text\`). Tuyệt đối không để lại ký tự escape đơn lẻ gây lỗi cú pháp JSON.`;
}

function formatVisualAndSvgInstructions() {
    return `- QUY CHUẨN HÌNH ẢNH MINH HỌA & SƠ ĐỒ VECTOR SVG (VISUAL HINT & SVG DIAGRAM):
  + Đối với các câu hỏi về Hình học, Đồ thị hàm số, Trục số, Xác suất Venn, Sơ đồ thuật toán/khối logic, Cấu trúc sinh học/hóa học, hoặc bài toán đòi hỏi hình vẽ để giải:
    * BẮT BUỘC cung cấp trường "visualHint":
      {
        "hasImage": true,
        "description": "Mô tả chi tiết hình vẽ hoặc sơ đồ minh họa cần thiết để hiểu hoặc giải bài toán",
        "suggestedCaption": "Tên chú thích ngắn gọn cho hình vẽ (VD: Khối chóp S.ABCD, Đồ thị hàm số y = f(x), Biểu đồ Venn)"
      }
    * ĐẶC BIỆT KHUYẾN KHÍCH XUẤT SƠ ĐỒ VECTOR SVG TRỰC TIẾP trong trường "svgDiagram":
      - Nếu sơ đồ có thể biểu diễn bằng hình học vector 2D (như tam giác, tứ giác, hình chóp chiếu 2D, hệ trục tọa độ Oxy, biểu đồ Venn 2-3 tập hợp, sơ đồ cây, sơ đồ khối logic, trục số thực):
        Hãy sinh chuỗi mã vector SVG hoàn chỉnh trong trường "svgDiagram", ví dụ:
        "<svg viewBox=\\"0 0 320 200\\" xmlns=\\"http://www.w3.org/2000/svg\\"><rect .../><text ...>...</text></svg>"
      - Tiêu chuẩn SVG: Sử dụng viewBox chuẩn (chiều rộng 300-400, chiều cao 180-260), nét vẽ stroke rõ ràng (stroke="#334155", stroke-width="2"), màu nền trang nhã (fill="#f8fafc" hoặc "none"), nhãn chữ sans-serif dễ đọc (font-family="sans-serif", font-size="12-14", fill="#0f172a"). TUYỆT ĐỐI KHÔNG dùng thẻ script hay liên kết ngoài.
  + Đối với các câu hỏi lý thuyết thuần túy, câu hỏi đọc hiểu văn bản không cần hình minh họa:
    * Đặt "visualHint": null hoặc { "hasImage": false, "description": "", "suggestedCaption": "" }.
    * Đặt "svgDiagram": null.`;
}

function formatEnglishVisualAndSvgInstructions() {
    return `- VISUAL ILLUSTRATIONS & VECTOR SVG DIAGRAM STANDARDS (VISUAL HINT & SVG DIAGRAM):
  + For questions involving Geometry, Function graphs, Coordinate axes, Venn diagrams, Flowcharts, Logic trees, Circuit symbols, or any problem requiring a visual figure to solve:
    * MANDATORY to provide "visualHint":
      {
        "hasImage": true,
        "description": "Clear description of the visual illustration or diagram required to understand or solve the problem",
        "suggestedCaption": "Concise caption for the figure (e.g. Pyramid S.ABCD, Function graph y = f(x), Venn Diagram)"
      }
    * STRONGLY ENCOURAGED to generate a direct vector SVG diagram in "svgDiagram":
      - If the diagram can be represented in 2D vector geometry (such as geometric figures, coordinate axes, Venn diagrams, decision trees, flowcharts, number lines):
        Provide a complete standalone SVG string in "svgDiagram", e.g.:
        "<svg viewBox=\\"0 0 320 200\\" xmlns=\\"http://www.w3.org/2000/svg\\">...</svg>"
      - SVG Specifications: Standard viewBox (width 300-400, height 180-260), crisp strokes (stroke="#334155", stroke-width="2"), elegant fills (fill="#f8fafc" or "none"), clean readable sans-serif labels (font-family="sans-serif", font-size="12-14"). NEVER include script tags or external links.
  + For standard text-only questions that do not need visual illustration:
    * Set "visualHint": null or { "hasImage": false, "description": "", "suggestedCaption": "" }.
    * Set "svgDiagram": null.`;
}

function formatEnglishLatexInstructions() {
    return `- MATHEMATICAL & SCIENTIFIC FORMULA STANDARDS (LaTeX / KaTeX):
  + MANDATORY to format mathematical, physical, or chemical equations/symbols using standard LaTeX:
    * Inline math: MUST be enclosed in single dollar signs \`$ ... $\`, e.g. \`$f(x) = x^2 - 4x + 3$\`, \`$\\mu = 10$\`, \`$\\sigma = 2$\`, \`$\\frac{a}{b}$\`.
    * Display/block math: Enclosed in double dollar signs \`$$ ... $$\`, e.g. \`$$\\int_{0}^{1} x e^x dx = 1$$\`.
    * Chemical reactions / scientific notations: Use standard LaTeX: \`$\\text{Fe} + 2\\text{HCl} \\to \\text{FeCl}_2 + \\text{H}_2 \\uparrow$\`.
  + NEVER use raw ASCII math (like x^2, sqrt(x), a/b) or unicode fractions. Always use standard LaTeX for crystal-clear KaTeX rendering.
  + CRITICAL JSON ESCAPING: Inside JSON strings, every LaTeX backslash \`\\\` MUST be properly escaped as double backslash \`\\\\\` (e.g. \`\\\\frac\`, \`\\\\mu\`, \`\\\\sigma\`, \`\\\\sqrt\`, \`\\\\text\`). Never leave unescaped single backslashes in JSON output.`;
}

function formatAcademicPromptRules() {
    return `- YÊU CẦU VỀ TÍNH ĐỘC LẬP TỰ ĐỦ (100% SELF-CONTAINED) VÀ CHẤT LƯỢNG HỌC THUẬT (BẮT BUỘC):
  + TÍNH ĐỘC LẬP TỰ ĐỦ (100% SELF-CONTAINED):
    * Sinh viên/thí sinh làm bài thi KHÔNG nhìn thấy tài liệu gốc. Do đó mỗi câu hỏi trắc nghiệm PHẢI TỰ ĐỦ HOÀN TOÀN: cung cấp đầy đủ mọi giả thiết, số liệu, hàm số, điều kiện cần thiết ngay trong thân câu hỏi để người học có thể giải quyết độc lập.
    * TUYỆT ĐỐI CẤM hỏi các câu hỏi meta dựa vào vị trí hay số hiệu câu trong tài liệu:
      - CẤM viết: "Đại lượng nào được khảo sát tại câu (a)...", "Ý (b) của bài toán yêu cầu gì?", "Nội dung bài tập 3.18 đề cập đến việc gì?", "Trong phần cuối tài liệu câu (c) làm gì?".
      - BẮT BUỘC CHUYỂN HÓA BÀI TẬP: Khi gặp bài tập có nhiều câu nhỏ (a), (b), (c) hoặc số hiệu bài tập trong tài liệu, PHẢI lấy toàn bộ dữ kiện bài toán và hỏi TRỰC TIẾP đại lượng cần tính hoặc kết luận khoa học cụ thể. (Ví dụ: Thay vì hỏi "Câu (a) yêu cầu gì?", PHẢI hỏi: "Cho hai biến ngẫu nhiên $X$ và $Y$ có hàm mật độ đồng thời $f_{X,Y}(x,y) = \\frac{2}{5}(2x + 3y)$ khi $0 < x, y < 1$. Hãy tính kỳ vọng $E[X]$?" hoặc "Xác định xác suất $P(X > 0.5, Y < 0.5)$?").
  + TUYỆT ĐỐI CẤM HỎI VỀ THÔNG TIN XUẤT BẢN / MỤC LỤC / TÁC GIẢ:
    * CẤM hỏi về tác giả, chủ biên, người biên soạn, nhà xuất bản, năm xuất bản, mã học phần, lời giới thiệu, bìa sách (Ví dụ TUYỆT ĐỐI CẤM: "Tác giả biên soạn tài liệu tham khảo Xác suất thống kê (MI2020) xuất bản năm 2025 là ai?", "Tài liệu được xuất bản năm nào?", "Mã học phần là gì?").
    * CẤM hỏi về mục lục, tiêu đề chương, số trang, phân chia chương hồi (Ví dụ TUYỆT ĐỐI CẤM: "Theo mục lục của tài liệu bài học, nội dung nào được trình bày tại Chương 1?", "Dựa vào mục lục của tài liệu, Chương 1 có tiêu đề là gì?").
    * CHỈ HỎI VỀ NỘI DUNG CHUYÊN MÔN: Khái niệm, định nghĩa, định lý, công thức, bài toán tính toán và suy luận khoa học.
  + ĐÁP ÁN VÀ LỜI GIẢI PHẢI KHỚP CHẶT CHẼ VỚI CÂU HỎI (STRICT COHERENCE):
    * TUYỆT ĐỐI TRÁNH "câu hỏi một đường, đáp án một nẻo": 4 phương án lựa chọn (options) phải trực tiếp trả lời đúng câu hỏi đặt ra ở phần thân câu hỏi. Nếu câu hỏi yêu cầu tính xác suất, các đáp án phải là giá trị số xác suất. Nếu câu hỏi yêu cầu tìm kỳ vọng, đáp án phải là giá trị kỳ vọng.
    * Lời giải thích (explanation): Phải trình bày lập luận khoa học hoặc các bước giải toán trực tiếp chứng minh vì sao đáp án đúng được chọn, KHÔNG giải thích vòng vo hay nói chung chung.
  + VĂN PHONG HỌC THUẬT TỰ NHIÊN, CHUẨN ĐỀ THI: Câu hỏi và phương án phải được hành văn trực diện, gãy gọn, trang trọng như đề thi đại học chính thức, KHÔNG mang giọng điệu máy móc của AI.
  + TUYỆT ĐỐI CẤM dùng các cụm từ tham chiếu meta vào tài liệu trong thân câu hỏi và đáp án:
    * CẤM viết: "Theo tài liệu...", "Theo bài giảng...", "Được nêu trong tài liệu...", "Trong tài liệu này...", "Giáo trình cho biết...", "Theo nội dung bài học...", "Theo phân đoạn 2...", "Theo mục lục...", "Theo bài tập 1.11...", "Từ Bài tập 3.17...", "Xét Bài tập 3.13...", "Trong Bài tập...", "Ở Bài tập...", "Dựa vào bài 4.2...", "Dựa vào câu (c) phần cuối tài liệu...".
    * CẤM ghép tên tác giả/học giả với tài liệu (Ví dụ TUYỆT ĐỐI CẤM: "Theo Lênin và tài liệu", "Theo Mác và tài liệu"). Nếu hỏi về quan điểm của học giả hay học thuyết, hãy hỏi trực tiếp và tự nhiên: "Theo quan điểm của V.I. Lênin, ...", "Theo chủ nghĩa duy vật biện chứng, ...".
  + LỜI GIẢI THÍCH (explanation): Giải thích súc tích, khách quan bản chất khoa học vì sao đáp án đúng. TUYỆT ĐỐI KHÔNG mở đầu bằng: "Tài liệu nêu rõ...", "Theo tài liệu...", "Giáo trình chỉ ra...", "Đoạn trích cho biết...", "Theo bài tập...".
  + CĂN CỨ TÀI LIỆU (citation): Trích xuất 1-2 câu ngắn từ ngữ cảnh tài liệu làm căn cứ trực tiếp chứng minh vì sao đáp án đúng.`;
}

function formatEnglishAcademicPromptRules() {
    return `- SELF-CONTAINED QUALITY & ACADEMIC COHERENCE STANDARDS (STRICTLY ENFORCED):
  + 100% SELF-CONTAINED & INDEPENDENT QUESTIONS:
    * Students taking the exam DO NOT have access to the original source document or textbook. Every question MUST be completely self-contained, providing all necessary premises, data, equations, and context within the question stem so it can be solved independently.
    * STRICTLY FORBIDDEN to generate meta-questions referencing problem sub-indices or numbers:
      - NEVER write: "What is surveyed in item (a)?", "What does exercise 3.18 state?", "In question (c) of the document...".
      - MANDATORY TRANSFORMATION: Convert exercises with sub-questions into direct, objective questions testing calculation or reasoning (e.g. "Given continuous random variables $X$ and $Y$ with joint density $f_{X,Y}(x,y) = \\frac{2}{5}(2x+3y)$ for $0 < x, y < 1$, what is the marginal expectation $E[X]$?").
  + STRICTLY FORBIDDEN TO ASK ABOUT PUBLISHING METADATA / TABLE OF CONTENTS / AUTHORS:
    * NEVER generate questions about book authors, editors, publishers, publication year, course codes, preface, or book covers (e.g. STRICTLY FORBIDDEN: "Who is the author of this material?", "In what year was this material published?", "What is the course code?").
    * NEVER generate questions about the table of contents or chapter titles (e.g. STRICTLY FORBIDDEN: "According to the table of contents, what is presented in Chapter 1?", "What is the title of Chapter 1?").
    * ONLY test substantive subject matter: concepts, theorems, formulas, quantitative calculations, and scientific reasoning.
  + STRICT COHERENCE (NO STEM-OPTION MISMATCH):
    * The options must directly and precisely answer what the question stem is asking. If the question asks for a probability, the options must be probabilities. If it asks for an inference, options must be complete declarative statements.
    * Explanations must provide step-by-step scientific calculation or conceptual reasoning directly supporting the correct choice, never referencing exercise numbers.
  + NATURAL ACADEMIC EXAMINATION STYLE: Direct, crisp, formal university exam phrasing with NO robotic AI expressions.
  + ZERO META-REFERENCES (DE-INDEXING):
    * NEVER reference "Exercise 1.11", "Segment 2", "In the passage", "According to the reading", "From Exercise 3.17...", "Consider Exercise...". Questions must read like standard university entrance or certification exam questions.
    * FORBIDDEN: "According to the text...", "Based on the reading...", "As stated in the document...".
    * Explanations must NEVER begin with: "The text clearly states...", "According to the passage...", "The document mentions...".
  + SOURCE CITATION (citation): Extract 1-2 short sentences directly from the material as evidence directly validating the question and answer.`;
}

function formatEnglishCloInstructions(clos = []) {
    if (!clos || !clos.length) return '';
    if (clos.length === 1) {
        const target = clos[0];
        return `- TARGET COURSE LEARNING OUTCOME (SINGLE CLO FOCUS) & BLOOM TAXONOMY:
  All generated questions in this batch MUST exclusively assess the following target Course Learning Outcome (CLO):
  - Code "${target.code}": ${target.description} (Reference Bloom level: ${target.bloom_level || 'apply'})
  * MANDATORY RULES:
    - Assign "cloCode": "${target.code}" to 100% of generated questions across all difficulty levels (Easy, Medium, Hard).
    - Assign "bloomLevel": "${target.bloom_level || 'apply'}" (the cognitive level of this target CLO).
    - Within this single CLO "${target.code}", differentiate the questions into the requested Easy / Medium / Hard difficulty tiers so the CLO bank contains all 3 difficulty levels.`;
    }
    const cloLines = clos.map((c) => `- Code "${c.code}": ${c.description} (Suggested Bloom: ${c.bloom_level || 'apply'})`).join('\n');
    return `- COURSE LEARNING OUTCOMES (CLO) & BLOOM TAXONOMY:
  This course has the following learning outcomes:
${cloLines}
  * For each question, analyze the subject matter and assign:
    - "cloCode": the most relevant CLO code from the list above (e.g., "${clos[0].code}").
    - "bloomLevel": the corresponding Bloom level ("remember", "understand", "apply", "analyze", "evaluate", "create").
  * CRITICAL ACADEMIC RULE: Every CLO contains Easy, Medium, and Hard questions. NEVER mechanically assign all Easy questions to CLO1, Medium to CLO2, and Hard to CLO3.`;
}

function formatCloInstructions(clos = []) {
    if (!clos || !clos.length) return '';
    if (clos.length === 1) {
        const target = clos[0];
        return `- YÊU CẦU GÁN CHUẨN ĐẦU RA (CLO) MỤC TIÊU DUY NHẤT & MỨC BLOOM:
  Đợt sinh câu hỏi này được tạo ĐỘC QUYỀN cho Chuẩn đầu ra (CLO) mục tiêu sau:
  - Mã "${target.code}": ${target.description} (Thang Bloom trọng tâm: ${target.bloom_level || 'apply'})
  * QUY TẮC BẮT BUỘC:
    - 100% câu hỏi sinh ra (bao gồm tất cả các mức độ khó Dễ / Trung bình / Khó) PHẢI thuộc về chuẩn đầu ra "${target.code}".
    - Gán "cloCode": "${target.code}" cho TẤT CẢ các câu hỏi.
    - Gán "bloomLevel": "${target.bloom_level || 'apply'}" (mức nhận thức Bloom của chuẩn đầu ra này).
    - Nguyên tắc khảo thí OBE: Bên trong cùng một chuẩn đầu ra "${target.code}" phải có đủ các câu hỏi mức Dễ (easy), Trung bình (medium) và Khó (hard) để phân hóa sinh viên theo các mức Rubric.`;
    }
    const cloLines = clos.map((c) => `- Mã "${c.code}": ${c.description} (Thang Bloom tham chiếu: ${c.bloom_level || 'apply'})`).join('\n');
    return `- YÊU CẦU GÁN CHUẨN ĐẦU RA (CLO) & MỨC BLOOM:
  Học phần có danh sách Chuẩn đầu ra (CLO) sau:
${cloLines}
  * Với mỗi câu hỏi, hãy phân tích nội dung chuyên môn và gán:
    - "cloCode": 1 mã CLO phù hợp nhất trong danh sách trên (ví dụ: "${clos[0].code}").
    - "bloomLevel": mức nhận thức Bloom tương ứng ("remember", "understand", "apply", "analyze", "evaluate", "create").
  * QUY TẮC HỌC THUẬT QUAN TRỌNG: Mỗi CLO đều có đủ cả 3 mức độ khó (Dễ / Trung bình / Khó). TUYỆT ĐỐI KHÔNG gán máy móc toàn bộ câu Dễ vào CLO1, câu Trung bình vào CLO2, câu Khó vào CLO3.`;
}

function buildEnglishContextualPrompt(input = {}) {
    const normalized = normalizeInput(input);
    const topic = normalized.topic || 'Provided lesson material';
    const context = compactText(input.context || normalized.content);

    return `You are a professional university and standardized examination specialist (such as Cambridge, ETS, TOEIC, IELTS) for the university OBE examination platform.

Create ${normalized.questionCount} high-quality examination questions in English based on the lesson material provided below.

Coverage and Quality Standards:
- COMPREHENSIVE COVERAGE: The context is extracted across multiple key sections of the document. You MUST distribute questions evenly across all sections, NEVER clustering questions into a single paragraph.
- KNOWLEDGE DIVERSITY: Each question must test a distinct concept, vocabulary in context, grammar rule, reading comprehension inference, or application. Do not generate repetitive or similar questions.
- Strictly grounded in context: Questions must be completely grounded in the provided material, with zero external hallucinations.

${formatEnglishAcademicPromptRules()}

Technical Specifications & Question Types:
${formatEnglishQuestionTypeInstructions(normalized)}
${formatEnglishLatexInstructions()}
${formatEnglishVisualAndSvgInstructions()}
${formatEnglishCloInstructions(normalized.clos)}
- Do not use "All of the above" or "Both A and B" as options.
- Avoid vague, misleading, or trivial trick questions.
${formatEnglishDifficultyInstructions(normalized)}
- Topic: ${topic}.
- Language: English (strictly generate in English).
- Return ONLY valid JSON, no markdown fences, no comments.

Mandatory JSON Schema:
{
  "questions": [
    {
      "questionText": "string",
      "questionType": "single_choice|multiple_choice|true_false|fill_blank",
      "difficulty": "easy|medium|hard",
      "cloCode": "string (optional matching CLO code)",
      "bloomLevel": "remember|understand|apply|analyze|evaluate|create",
      "explanation": "string",
      "citation": "string (1-2 short sentences directly quoted as evidence)",
      "visualHint": {
        "hasImage": true,
        "description": "string (description of illustration if needed, or false)",
        "suggestedCaption": "string"
      },
      "svgDiagram": "string (valid <svg...>...</svg> code or null)",
      "options": [
        { "optionText": "string", "isCorrect": true }
      ]
    }
  ]
}

Extracted context from document:
"""
${context}
"""`;
}

function buildEnglishQuestionGenerationPrompt(input = {}) {
    const normalized = normalizeInput(input);
    const topic = normalized.topic || 'Provided lesson material';

    return `You are a professional university and standardized examination specialist (such as Cambridge, ETS, TOEIC, IELTS) for the university OBE examination platform.

Create ${normalized.questionCount} high-quality examination questions in English based on the lesson material provided below.

Coverage and Quality Standards:
- COMPREHENSIVE COVERAGE: Extract knowledge comprehensively across all key sections of the document, spreading questions evenly.
- KNOWLEDGE DIVERSITY: Each question must test a distinct concept, vocabulary in context, grammar rule, or reading comprehension inference.
- Strictly grounded: Questions must be completely grounded in the provided material, with zero external hallucinations.

${formatEnglishAcademicPromptRules()}

Technical Specifications & Question Types:
${formatEnglishQuestionTypeInstructions(normalized)}
${formatEnglishLatexInstructions()}
${formatEnglishVisualAndSvgInstructions()}
- Do not use "All of the above" or "Both A and B".
- Avoid vague, misleading, or trick questions.
${formatEnglishDifficultyInstructions(normalized)}
- Topic: ${topic}.
- Language: English (strictly generate in English).
- Return ONLY valid JSON, no markdown fences, no comments.

Mandatory JSON Schema:
{
  "questions": [
    {
      "questionText": "string",
      "questionType": "single_choice|multiple_choice|true_false|fill_blank",
      "difficulty": "easy|medium|hard",
      "explanation": "string",
      "citation": "string (1-2 short sentences directly quoted as evidence)",
      "visualHint": {
        "hasImage": true,
        "description": "string (description of illustration if needed, or false)",
        "suggestedCaption": "string"
      },
      "svgDiagram": "string (valid <svg...>...</svg> code or null)",
      "options": [
        { "optionText": "string", "isCorrect": true }
      ]
    }
  ]
}

Lesson material:
"""
${normalized.content}
"""`;
}

function buildQuestionGenerationPrompt(input = {}) {
    const normalized = normalizeInput(input);
    if (detectContentLanguage(input) === 'en') {
        return buildEnglishQuestionGenerationPrompt(input);
    }
    const topic = normalized.topic || 'Nội dung bài học được cung cấp';

    return `Bạn là chuyên gia khảo thí và biên soạn đề thi trắc nghiệm đại học chuẩn đầu ra (OBE) chuyên nghiệp.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên nội dung bài học được cung cấp.

Yêu cầu về độ bao quát và chất lượng câu hỏi:
- ĐỘ BAO QUÁT TOÀN DIỆN: Khai thác toàn diện các phần kiến thức quan trọng của tài liệu, phân bổ câu hỏi đồng đều, không dồn vào một đoạn văn duy nhất.
- ĐA DẠNG HÓA KIẾN THỨC: Mỗi câu hỏi phải tập trung vào một khái niệm, quy luật, nguyên lý hoặc tình huống vận dụng riêng biệt, không sinh câu hỏi tương tự nhau.
- Câu hỏi phải dựa trên nội dung được cung cấp, tuyệt đối không bịa kiến thức ngoài bài học.

${formatAcademicPromptRules()}

Yêu cầu kỹ thuật & Loại câu hỏi:
${formatQuestionTypeInstructions(normalized)}
${formatLatexInstructions()}
${formatVisualAndSvgInstructions()}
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
      "visualHint": {
        "hasImage": true,
        "description": "string (mô tả hình minh họa nếu cần, hoặc false)",
        "suggestedCaption": "string"
      },
      "svgDiagram": "string (mã <svg...>...</svg> vector 2D nếu vẽ được, hoặc null)",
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
    if (detectContentLanguage(input) === 'en') {
        return buildEnglishContextualPrompt(input);
    }
    const topic = normalized.topic || 'Nội dung bài học được cung cấp';
    const context = compactText(input.context || normalized.content);

    return `Bạn là chuyên gia khảo thí và biên soạn đề thi trắc nghiệm đại học chuẩn đầu ra (OBE) chuyên nghiệp.

Hãy tạo ${normalized.questionCount} câu hỏi trắc nghiệm bằng tiếng Việt dựa trên nội dung tài liệu bài học được cung cấp.

Yêu cầu về độ bao quát và chất lượng câu hỏi:
- ĐỘ BAO QUÁT TOÀN DIỆN (COMPREHENSIVE COVERAGE): Ngữ cảnh trích xuất được phân bổ từ nhiều phân đoạn khác nhau trải dài từ đầu đến cuối tài liệu. Bạn PHẢI rải đều các câu hỏi qua TẤT CẢ các phân đoạn, TUYỆT ĐỐI KHÔNG tập trung dồn nhiều câu hỏi vào một phân đoạn duy nhất.
- ĐA DẠNG HÓA KIẾN THỨC: Mỗi câu hỏi phải khai thác một khái niệm, thuật ngữ, quy luật hoặc ứng dụng khác nhau, không sinh các câu hỏi có nội dung tương tự hay lặp ý.
- Câu hỏi phải dựa trên nội dung được cung cấp, tuyệt đối không bịa kiến thức ngoài ngữ cảnh.

${formatAcademicPromptRules()}

Yêu cầu kỹ thuật & Loại câu hỏi:
${formatQuestionTypeInstructions(normalized)}
${formatLatexInstructions()}
${formatVisualAndSvgInstructions()}
${formatCloInstructions(normalized.clos)}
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
      "cloCode": "string (mã CLO phù hợp nhất nếu có trong danh sách)",
      "bloomLevel": "remember|understand|apply|analyze|evaluate|create",
      "explanation": "string",
      "citation": "string (đoạn trích 1-2 câu ngắn từ tài liệu làm căn cứ)",
      "visualHint": {
        "hasImage": true,
        "description": "string (mô tả hình minh họa nếu cần, hoặc false)",
        "suggestedCaption": "string"
      },
      "svgDiagram": "string (mã <svg...>...</svg> vector 2D nếu vẽ được, hoặc null)",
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

/**
 * Tự động sửa chữa các dấu gạch chéo ngược chưa được escape (unescaped backslash)
 * thường xuất hiện khi LLM sinh công thức LaTeX trong chuỗi JSON (ví dụ: \mu, \sigma, \frac, \alpha,...).
 * @param {string} jsonStr
 * @returns {string}
 */
function repairJsonLatexBackslashes(jsonStr) {
    if (!jsonStr || typeof jsonStr !== 'string') return jsonStr;

    let result = '';
    let inString = false;
    let inMath = false;
    let i = 0;
    const len = jsonStr.length;

    while (i < len) {
        const char = jsonStr[i];

        // Nhận diện ranh giới mở/đóng chuỗi JSON (bỏ qua dấu nháy kép đã được escape)
        if (char === '"' && (i === 0 || jsonStr[i - 1] !== '\\' || (i >= 2 && jsonStr[i - 2] === '\\' && jsonStr[i - 1] === '\\'))) {
            inString = !inString;
            inMath = false;
            result += char;
            i++;
            continue;
        }

        if (!inString) {
            result += char;
            i++;
            continue;
        }

        // Trong chuỗi JSON: theo dõi dấu $ của công thức toán
        if (char === '$') {
            inMath = !inMath;
            result += char;
            i++;
            continue;
        }

        // Trong chuỗi JSON: sửa ký tự xuống dòng / tab chưa escape thành \n / \t
        if (char === '\n') {
            result += '\\n';
            i++;
            continue;
        }
        if (char === '\r') {
            result += '\\r';
            i++;
            continue;
        }
        if (char === '\t') {
            result += '\\t';
            i++;
            continue;
        }

        // Trong chuỗi JSON: xử lý dấu gạch chéo ngược \
        if (char === '\\') {
            const nextChar = jsonStr[i + 1];

            // 1. Nếu đã là dấu gạch chéo kép \\
            if (nextChar === '\\') {
                result += '\\\\';
                i += 2;
                continue;
            }

            // 2. Dấu nháy kép được escape \"
            if (nextChar === '"') {
                result += '\\"';
                i += 2;
                continue;
            }

            // 3. Ký tự Unicode hợp lệ \uXXXX
            if (nextChar === 'u' && /^[0-9a-fA-F]{4}$/.test(jsonStr.slice(i + 2, i + 6))) {
                result += jsonStr.slice(i, i + 6);
                i += 6;
                continue;
            }

            // 4. Kiểm tra các escape JSON chuẩn: \" \\ \/ \b \f \n \r \t \u
            // Đối với câu hỏi trắc nghiệm / học thuật, các lệnh LaTeX bắt đầu bằng b, f, t, n (ví dụ: \frac, \bar, \beta, \binom, \times, \text, \theta, \tan, \nabla, \nu, \neq, \not)
            // hoặc bất kỳ ký tự nào khác (như \mu, \sigma, \alpha, \lambda, \sim, \sum, \sqrt, \le, \ge, \pm)
            // đều là lệnh LaTeX cần được escape thành \\ để JSON.parse không ném lỗi Bad escaped character!
            const remaining = jsonStr.slice(i + 1);
            const isWordFollowing = /^[a-zA-Z]/.test(nextChar);
            const isCommonLatexWithBFTN = /^(frac|forall|bar|beta|binom|begin|bmod|bold|times|text|tan|tau|theta|tilde|to|top|triangle|nabla|nu|neq|not|null)/i.test(remaining);
            const isMathLatex = inMath && isWordFollowing;

            const isInvalidJsonEscape = !['"', '\\', '/', 'b', 'f', 'n', 'r', 't'].includes(nextChar)
                && !(nextChar === 'u' && /^[0-9a-fA-F]{4}/.test(jsonStr.slice(i + 2)));

            if (isInvalidJsonEscape || isCommonLatexWithBFTN || isMathLatex || nextChar === 'b' || nextChar === 'f') {
                result += '\\\\';
                i++;
                continue;
            }

            // Giữ lại escape hợp lệ (như \n ngoài toán, \", \/, \r, \t)
            result += char + nextChar;
            i += 2;
            continue;
        }

        result += char;
        i++;
    }

    return result;
}

function parseAndNormalizeAIResponse(response, requestedCount) {
    const rawText = stripJsonFences(extractResponseText(response));
    let parsed;

    // Lần 1: Thử parse trực tiếp
    try {
        parsed = JSON.parse(rawText);
    } catch {
        // Lần 2: Trích xuất khối JSON object hoặc array
        const jsonMatch = rawText.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
        const candidate = jsonMatch ? jsonMatch[0] : rawText;

        try {
            parsed = JSON.parse(candidate);
        } catch {
            // Lần 3: Tự động sửa lỗi unescaped backslash của LaTeX (ví dụ: \mu, \sigma, \frac, \alpha,...)
            try {
                const repaired = repairJsonLatexBackslashes(candidate);
                parsed = JSON.parse(repaired);
            } catch (err) {
                // Lần 4: Thử sửa trên toàn bộ text thô nếu candidate bị cắt
                if (candidate !== rawText) {
                    try {
                        const repairedAll = repairJsonLatexBackslashes(rawText);
                        parsed = JSON.parse(repairedAll);
                    } catch {
                        // Không thể parse
                    }
                }

                if (!parsed) {
                    console.error('[AIQuestionService] Failed to parse AI JSON response:', err.message, '\nRaw text sample:', rawText.slice(0, 300));
                    const error = new Error('AI trả về dữ liệu chưa đúng chuẩn cú pháp JSON. Vui lòng thử lại với nội dung rõ ràng hơn.');
                    error.statusCode = 422;
                    throw error;
                }
            }
        }
    }

    const questions = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || []);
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
        ? selectedChunks.map((c) => c.text.trim()).filter(Boolean).join('\n\n---\n\n')
        : normalized.content;

    const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

    const resolvedLanguage = detectContentLanguage({
        ...normalized,
        context: contextText,
        categoryName: input.categoryName,
    });

    try {
        const prompt = resolvedLanguage === 'en'
            ? buildEnglishContextualPrompt({ ...normalized, context: contextText, language: 'en' })
            : buildContextualPrompt({ ...normalized, context: contextText, language: 'vi' });
        const callFn = options.callGeminiFn || callGemini;
        const response = await callFn(prompt);
        let questions = parseAndNormalizeAIResponse(response, normalized.questionCount);
        if (normalized.clos && normalized.clos.length > 0) {
            const singleTargetClo = normalized.clos.length === 1 ? normalized.clos[0] : null;
            questions = questions.map((q) => {
                if (singleTargetClo) {
                    const cloId = singleTargetClo.id;
                    const cloCode = singleTargetClo.code;
                    const bloomLevel = singleTargetClo.bloom_level || q.bloomLevel || 'understand';
                    return {
                        ...q,
                        cloId,
                        clo_id: cloId,
                        cloCode,
                        clo_code: cloCode,
                        bloomLevel,
                        bloom_level: bloomLevel,
                        courseId: normalized.courseId,
                        course_id: normalized.courseId,
                    };
                }
                let cloId = q.cloId;
                let cloCode = q.cloCode;
                let bloomLevel = q.bloomLevel;
                if (cloCode && !cloId) {
                    const matched = normalized.clos.find(
                        (c) => c.code.toLowerCase() === String(cloCode).toLowerCase().trim()
                    );
                    if (matched) {
                        cloId = matched.id;
                        cloCode = matched.code;
                        if (!bloomLevel && matched.bloom_level) {
                            bloomLevel = matched.bloom_level;
                        }
                    }
                } else if (!cloCode && !cloId && normalized.clos.length > 0) {
                    cloId = normalized.clos[0].id;
                    cloCode = normalized.clos[0].code;
                    if (!bloomLevel && normalized.clos[0].bloom_level) {
                        bloomLevel = normalized.clos[0].bloom_level;
                    }
                }
                return {
                    ...q,
                    cloId,
                    clo_id: cloId,
                    cloCode,
                    clo_code: cloCode,
                    bloomLevel,
                    bloom_level: bloomLevel,
                    courseId: normalized.courseId,
                    course_id: normalized.courseId,
                };
            });
        }
        return {
            provider: 'gemini',
            model: response?.modelUsed || model,
            status: 'success',
            detectedLanguage: resolvedLanguage,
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
    buildEnglishQuestionGenerationPrompt,
    buildEnglishContextualPrompt,
    detectContentLanguage,
    callGemini,
    parseAndNormalizeAIResponse,
    repairJsonLatexBackslashes,
    validateGeneratedQuestions,
    normalizeInput,
    getMaxQuestionCount,
    getMaxContentLength,
};
