import { expect, test, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import AiQuestionModalV2 from '@/features/teacher/question-bank/ui/AiQuestionModalV2';
import ExcelImportModal from '@/features/teacher/question-bank/ui/ExcelImportModal';
import QuestionFormModal from '@/features/teacher/question-bank/ui/QuestionFormModal';
import TeacherCategoryModal from '@/features/teacher/question-bank/ui/TeacherCategoryModal';
import { extractTextFromDocument, validateDocumentFile } from '@/features/teacher/question-bank/lib/documentText';
import { renderWithProviders, seedAuth } from './testUtils';

const categories = [{ id: 1, name: 'Công nghệ' }];
const courses = [{ id: 101, code: 'IT101', name: 'Cơ sở dữ liệu', credits: 3 }];

test('AI modal tách rõ bước tạo nguồn và bước review trước khi lưu', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />,
        {
            routes: [{
                url: '/api/teacher/ai/generate-questions',
                method: 'POST',
                body: {
                    provider: 'gemini',
                    questions: [{
                        questionText: 'HTTP là viết tắt của cụm từ nào?',
                        difficulty: 'easy',
                        explanation: 'Giao thức truyền tải siêu văn bản.',
                        options: [
                            { optionText: 'HyperText Transfer Protocol', isCorrect: true },
                            { optionText: 'High Transfer Text Process', isCorrect: false },
                            { optionText: 'Home Tool Transfer Protocol', isCorrect: false },
                            { optionText: 'Hyperlink Text Transfer Page', isCorrect: false },
                        ],
                    }],
                },
            }],
        }
    );

    expect(screen.getByText('Trợ lý học thuật')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu .* câu đã chọn/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo câu hỏi' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tải tài liệu TXT, PDF hoặc DOCX' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nội dung tài liệu / bài giảng *'), 'Nội dung bài giảng đủ dài để hệ thống AI có thể phân tích và sinh ra câu hỏi chất lượng cho giảng viên sử dụng.');
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    expect(await screen.findByText('1 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu 1 câu đã chọn' })).toBeInTheDocument();
    expect(screen.getAllByTitle('HyperText Transfer Protocol').length).toBeGreaterThanOrEqual(1);

    const optionItem = screen.getAllByTitle('HyperText Transfer Protocol')[0].closest('.aiq-option-item');
    await user.hover(optionItem);
    expect(screen.getByRole('tooltip')).toHaveTextContent('HyperText Transfer Protocol');

    expect(screen.queryByRole('button', { name: 'Tạo câu hỏi' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quay lại nguồn/ })).toBeInTheDocument();
});

test('modal danh mục dùng bảng màu có kiểm soát và live preview', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(<TeacherCategoryModal onClose={() => {}} onCreated={() => {}} />);

    await user.type(screen.getByLabelText('Tên danh mục *'), 'Lập trình Java');
    await user.type(screen.getByLabelText('Ký hiệu'), 'JV');
    await user.click(screen.getByRole('radio', { name: 'Tím' }));

    expect(screen.getByRole('radio', { name: 'Tím' })).toHaveAttribute('aria-checked', 'true');
    const preview = screen.getByText('Tag sẽ xuất hiện trong bảng và bộ lọc').closest('.qcategory-preview');
    expect(within(preview).getByText('JV')).toBeInTheDocument();
    expect(within(preview).getByText('Lập trình Java')).toBeInTheDocument();
});

test('modal câu hỏi có toolbar hoạt động và làm nổi bật đáp án đúng', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(<QuestionFormModal categories={categories} courses={courses} onClose={() => {}} onSaved={() => {}} />);

    const content = screen.getByLabelText('Nội dung câu hỏi *');
    const contentToolbar = screen.getByRole('toolbar', { name: 'Định dạng nội dung câu hỏi' });
    await user.click(within(contentToolbar).getByRole('button', { name: 'In đậm' }));
    expect(content).toHaveValue('**nội dung**');

    const optionA = screen.getByLabelText('Phương án A').closest('.qquestion-option');
    const optionB = screen.getByLabelText('Phương án B').closest('.qquestion-option');
    expect(optionA).toHaveClass('is-correct');
    await user.click(within(optionB).getByText('Chọn'));
    expect(optionB).toHaveClass('is-correct');
    expect(optionA).not.toHaveClass('is-correct');
    expect(within(contentToolbar).getByRole('button', { name: 'Chèn hình ảnh minh họa' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Xóa phương án/ })).toHaveLength(4);
});

