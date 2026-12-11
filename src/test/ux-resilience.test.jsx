import { afterEach, expect, test, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { AppRoutes } from '../App';
import ErrorBoundary from '@/shared/ui/ErrorBoundary';
import {
    useGuardedNavigate,
    usePageLeaveGuard,
} from '@/shared/lib/useGuardedNavigate';
import QuizTimer from '@/features/student/quiz-attempt/ui/QuizTimer';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import LocationProbe from './LocationProbe';
import {
    DEFAULT_API_ROUTES,
    renderWithProviders,
    seedAuth,
} from './testUtils';

afterEach(() => {
    vi.useRealTimers();
});

function ProgrammaticNavigationGuardHarness() {
    const navigate = useGuardedNavigate();
    usePageLeaveGuard({
        shouldBlock: () => true,
        message: 'Bạn vẫn muốn rời đi?',
    });

    return (
        <>
            <button type="button" onClick={() => navigate('/target')}>Đi tiếp</button>
            <Routes>
                <Route path="*" element={<LocationProbe />} />
            </Routes>
        </>
    );
}

test('leave guard chặn cả điều hướng gọi bằng navigate()', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    renderWithProviders(<ProgrammaticNavigationGuardHarness />, { route: '/origin' });

    await user.click(screen.getByRole('button', { name: 'Đi tiếp' }));

    expect(confirm).toHaveBeenCalledWith('Bạn vẫn muốn rời đi?');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/origin||');
});

test('wizard cảnh báo khi đóng bản soạn thảo có thay đổi chưa lưu', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
        <TeacherQuizWizard
            categories={[{ id: 3, name: 'UX', scope: 'system' }]}
            onClose={onClose}
            onSaved={vi.fn()}
        />,
        {
            routes: [
                { url: '/api/teacher/questions?', method: 'GET', body: { data: [] } },
            ],
        }
    );

    await user.type(screen.getByPlaceholderText(/Kiểm tra 15 phút/), 'Đề UX chưa lưu');
    await user.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(confirm).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
});

