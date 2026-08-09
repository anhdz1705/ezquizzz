import { expect, test, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AiQuestionModalV2 from '@/features/teacher/question-bank/ui/AiQuestionModalV2';
import CsvImportModal from '@/features/teacher/question-bank/ui/CsvImportModal';
import QuestionFormModal from '@/features/teacher/question-bank/ui/QuestionFormModal';
import TeacherCategoryModal from '@/features/teacher/question-bank/ui/TeacherCategoryModal';
import { extractTextFromDocument, validateDocumentFile } from '@/features/teacher/question-bank/lib/documentText';
import { renderWithProviders, seedAuth } from './testUtils';

const categories = [{ id: 1, name: 'Công nghệ' }];

test('AI modal tách rõ bước tạo nguồn và bước review trước khi lưu', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    renderWithProviders(
        <AiQuestionModalV2
            categories={categories}
            subscription={{
                planName: 'Teacher Pro',
                planCode: 'teacher_pro',
                remainingCredits: 305,
                aiCreditsPerMonth: 300,
                maxAiQuestionsPerRequest: 10,
            }}
            subscriptionLoading={false}
            subscriptionError=""
            onOpenBilling={() => {}}
            onSubscriptionChange={() => {}}
            onRefreshSubscription={() => {}}
            onClose={() => {}}
            onSaved={() => {}}
        />,
        {
            routes: [{
                url: '/api/teacher/ai/generate-questions',
                method: 'POST',
                body: {
                    provider: 'gemini',
                    creditUsage: { used: 1, remaining: 304 },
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

    expect(screen.getByText('305')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu .* câu đã chọn/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo câu hỏi' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tải tài liệu TXT, PDF hoặc DOCX' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nội dung tài liệu / bài giảng *'), 'Nội dung bài giảng đủ dài để hệ thống AI có thể phân tích và sinh ra câu hỏi chất lượng cho giảng viên sử dụng.');
    await user.click(screen.getByRole('button', { name: 'Tạo câu hỏi' }));

    expect(await screen.findByText('1 câu hỏi nháp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu 1 câu đã chọn' })).toBeInTheDocument();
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
    renderWithProviders(<QuestionFormModal categories={categories} onClose={() => {}} onSaved={() => {}} />);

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
    expect(within(contentToolbar).getByRole('button', { name: 'Chèn ảnh bằng URL' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Xóa phương án/ })).toHaveLength(4);
});

test('modal CSV hướng dẫn định dạng trước khi gửi file import', async () => {
    seedAuth('teacher');
    const user = userEvent.setup();
    const onImported = vi.fn();
    renderWithProviders(
        <CsvImportModal categories={categories} onClose={() => {}} onImported={onImported} />,
        {
            routes: [{
                url: '/api/teacher/questions/import-csv',
                method: 'POST',
                body: { success: true, createdCount: 1, message: 'Đã import 1 câu hỏi.' },
            }],
        }
    );

    expect(screen.getByRole('button', { name: /Tải file CSV mẫu/ })).toBeInTheDocument();
    expect(screen.getByText(/Không dùng dấu \*/)).toBeInTheDocument();
    const fileInput = document.querySelector('input[type="file"]');
    await user.upload(fileInput, new File(['content,option_A,option_B,correct\nCâu hỏi,A,B,A'], 'questions.csv', { type: 'text/csv' }));
    expect(screen.getByText('questions.csv')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nhập câu hỏi' }));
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