test('modal Excel hướng dẫn định dạng .xlsx trước khi gửi file import', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const onImported = vi.fn();
    renderWithProviders(
        <ExcelImportModal categories={categories} courses={courses} onClose={() => {}} onImported={onImported} />,
        {
            routes: [{
                url: '/api/teacher/questions/import-excel',
                method: 'POST',
                body: { success: true, createdCount: 1, message: 'Đã nhập 1 câu hỏi từ Excel.' },
            }],
        }
    );

    expect(screen.getByRole('button', { name: /Tải file Excel mẫu/ })).toBeInTheDocument();
    expect(screen.getByText(/Không dùng dấu \*/)).toBeInTheDocument();
    const fileInput = document.querySelector('input[type="file"]');
    await user.upload(fileInput, new File(['xlsx-binary'], 'questions.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    expect(screen.getByText('questions.xlsx')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nhập câu hỏi từ Excel' }));
    expect(onImported).toHaveBeenCalledTimes(1);
});

test('trích xuất tài liệu TXT chuẩn hóa nội dung và chặn định dạng không hỗ trợ', async () => {
    const file = {
        name: 'lesson.txt',
        size: 120,
        text: async () => 'Dòng một   \n\n\nDòng hai',
    };
    await expect(extractTextFromDocument(file)).resolves.toBe('Dòng một\n\nDòng hai');
    expect(validateDocumentFile({ name: 'legacy.doc', size: 100 })).toContain('TXT, PDF');
});

test('AI modal hiển thị nhãn trùng lặp, cảnh báo tương tự và tự động bỏ chọn câu duplicate', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />,
        {
            routes: [{
                url: '/api/teacher/ai/generate-questions',
                method: 'POST',
                body: {
                    provider: 'gemini',
                    questions: [
                        {
                            tempId: 'ai-q1',
                            questionText: 'Khóa chính trong SQL là gì?',
                            difficulty: 'medium',
                            explanation: 'Xác định duy nhất bản ghi.',
                            options: [
                                { optionText: 'Định danh duy nhất mỗi hàng', isCorrect: true },
                                { optionText: 'Khóa ngoại tham chiếu', isCorrect: false },
                                { optionText: 'Chỉ mục không trùng', isCorrect: false },
                                { optionText: 'Một thuộc tính bất kỳ', isCorrect: false },
                            ],
                            similarity: {
                                status: 'duplicate',
                                score: 0.95,
                                matchedQuestionId: 42,
                                matchedContent: 'Khóa chính trong cơ sở dữ liệu dùng để làm gì?',
                            },
                        },
                        {
                            tempId: 'ai-q2',
                            questionText: 'Chỉ mục INDEX tăng tốc độ truy vấn như thế nào?',
                            difficulty: 'easy',
                            explanation: 'Tạo cấu trúc B-Tree.',
                            options: [
                                { optionText: 'Tối ưu tìm kiếm qua cây chỉ mục', isCorrect: true },
                                { optionText: 'Nén toàn bộ bảng dữ liệu', isCorrect: false },
                                { optionText: 'Xóa bớt dữ liệu thừa', isCorrect: false },
                                { optionText: 'Tạo bản sao tạm thời', isCorrect: false },
                            ],
                            similarity: {
                                status: 'new',
                                score: 0.15,
                                matchedQuestionId: null,
                                matchedContent: null,
                            },
                        },
                    ],
                },
            }],
        }
    );

    await user.type(screen.getByLabelText('Nội dung tài liệu / bài giảng *'), 'Nội dung bài học về cơ sở dữ liệu quan hệ, bảng dữ liệu, khóa chính và chỉ mục INDEX nhằm tối ưu truy vấn.');
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    // Review summary hiển thị 2 câu nháp, 1 câu trùng, và chỉ chọn 1 câu (vì câu duplicate tự động bỏ chọn)
    expect(await screen.findByText('2 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByText('Đã chọn 1 câu để lưu')).toBeInTheDocument();
    expect(screen.getByText(/1 câu trùng/)).toBeInTheDocument();

    // Câu 1 có nhãn Trùng 95% và banner cảnh báo
    expect(screen.getByText(/Trùng 95%/)).toBeInTheDocument();
    expect(screen.getByText(/Phát hiện trùng lặp 95%/)).toBeInTheDocument();
    expect(screen.getByText(/"Khóa chính trong cơ sở dữ liệu dùng để làm gì\?"/)).toBeInTheDocument();

    // Câu 2 là câu mới (không trùng) nên không hiện nhãn cảnh báo dư thừa
    expect(screen.queryByText('Mới')).not.toBeInTheDocument();
});

