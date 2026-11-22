import { expect, test } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import QuestionBankPanel from '@/features/teacher/question-bank/ui/QuestionBankPanel';
import { renderWithProviders, seedAuth } from './testUtils';

const assignedCourses = [
    {
        id: 101,
        code: 'IT101',
        name: 'Cơ sở dữ liệu',
        credits: 3,
        can_author_questions: true,
        assigned_roles: ['author'],
    },
];

const cloBanks = [
    {
        id: 501,
        code: 'CLO1',
        description: 'Hiểu mô hình dữ liệu quan hệ',
        bloom_level: 'understand',
        level_text: 'Mức 2',
        is_core: true,
        total_questions: 3,
        approved_count: 2,
        pending_review_count: 1,
        needs_revision_count: 0,
        difficulty_breakdown: { easy: 1, medium: 1, hard: 1 },
        rubric_levels: [
            { level: 1, label: 'Mức 1 — Chưa đạt', min_percent: 0, max_percent: 40, description: 'Chưa nhận diện được khái niệm nền tảng.' },
            { level: 4, label: 'Mức 4 — Xuất sắc', min_percent: 80, max_percent: 100, description: 'Làm chủ đầy đủ mô hình quan hệ.' },
        ],
    },
];

const questions = [
    {
        id: 7,
        content: 'Đặc điểm nào mô tả đúng về tính đóng gói trong OOP?',
        categoryName: 'Công nghệ',
        categoryColor: '#2563eb',
        difficulty: 'medium',
        question_type: 'single_choice',
        review_status: 'approved',
        optionCount: 4,
        correctCount: 1,
        publishedQuizCount: 2,
    },
    {
        id: 8,
        content: 'Chọn các phát biểu đúng về React hooks.',
        categoryName: 'Công nghệ',
        categoryColor: '#2563eb',
        difficulty: 'hard',
        question_type: 'multiple_choice',
        review_status: 'pending_review',
        optionCount: 3,
        correctCount: 1,
        publishedQuizCount: 0,
    },
    {
        id: 9,
        content: 'Điền từ còn thiếu trong câu tiếng Anh.',
        categoryName: 'Tiếng Anh',
        categoryColor: '#10b981',
        difficulty: 'easy',
        question_type: 'fill_blank',
        review_status: 'approved',
        optionCount: 1,
        correctCount: 1,
        publishedQuizCount: 0,
    },
];

test('Ngân hàng câu hỏi hiển thị danh mục CLO tách biệt và bảng câu hỏi theo CLO', async () => {
    seedAuth('teacher');
    renderWithProviders(
        <QuestionBankPanel />,
        {
            route: '/teacher/dashboard?tab=questions',
            routes: [
                { url: '/api/teacher/categories', body: { data: [{ id: 1, name: 'Công nghệ' }, { id: 2, name: 'Tiếng Anh' }] } },
                {
                    url: '/api/teacher/courses/101/clo-banks',
                    body: {
                        data: {
                            cloBanks,
                            unassignedCount: 0,
                            permissions: { canAuthor: true, canReview: false },
                        },
                    },
                },
                { url: '/api/teacher/courses', body: { data: assignedCourses } },
                {
                    url: '/api/teacher/questions?',
                    body: {
                        data: questions,
                        pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
                        stats: { categoryCount: 2, needsCompletion: 1 },
                    },
                },
            ],
        }
    );

    // Tầng 1: Danh mục ngân hàng theo từng CLO
    expect(await screen.findByText('Hiểu mô hình dữ liệu quan hệ')).toBeInTheDocument();
    const openCloBtn = screen.getByRole('button', { name: /Ngân hàng CLO1/i });
    fireEvent.click(openCloBtn);

    // Tầng 2: Bên trong kho câu hỏi của CLO1 (mặc định thu gọn bảng đối chiếu Rubric)
    expect(await screen.findByRole('table', { name: 'Danh sách câu hỏi theo CLO' })).toBeInTheDocument();
    expect(screen.getByText('Đặc điểm nào mô tả đúng về tính đóng gói trong OOP?')).toBeInTheDocument();
    expect(screen.getByText('Cần bổ sung đáp án')).toBeInTheDocument();
    expect(screen.getByText('Nhiều đáp án')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xem bảng đối chiếu CLO1 & Rubric/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sửa Q-0007' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nhân bản Q-0007' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xóa Q-0007' })).toBeInTheDocument();
});
