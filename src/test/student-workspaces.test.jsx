import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import MyQuizzesPanel from '@/features/student/my-quizzes/ui/MyQuizzesPanel';
import MyQuizRow from '@/features/student/my-quizzes/ui/MyQuizRow';
import ProfilePanel from '@/features/student/profile/ui/ProfilePanel';
import SmartReviewPanel from '@/features/student/smart-review/ui/SmartReviewPanel';
import { mockApi } from './testUtils';

test('Bài thi lớp học phần hiển thị nhãn trạng thái, mã lớp và hành động vào phòng thi', () => {
    const onStartQuiz = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 8,
                title: 'Kiểm tra giữa kỳ Nhập môn lập trình',
                courseCode: 'IT001',
                classCode: 'IT001.O11',
                examType: 'midterm',
                participantStatus: 'joined',
                questions: 20,
                duration: 45,
                teacherName: 'Giảng viên Demo',
                antiCheatEnabled: true,
            }}
            navigate={vi.fn()}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('IT001')).toBeInTheDocument();
    expect(screen.getByText(/IT001\.O11/)).toBeInTheDocument();
    expect(screen.getByText('Giám sát thi')).toBeInTheDocument();
    expect(screen.getByText('Chưa làm')).toHaveClass('student-status--joined');
    fireEvent.click(screen.getByRole('button', { name: 'Vào phòng thi' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Bài tự luyện lớp đã nộp cho phép cả Xem kết quả lẫn Luyện lại và hiển thị điểm hệ 10', () => {
    const onStartQuiz = vi.fn();
    const navigate = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 12,
                title: 'Bài tự luyện Chương 2',
                courseCode: 'IT002',
                classCode: 'IT002.O12',
                examType: 'practice',
                participantStatus: 'submitted',
                questions: 10,
                duration: 15,
                latestAttempt: { id: 55, score: 85 },
            }}
            navigate={navigate}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('Điểm gần nhất: 8.5/10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/12/result/55');

    fireEvent.click(screen.getByRole('button', { name: 'Luyện lại' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Danh sách bài thi & tự luyện hỗ trợ lọc theo loại bài và tìm kiếm theo mã học phần', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);
    const setFilter = vi.fn();

    render(
        <MyQuizzesPanel
            quizzes={[
                { id: 1, title: 'Thi giữa kỳ CSDL', courseCode: 'IT004', examType: 'midterm', participantStatus: 'joined', questions: 30, duration: 60 },
                { id: 2, title: 'Tự luyện SQL', courseCode: 'IT004', examType: 'practice', participantStatus: 'submitted', questions: 15, duration: 20, latestAttempt: { id: 9, score: 90 } },
            ]}
            stats={{ total: 2, joined: 1, submitted: 1, bestScore: 90 }}
            loading={false}
            filter="all"
            setFilter={setFilter}
            navigate={vi.fn()}
            onStartQuiz={vi.fn()}
        />,
    );

    expect(screen.getByText('9.0/10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tự luyện lớp' }));
    expect(setFilter).toHaveBeenCalledWith('practice');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm bài thi hoặc lớp học phần' }), {
        target: { value: 'SQL' },
    });
    expect(screen.getByText('Tự luyện SQL')).toBeInTheDocument();
    expect(screen.queryByText('Thi giữa kỳ CSDL')).not.toBeInTheDocument();
});

test('Hồ sơ sinh viên khóa thông tin định danh học vụ và chỉ gửi cập nhật số điện thoại liên hệ', async () => {
    const fetchMock = mockApi([
        { url: '/api/auth/sessions', method: 'GET', body: { sessions: [] } },
        {
            url: '/api/student-dashboard/profile',
            method: 'PATCH',
            body: {
                message: 'Cập nhật thông tin liên hệ thành công.',
                profile: {
                    id: 9101,
                    name: 'Nguyễn Văn Sinh Viên',
                    email: '22520001@gm.uit.edu.vn',
                    studentCode: '22520001',
                    cohortClass: 'KTPM2022',
                    phone: '0901234567',
                },
            },
        },
    ]);
    const onProfileUpdated = vi.fn();

    render(
        <ProfilePanel
            user={{ id: 9101, name: 'Nguyễn Văn Sinh Viên', email: '22520001@gm.uit.edu.vn' }}
            profile={{
                id: 9101,
                name: 'Nguyễn Văn Sinh Viên',
                email: '22520001@gm.uit.edu.vn',
                studentCode: '22520001',
                cohortClass: 'KTPM2022',
                phone: '',
            }}
            onProfileUpdated={onProfileUpdated}
        />,
    );

    expect(screen.getByLabelText('Thông tin học vụ cố định')).toHaveTextContent('22520001');
    expect(screen.getByLabelText('Thông tin học vụ cố định')).toHaveTextContent('KTPM2022');
    expect(document.querySelector('input[name="name"]')).toBeNull();
    expect(document.querySelector('input[name="email"]')).toBeNull();

    const phoneInput = screen.getByPlaceholderText(/Nhập số điện thoại liên hệ/);
    fireEvent.change(phoneInput, { target: { value: '0901234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thông tin liên hệ' }));

    await waitFor(() => expect(onProfileUpdated).toHaveBeenCalledOnce());
    const patchCall = fetchMock.mock.calls.find(([url, opts = {}]) => (
        String(url).includes('/api/student-dashboard/profile') && opts.method === 'PATCH'
    ));
    expect(JSON.parse(patchCall[1].body)).toEqual({ phone: '0901234567' });
});