test('AI modal tôn trọng giới hạn trần sinh câu hỏi học thuật (tối đa 10 câu/lần)', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />
    );

    // Chân trang và input số câu phải hiển thị tối đa 10 câu/lần
    expect(screen.getAllByText(/tối đa 10 câu\/lần/).length).toBeGreaterThanOrEqual(1);
    const countInput = screen.getByLabelText('Số câu *');
    expect(countInput).toHaveAttribute('max', '10');

    // Thử nhập 60 câu -> tự động chặn/clamp về 10
    await user.clear(countInput);
    await user.type(countInput, '60');
    expect(countInput).toHaveValue(10);
});

test('Giai đoạn 4: flow hoàn chỉnh upload file tài liệu → sinh AI → phân loại similarity → tự động bỏ chọn duplicate → lưu câu đã chọn vào ngân hàng', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const onSaved = vi.fn();
    let bulkSavedPayload = null;

    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={onSaved}
        />,
        {
            routes: [
                {
                    url: '/api/teacher/ai/generate-questions',
                    method: 'POST',
                    body: {
                        provider: 'gemini',
                        questions: [
                            {
                                tempId: 'flow-q1',
                                questionText: 'Đặc trưng cơ bản của hệ quản trị cơ sở dữ liệu là gì?',
                                difficulty: 'medium',
                                explanation: 'Quản lý tập trung và đảm bảo tính nhất quán dữ liệu.',
                                options: [
                                    { optionText: 'Đảm bảo tính toàn vẹn và bảo mật dữ liệu', isCorrect: true },
                                    { optionText: 'Lưu trữ dữ liệu dạng văn bản đơn giản', isCorrect: false },
                                    { optionText: 'Chỉ cho phép một người dùng tại một thời điểm', isCorrect: false },
                                    { optionText: 'Không hỗ trợ giao dịch đồng thời', isCorrect: false },
                                ],
                                similarity: {
                                    status: 'duplicate',
                                    score: 0.92,
                                    matchedQuestionId: 101,
                                    matchedContent: 'Hệ quản trị cơ sở dữ liệu có những đặc trưng cơ bản nào?',
                                    matchSource: 'bank',
                                },
                            },
                            {
                                tempId: 'flow-q2',
                                questionText: 'Ngôn ngữ DDL trong SQL bao gồm các lệnh nào?',
                                difficulty: 'easy',
                                explanation: 'DDL gồm CREATE, ALTER, DROP.',
                                options: [
                                    { optionText: 'CREATE, ALTER, DROP', isCorrect: true },
                                    { optionText: 'SELECT, INSERT, UPDATE', isCorrect: false },
                                    { optionText: 'GRANT, REVOKE', isCorrect: false },
                                    { optionText: 'COMMIT, ROLLBACK', isCorrect: false },
                                ],
                                similarity: {
                                    status: 'similar',
                                    score: 0.68,
                                    matchedQuestionId: 105,
                                    matchedContent: 'Nhóm lệnh nào thuộc DDL trong SQL?',
                                    matchSource: 'bank',
                                },
                            },
                            {
                                tempId: 'flow-q3',
                                questionText: 'Mô hình E-R dùng để làm gì trong thiết kế CSDL?',
                                difficulty: 'hard',
                                explanation: 'Mô hình hóa thực thể và mối quan hệ ở mức quan niệm.',
                                options: [
                                    { optionText: 'Mô hình hóa thực thể và mối liên kết ở mức quan niệm', isCorrect: true },
                                    { optionText: 'Cài đặt cấu trúc lưu trữ vật lý trên đĩa cứng', isCorrect: false },
                                    { optionText: 'Tạo chỉ mục tự động cho các bảng', isCorrect: false },
                                    { optionText: 'Phân quyền truy cập người dùng', isCorrect: false },
                                ],
                                similarity: {
                                    status: 'new',
                                    score: 0.1,
                                    matchedQuestionId: null,
                                    matchedContent: null,
                                    matchSource: null,
                                },
                            },
                        ],
                    },
                },
                {
                    url: '/api/teacher/questions/bulk-create',
                    method: 'POST',
                    body: (url, options) => {
                        bulkSavedPayload = JSON.parse(options.body || '{}');
                        return {
                            success: true,
                            createdCount: bulkSavedPayload?.questions?.length || 0,
                            message: `Đã lưu ${bulkSavedPayload?.questions?.length || 0} câu hỏi vào ngân hàng.`,
                        };
                    },
                },
            ],
        }
    );

    // 1. Tải tài liệu qua input file
    const fileInput = document.querySelector('input[type="file"]');
    const lessonText = 'Hệ quản trị cơ sở dữ liệu cung cấp môi trường thuận tiện để lưu trữ và truy xuất thông tin. Ngôn ngữ SQL bao gồm DDL và DML. Mô hình thực thể kết hợp ER rất quan trọng.';
    await user.upload(fileInput, new File([lessonText], 'csdl_bai1.txt', { type: 'text/plain' }));
    expect(screen.getByText('csdl_bai1.txt')).toBeInTheDocument();

    // 2. Bấm "Tạo câu hỏi"
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    // 3. Chuyển sang bước 2 (Kiểm tra)
    expect(await screen.findByText('3 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByText('1 câu trùng')).toBeInTheDocument();
    expect(screen.getByText('1 câu tương tự')).toBeInTheDocument();

    // Câu 1 (duplicate) mặc định bỏ chọn -> Chỉ có 2 câu được chọn lưu
    expect(screen.getByText('Đã chọn 2 câu để lưu')).toBeInTheDocument();

    // Kiểm tra các tag cảnh báo hiển thị (câu bình thường không gắn nhãn "Mới" gây rối)
    expect(screen.getAllByText(/Trùng 92%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Tương tự 68%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Mới')).not.toBeInTheDocument();

    // 4. Bấm "Lưu 2 câu đã chọn"
    await user.click(screen.getByRole('button', { name: 'Lưu 2 câu đã chọn' }));

    // 5. Xác nhận callback onSaved được gọi và payload gửi đi chỉ gồm 2 câu được chọn (loại bỏ câu duplicate)
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(bulkSavedPayload.questions).toHaveLength(2);
    expect(bulkSavedPayload.questions[0].questionText).toContain('Ngôn ngữ DDL');
    expect(bulkSavedPayload.questions[1].questionText).toContain('Mô hình E-R');
});

test('AI modal bảo vệ câu hỏi khi lỡ tay bấm ra ngoài và tự khôi phục bản nháp từ localStorage', async () => {
    seedAuth('teacher');
    localStorage.clear();
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { unmount } = renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={onClose}
            onSaved={() => {}}
        />,
        {
            routes: [{
                url: '/api/teacher/ai/generate-questions',
                method: 'POST',
                body: {
                    provider: 'gemini',
                    questions: [{
                        questionText: 'Tính tích phân $\\int x dx$?',
                        difficulty: 'easy',
                        explanation: 'Lời giải...',
                        options: [
                            { optionText: '$\\frac{x^2}{2} + C$', isCorrect: true },
                            { optionText: '$x^2 + C$', isCorrect: false },
                            { optionText: '$2x + C$', isCorrect: false },
                            { optionText: '$x + C$', isCorrect: false },
                        ],
                    }],
                },
            }],
        }
    );

    // 1. Nhập văn bản và sinh câu hỏi
    await user.type(screen.getByLabelText('Nội dung tài liệu / bài giảng *'), 'Nội dung bài giảng giải tích về nguyên hàm và tích phân cơ bản dành cho sinh viên.');
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    // 2. Chuyển sang bước review
    expect(await screen.findByText('1 câu hỏi nháp')).toBeInTheDocument();

    // 3. Lỡ tay bấm vào overlay bên ngoài popup
    const overlay = document.querySelector('.qform-overlay');
    await user.click(overlay);

    // Xác nhận: onClose KHÔNG ĐƯỢC GỌI, thay vào đó hiển thị hộp thoại xác nhận bảo vệ câu hỏi!
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Bạn có 1 câu hỏi AI chưa lưu!')).toBeInTheDocument();

    // 4. Chọn "Lưu bản nháp & Đóng"
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp & Đóng' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Unmount modal giả lập việc popup bị đóng
    unmount();

    // 5. Mở lại modal AI sinh câu hỏi (render lại)
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />
    );

    // Xác nhận: Tự động khôi phục câu hỏi nháp mà không cần sinh lại AI!
    expect(await screen.findByText('1 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByText(/Đã tự động khôi phục 1 câu hỏi AI/)).toBeInTheDocument();
    expect(screen.getAllByText(/Tính tích phân/).length).toBeGreaterThanOrEqual(1);

    // Dọn dẹp
    localStorage.clear();
});

test('Đợt 3: AI modal cho phép tạo lại riêng 1 câu hỏi và giữ nguyên các câu còn lại', async () => {
    seedAuth('teacher');
    localStorage.clear();
    const user = userEvent.setup();
    let genCall = 0;
    let regenPayload = null;

    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />,
        {
            routes: [{
                method: 'POST',
                url: '/api/teacher/ai/generate-questions',
                body: (_url, options) => {
                    genCall += 1;
                    const body = JSON.parse(options?.body || '{}');
                    if (genCall === 1) {
                        return {
                            provider: 'gemini',
                            detectedLanguage: 'vi',
                            questions: [
                                {
                                    tempId: 'q-1',
                                    questionText: 'Câu hỏi gốc số 1 cần tạo lại',
                                    questionType: 'single_choice',
                                    difficulty: 'easy',
                                    grounding: { status: 'partial', score: 0.35 },
                                    options: [
                                        { optionText: 'A1', isCorrect: true },
                                        { optionText: 'B1', isCorrect: false },
                                        { optionText: 'C1', isCorrect: false },
                                        { optionText: 'D1', isCorrect: false },
                                    ],
                                },
                                {
                                    tempId: 'q-2',
                                    questionText: 'Câu hỏi số 2 giữ nguyên',
                                    questionType: 'single_choice',
                                    difficulty: 'medium',
                                    grounding: { status: 'verified', score: 0.95 },
                                    options: [
                                        { optionText: 'A2', isCorrect: true },
                                        { optionText: 'B2', isCorrect: false },
                                        { optionText: 'C2', isCorrect: false },
                                        { optionText: 'D2', isCorrect: false },
                                    ],
                                },
                            ],
                        };
                    }
                    regenPayload = body;
                    return {
                        provider: 'gemini',
                        detectedLanguage: 'vi',
                        questions: [
                            {
                                tempId: 'q-1-new',
                                questionText: 'Câu hỏi thay thế hoàn toàn mới cho câu 1',
                                questionType: 'single_choice',
                                difficulty: 'easy',
                                grounding: { status: 'verified', score: 0.92 },
                                options: [
                                    { optionText: 'New A', isCorrect: true },
                                    { optionText: 'New B', isCorrect: false },
                                    { optionText: 'New C', isCorrect: false },
                                    { optionText: 'New D', isCorrect: false },
                                ],
                            },
                        ],
                    };
                },
            }],
        }
    );

    await user.type(screen.getByLabelText('Nội dung tài liệu / bài giảng *'), 'Nội dung bài giảng cơ sở dữ liệu quan hệ, chuẩn hóa 1NF, 2NF, 3NF và phụ thuộc hàm đầy đủ.');
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    expect(await screen.findByText('2 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByText('1/2 bám tài liệu')).toBeInTheDocument();
    expect(screen.getByText('Bám một phần')).toBeInTheDocument();

    const toastSpy = vi.spyOn(toast, 'success');
    // Kiểm tra nút Tạo lại có class riêng .aiq-regen-btn (không bị bó width 32px của icon button)
    const regenBtn1 = screen.getByRole('button', { name: 'Tạo lại câu 1' });
    expect(regenBtn1).toHaveClass('aiq-regen-btn');
    expect(screen.getByRole('button', { name: 'Xóa câu 1' })).toHaveClass('aiq-remove-btn');

    // Bấm tạo lại riêng câu 1
    await user.click(regenBtn1);

    expect(await screen.findByDisplayValue('Câu hỏi thay thế hoàn toàn mới cho câu 1')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Câu hỏi số 2 giữ nguyên')).toBeInTheDocument();
    expect(screen.getByText('2/2 bám tài liệu')).toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledWith('Đã thay mới Câu 1 thành công.');
    toastSpy.mockRestore();
    expect(regenPayload.questionCount).toBe(1);
    expect(regenPayload.excludeQuestions).toContain('Câu hỏi gốc số 1 cần tạo lại');
    expect(regenPayload.excludeQuestions).toContain('Câu hỏi số 2 giữ nguyên');

    localStorage.clear();
});

test('AI modal giữ nguyên câu hỏi nháp lưu cục bộ khi bấm Quay lại nguồn và xóa sạch cache khi xóa câu cuối cùng', async () => {
    seedAuth('teacher');
    localStorage.clear();
    const user = userEvent.setup();

    const { unmount } = renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />,
        {
            routes: [{
                url: '/api/teacher/ai/generate-questions',
                method: 'POST',
                body: {
                    provider: 'gemini',
                    questions: [{
                        tempId: 'back-q1',
                        questionText: 'Câu hỏi kiểm thử quay lại nguồn không mất nháp?',
                        difficulty: 'medium',
                        explanation: 'Giải thích chi tiết.',
                        options: [
                            { optionText: 'Đáp án đúng A', isCorrect: true },
                            { optionText: 'Đáp án nhiễu B', isCorrect: false },
                            { optionText: 'Đáp án nhiễu C', isCorrect: false },
                            { optionText: 'Đáp án nhiễu D', isCorrect: false },
                        ],
                    }],
                },
            }],
        }
    );

    await user.type(
        screen.getByLabelText('Nội dung tài liệu / bài giảng *'),
        'Nội dung bài giảng cơ sở dữ liệu đủ dài trên năm mươi ký tự để sinh câu hỏi trắc nghiệm kiểm thử.'
    );
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    expect(await screen.findByText('1 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Câu hỏi kiểm thử quay lại nguồn không mất nháp?')).toBeInTheDocument();

    // Bấm "Quay lại nguồn" -> về Bước 1 nhưng vẫn bảo toàn câu hỏi nháp trong state & localStorage
    await user.click(screen.getByRole('button', { name: /Quay lại nguồn/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Đang lưu cục bộ 1 câu hỏi nháp vừa tạo/i);
    expect(screen.getByRole('button', { name: /Quay lại kiểm tra \(1 câu\)/i })).toBeInTheDocument();

    // Quay trở lại Bước 2 từ banner Bước 1 -> câu hỏi vẫn còn nguyên
    await user.click(screen.getByRole('button', { name: /Quay lại kiểm tra \(1 câu\)/i }));
    expect(screen.getByDisplayValue('Câu hỏi kiểm thử quay lại nguồn không mất nháp?')).toBeInTheDocument();

    // Xóa câu nháp cuối cùng -> tự động về Bước 1 và dọn sạch localStorage (không tự khôi phục lại khi mở modal mới)
    await user.click(screen.getByRole('button', { name: 'Xóa câu 1' }));
    expect(screen.queryByText(/Đang lưu cục bộ/i)).not.toBeInTheDocument();

    unmount();

    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />
    );
    expect(screen.queryByText('1 câu hỏi nháp')).not.toBeInTheDocument();

    localStorage.clear();
});

test('AI modal: bấm Bỏ tệp sẽ xóa sạch luôn nội dung văn bản đã bóc tách', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            courses={courses}
            onClose={() => {}}
            onSaved={() => {}}
        />
    );

    const fileInput = document.querySelector('input[type="file"]');
    const contentText = 'Nội dung tài liệu thử nghiệm đủ dài trên năm mươi ký tự để kiểm tra nút Bỏ tệp xóa trắng ô văn bản.';
    const file = new File([contentText], 'bai-giang.txt', { type: 'text/plain' });
    await user.upload(fileInput, file);

    const textarea = screen.getByLabelText('Nội dung tài liệu / bài giảng *');
    expect(await screen.findByText('bai-giang.txt')).toBeInTheDocument();
    expect(textarea).toHaveValue(contentText);

    await user.click(screen.getByRole('button', { name: 'Bỏ tệp' }));
    expect(screen.queryByText('bai-giang.txt')).not.toBeInTheDocument();
    expect(textarea).toHaveValue('');
});