test('wizard tạo draft, gắn câu hỏi rồi mới publish', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const question = {
        id: 11,
        content: 'Câu hỏi kiểm thử thứ tự lưu',
        courseId: 10,
        course_id: 10,
        categoryName: 'UX',
        difficulty: 'easy',
        optionCount: 2,
        options: [
            { id: 111, option_text: 'A', is_correct: true },
            { id: 112, option_text: 'B', is_correct: false },
        ],
    };
    const { fetchMock } = renderWithProviders(
        <TeacherQuizWizard
            categories={[{ id: 3, name: 'UX', scope: 'system' }]}
            onClose={vi.fn()}
            onSaved={onSaved}
        />,
        {
            routes: [
                {
                    url: '/api/teacher/courses',
                    method: 'GET',
                    body: {
                        success: true,
                        courses: [{ id: 10, code: 'CS101', name: 'Hệ cơ sở dữ liệu', status: 'approved' }],
                    },
                },
                {
                    url: '/api/teacher/classes',
                    method: 'GET',
                    body: {
                        success: true,
                        classes: [{ id: 20, course_id: 10, class_code: '22CT1', class_name: 'Lớp 22CT1', student_count: 30 }],
                    },
                },
                { url: '/api/teacher/questions?', method: 'GET', body: { data: [question] } },
                { url: /\/api\/teacher\/quizzes$/, method: 'POST', body: { quizId: 501 } },
                { url: '/api/teacher/quizzes/501/questions', method: 'PUT', body: { success: true } },
                { url: /\/api\/teacher\/quizzes\/501$/, method: 'PATCH', body: { success: true } },
            ],
        }
    );

    await screen.findByRole('option', { name: /CS101/ });
    await user.type(screen.getByPlaceholderText(/Kiểm tra 15 phút/), 'Đề UX an toàn');
    await user.selectOptions(document.querySelector('select[name="course_id"]'), '10');
    await screen.findByRole('option', { name: /22CT1/ });
    await user.selectOptions(document.querySelector('select[name="class_id"]'), '20');
    await user.selectOptions(document.querySelector('select[name="status"]'), 'published');
    await user.click(screen.getByRole('button', { name: 'Tiếp' }));
    await user.click(screen.getByText(/Chọn thủ công/));
    await user.click((await screen.findByText(question.content)).closest('button'));
    await user.click(screen.getByRole('button', { name: 'Tiếp' }));
    await user.click(screen.getByRole('button', { name: 'Tiếp' }));
    await user.click(screen.getByRole('button', { name: /Lưu & mở bài/ }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const saveCalls = fetchMock.mock.calls
        .map(([url, options = {}], index) => ({
            index,
            url: String(url),
            method: (options.method || 'GET').toUpperCase(),
            body: options.body ? JSON.parse(options.body) : null,
        }))
        .filter(({ url }) => /\/api\/teacher\/quizzes(\/501(\/questions)?)?$/.test(url));

    expect(saveCalls.map(({ method }) => method)).toEqual(['POST', 'PUT', 'PATCH']);
    expect(saveCalls[0].body.status).toBe('draft');
    expect(saveCalls[1].body.questionIds).toEqual([11]);
    expect(saveCalls[2].body.status).toBe('published');
});

test('wizard chặn bấm thanh Bước 2 khi chưa nhập tên bài thi và chặn sang Bước 3 khi ma trận thiếu câu hỏi', async () => {
    const user = userEvent.setup();
    renderWithProviders(
        <TeacherQuizWizard
            categories={[{ id: 3, name: 'UX', scope: 'system' }]}
            onClose={vi.fn()}
            onSaved={vi.fn()}
        />,
        {
            routes: [
                {
                    url: '/api/teacher/courses/10/clos',
                    method: 'GET',
                    body: {
                        success: true,
                        clos: [{
                            id: 101,
                            code: 'CLO1',
                            description: 'Hiểu mô hình quan hệ',
                            is_active: true,
                            approved_easy_count: 2,
                            approved_medium_count: 2,
                            approved_hard_count: 1,
                        }],
                    },
                },
                { url: '/api/teacher/courses/10/components', method: 'GET', body: { success: true, components: [] } },
                {
                    url: /\/api\/teacher\/courses$/,
                    method: 'GET',
                    body: {
                        success: true,
                        courses: [{ id: 10, code: 'DBS201', name: 'Hệ cơ sở dữ liệu', credits: 3 }],
                    },
                },
                {
                    url: '/api/teacher/classes',
                    method: 'GET',
                    body: {
                        success: true,
                        classes: [{ id: 20, course_id: 10, class_code: '22CT1', class_name: 'Lớp 22CT1', student_count: 30 }],
                    },
                },
                { url: '/api/teacher/questions?', method: 'GET', body: { data: [] } },
                { url: '/api/teacher/quizzes/blueprint-check', method: 'POST', body: { success: true, data: [] } },
                { url: '/api/teacher/quizzes/blueprint-preview', method: 'POST', body: { success: true, data: { examSets: [] } } },
            ],
        }
    );

    await screen.findByRole('option', { name: /DBS201/ });
    await user.selectOptions(document.querySelector('select[name="course_id"]'), '10');
    await screen.findByRole('option', { name: /22CT1/ });
    await user.selectOptions(document.querySelector('select[name="class_id"]'), '20');

    // Chưa nhập tên bài thi -> bấm trực tiếp Bước 2 trên thanh stepper phải bị chặn, vẫn ở Bước 1
    await user.click(screen.getByRole('button', { name: /2\s*Câu hỏi/i }));
    expect(screen.getByPlaceholderText(/Kiểm tra 15 phút/)).toBeInTheDocument();

    // Nhập tên bài thi -> sang được Bước 2
    await user.type(screen.getByPlaceholderText(/Kiểm tra 15 phút/), 'Kiểm tra ma trận 40 câu');
    await user.click(screen.getByRole('button', { name: /2\s*Câu hỏi/i }));

    // Nhập số câu Dễ vượt kho (15 > 2) -> hiện cảnh báo thiếu và chặn cả nút Tiếp lẫn bấm Bước 3 trên thanh stepper
    const easyInput = await screen.findByLabelText(/Số câu Dễ của CLO1/i);
    await user.clear(easyInput);
    await user.type(easyInput, '15');

    expect(await screen.findByRole('alert')).toHaveTextContent(/Chưa đủ câu hỏi đã duyệt/i);

    await user.click(screen.getByRole('button', { name: 'Tiếp' }));
    expect(screen.getByLabelText(/Số câu Dễ của CLO1/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /3\s*Cài đặt/i }));
    expect(screen.getByLabelText(/Số câu Dễ của CLO1/i)).toBeInTheDocument();
});