test('Ôn tập thông minh hiển thị mã học phần, CLO và tự chấm ngay khi chọn một đáp án', async () => {
    const fetchMock = mockApi([
        {
            url: '/api/student-dashboard/smart-review',
            method: 'GET',
            body: {
                data: [{
                    id: 21,
                    questionType: 'single_choice',
                    courseCode: 'IT001',
                    cloCodes: ['CLO1', 'CLO2'],
                    difficulty: 'medium',
                    repetitions: 1,
                    content: 'Phương thức nào phù hợp?',
                    options: [
                        { id: 1, optionText: 'Đáp án A' },
                        { id: 2, optionText: 'Đáp án B' },
                    ],
                }],
            },
        },
        {
            url: '/api/student-dashboard/smart-review/21/answer',
            method: 'POST',
            body: {
                correct: true,
                correctOptionIds: [1],
                explanation: 'Đây là phương án phù hợp nhất.',
            },
        },
    ]);

    const onExit = vi.fn();
    const { container } = render(<SmartReviewPanel onExit={onExit} />);
    expect(await screen.findByText('Phương thức nào phù hợp?')).toBeInTheDocument();
    expect(screen.getByText('IT001')).toBeInTheDocument();
    expect(screen.getByText('CLO1')).toHaveClass('smart-review-meta__clo');
    expect(screen.getByText('CLO2')).toHaveClass('smart-review-meta__clo');
    expect(screen.getByText('Trung bình')).toHaveClass('smart-review-meta__difficulty');
    expect(screen.getByLabelText('Câu 1 trên 1')).toBeInTheDocument();

    const optionButton = screen.getByRole('button', { name: 'Phương án A: Đáp án A' });
    fireEvent.click(optionButton);

    expect(await screen.findByText('Chính xác')).toBeInTheDocument();
    expect(screen.getByText('Đây là phương án phù hợp nhất.')).toBeInTheDocument();
    expect(optionButton).toHaveClass('is-correct');
    expect(optionButton).toBeDisabled();
    expect(container.querySelector('.smart-review-card')).toBeInTheDocument();
    const submitCall = fetchMock.mock.calls.find(([url, options = {}]) => (
        String(url).includes('/smart-review/21/answer') && options.method === 'POST'
    ));
    expect(JSON.parse(submitCall[1].body)).toEqual({ selectedOptionId: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Thoát' }));
    await waitFor(() => expect(onExit).toHaveBeenCalledOnce());
});

test('Lịch sử nộp bài hiển thị thang điểm 10 và nhãn dữ liệu mobile', () => {
    const navigate = vi.fn();

    const { container } = render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 1, passedAttempts: 1, averageScore: 80, bestScore: 80, pendingFeedbackAttempts: 0 },
                data: [{
                    id: 3,
                    attemptId: 9,
                    title: 'Kiểm tra chương 3',
                    courseCode: 'IT001',
                    classCode: 'IT001.O11',
                    date: '02/08/2026',
                    score: 80,
                    correct: 8,
                    total: 10,
                    duration: '05:00',
                    status: 'Đạt',
                    canReviewAnswers: true,
                }],
            }}
            navigate={navigate}
        />,
    );

    expect(container.querySelector('[data-label="Ngày nộp"]')).toHaveTextContent('02/08/2026');
    expect(container.querySelector('[data-label="Trạng thái"]')).toHaveTextContent('Đạt');
    expect(container.querySelector('[data-label="Thời gian làm"]')).toHaveTextContent('5 phút');
    expect(container.querySelector('.student-history-score strong')).toHaveTextContent('8.0/10');
    expect(screen.getAllByText('8.0/10').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector('.student-history-score i')).toHaveStyle({ width: '80%' });
    expect(screen.getByText('IT001 · IT001.O11')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/3/result/9');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' }), { target: { value: 'Không tồn tại' } });
    expect(screen.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
});

test('Lịch sử hiển thị xu hướng điểm hệ 10 khi đủ dữ liệu hai tuần', () => {
    const formatDate = (date) => [
        String(date.getDate()).padStart(2, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        date.getFullYear(),
    ].join('/');
    const currentDate = new Date();
    const previousWeekDate = new Date();
    previousWeekDate.setDate(previousWeekDate.getDate() - 8);

    render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 2, passedAttempts: 2, averageScore: 80, bestScore: 90, pendingFeedbackAttempts: 0 },
                data: [
                    { id: 1, attemptId: 1, title: 'Tuần này', date: formatDate(currentDate), score: 90, status: 'Đạt', canReviewAnswers: true },
                    { id: 2, attemptId: 2, title: 'Tuần trước', date: formatDate(previousWeekDate), score: 70, status: 'Đạt', canReviewAnswers: true },
                ],
            }}
            navigate={vi.fn()}
        />,
    );

    expect(screen.getByText('Tăng 2.0 đ (hệ 10) so với tuần trước')).toBeInTheDocument();
});