test('trang kết quả tự khôi phục từ attemptId trong URL khi reload', async () => {
    seedAuth('student');
    const user = userEvent.setup();
    const { fetchMock } = renderWithProviders(<AppRoutes />, {
        route: '/quiz/7/result/101',
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/student-dashboard/quiz/review/101',
                body: {
                    success: true,
                    canReviewAnswers: true,
                    attempt: {
                        id: 101,
                        score: 82,
                        correctAnswers: 8,
                        totalQuestions: 10,
                        timeTakenSeconds: 95,
                        result: 'passed',
                        passingScore: 60,
                        canReviewAnswers: true,
                    },
                    questions: [],
                    leaderboard: [
                        {
                            attemptId: 101,
                            name: 'Học viên A',
                            score: 82,
                            time_taken_seconds: 35,
                            isMe: true,
                        },
                        {
                            attemptId: 102,
                            name: 'Học viên B',
                            score: 75,
                            time_taken_seconds: 900,
                            isMe: false,
                        },
                    ],
                },
            },
        ],
    });

    expect((await screen.findAllByText('8.2/10')).length).toBeGreaterThan(0);
    expect(screen.getByText('35 giây')).toBeInTheDocument();
    expect(screen.getByText('15 phút')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Câu sai' }));
    expect(screen.getByText('Không tìm thấy câu hỏi')).toBeInTheDocument();
    expect(screen.getByText(/bộ lọc “Câu sai”/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    expect(screen.getByText('Chưa có dữ liệu câu hỏi')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => (
        String(url).includes('/api/student-dashboard/quiz/review/101')
    ))).toBe(true);
});

test('ca thi chính thức trên trang kết quả ẩn danh điểm lớp học và không hiện nút Làm lại trái phép', async () => {
    seedAuth('student');
    renderWithProviders(<AppRoutes />, {
        route: '/quiz/15/result/202',
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/student-dashboard/quiz/review/202',
                body: {
                    success: true,
                    canReviewAnswers: true,
                    attempt: {
                        id: 202,
                        score: 85,
                        correctAnswers: 17,
                        totalQuestions: 20,
                        timeTakenSeconds: 1800,
                        result: 'passed',
                        passingScore: 50,
                        canReviewAnswers: true,
                    },
                    retakePolicy: {
                        canRetake: false,
                        isPracticeMode: false,
                        examType: 'midterm',
                        courseCode: 'IT004',
                        classCode: 'IT004.O11',
                        componentName: 'Thi giữa kỳ',
                    },
                    classBenchmark: {
                        totalParticipants: 30,
                        classAverageScore: 72,
                        highestScore: 95,
                        myBestScore: 85,
                        myRank: 4,
                        topPercent: 14,
                        isPracticeMode: false,
                    },
                    cloAttainment: {
                        courseCode: 'IT004',
                        courseName: 'Cơ sở dữ liệu',
                        threshold: 50,
                        clos: [
                            {
                                cloId: 1,
                                code: 'CLO1',
                                description: 'Thiết kế lược đồ cơ sở dữ liệu quan hệ',
                                percent: 85,
                                threshold: 50,
                                isPassed: true,
                            },
                        ],
                    },
                    questions: [
                        {
                            id: 501,
                            questionType: 'fill_blank',
                            content: 'Từ khóa truy vấn dữ liệu trong SQL là gì?',
                            text_answer: 'SELECT',
                            studentIsCorrect: true,
                            cloCodes: ['CLO2'],
                            options: [{ id: 9001, option_text: 'SELECT', is_correct: 1 }],
                        },
                    ],
                    leaderboard: [],
                },
            },
        ],
    });

    expect((await screen.findAllByText('8.5/10')).length).toBeGreaterThan(0);
    expect(screen.getByText('Tương quan lớp học phần')).toBeInTheDocument();
    expect(screen.getByText('7.2/10')).toBeInTheDocument();
    expect(screen.getByText('9.5/10')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Làm lại/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bảng điểm học phần/i })).toBeInTheDocument();
    expect(screen.queryByText(/Mức đạt Chuẩn đầu ra/i)).not.toBeInTheDocument();
    expect(screen.queryByText('CLO1')).not.toBeInTheDocument();
    expect(screen.queryByText('CLO2')).not.toBeInTheDocument();
    expect(screen.getAllByText('SELECT').length).toBeGreaterThanOrEqual(2);
});

test('URL review cũ chuyển sang trang kết quả của đúng lượt làm', async () => {
    seedAuth('student');
    renderWithProviders(<AppRoutes />, {
        route: { pathname: '/quiz/3/review', state: { attemptId: 9 } },
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/student-dashboard/quiz/review/9',
                body: {
                    success: true,
                    canReviewAnswers: true,
                    attempt: {
                        id: 9,
                        quizTitle: 'Kiểm tra giữa kỳ CSDL',
                        examSetCode: 'MĐ-02',
                        submittedAt: '2026-12-04T10:30:00.000Z',
                        score: 80,
                        correctAnswers: 8,
                        totalQuestions: 10,
                        timeTakenSeconds: 120,
                        result: 'passed',
                        passingScore: 60,
                        canReviewAnswers: true,
                    },
                    questions: [],
                    leaderboard: [],
                },
            },
        ],
    });

    expect((await screen.findAllByText('8.0/10')).length).toBeGreaterThan(0);
    expect(screen.getByText('Kiểm tra giữa kỳ CSDL')).toBeInTheDocument();
    expect(screen.getByText('MĐ-02')).toBeInTheDocument();
    expect(screen.getByText('Đã ghi nhận bài làm')).toBeInTheDocument();
    expect(screen.queryByText(/Bạn đã đạt yêu cầu/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ngưỡng chuẩn học vụ/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Rubric/i)).not.toBeInTheDocument();
});

test('timer chỉ phát cảnh báo một lần tại mốc 5 phút và 1 phút', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-28T00:00:00.000Z'));
    const onMilestone = vi.fn();
    const deadlineAt = Date.now() + 301_000;

    render(
        <QuizTimer
            deadlineAt={deadlineAt}
            clockOffsetRef={{ current: 0 }}
            timeLeftRef={{ current: 301 }}
            onExpire={vi.fn()}
            onMilestone={onMilestone}
        />
    );

    act(() => vi.advanceTimersByTime(1_000));
    expect(onMilestone).toHaveBeenLastCalledWith(300);

    act(() => vi.advanceTimersByTime(240_000));
    expect(onMilestone).toHaveBeenLastCalledWith(60);
    expect(onMilestone.mock.calls).toEqual([[300], [60]]);
});

test('ErrorBoundary cô lập lỗi render và cung cấp đường khôi phục', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenView() {
        throw new Error('render failed');
    }

    render(
        <ErrorBoundary level="portal" fallbackHref="/dashboard">
            <BrokenView />
        </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Về trang an toàn/ })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('button', { name: /Thử hiển thị lại/ })).toBeInTheDocument();
});

test('trang kết quả hiển thị điểm ngay khi F5 sau khi Giảng viên/Admin bấm Trả điểm (bỏ qua location.state cũ)', async () => {
    seedAuth('student');
    renderWithProviders(<AppRoutes />, {
        route: {
            pathname: '/quiz/3/result/303',
            state: {
                attemptId: 303,
                canReviewAnswers: false,
                feedbackStatus: 'pending_teacher_review',
                score: 0,
                correctAnswers: 0,
                totalQuestions: 10,
            },
        },
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/student-dashboard/quiz/review/303',
                body: {
                    success: true,
                    canReviewAnswers: true,
                    feedbackStatus: 'available',
                    attempt: {
                        id: 303,
                        quizTitle: 'Kiểm tra giữa kỳ CSDL',
                        score: 90,
                        correctAnswers: 9,
                        totalQuestions: 10,
                        timeTakenSeconds: 600,
                        result: 'passed',
                        passingScore: 50,
                        canReviewAnswers: true,
                    },
                    questions: [],
                    leaderboard: [],
                },
            },
        ],
    });

    expect((await screen.findAllByText('9.0/10')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Chờ công bố kết quả ca thi/i)).not.toBeInTheDocument();
});
