import { StrictMode } from 'react';
import { test, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';
import { QuizNavigationPanel } from '@/features/student/quiz-attempt/ui/QuizNavigationSheet';

const START_QUIZ_RESPONSE = {
    attemptId: 101,
    deviceToken: '00000000-0000-4000-8000-000000000101',
    serverNow: new Date().toISOString(),
    deadlineAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    duration: 10,
    remainingSeconds: 600,
    savedAnswers: [],
    security: { antiCheatEnabled: false, maxTabSwitches: 5, fullscreenMode: false },
    questions: [
        {
            id: 1,
            content: 'Thủ đô của Việt Nam là thành phố nào?',
            options: [
                { id: 11, option_text: 'Hà Nội' },
                { id: 12, option_text: 'Đà Nẵng' },
            ],
        },
        {
            id: 2,
            content: 'HTTP là viết tắt của giao thức nào?',
            options: [
                { id: 21, option_text: 'HyperText Transfer Protocol' },
                { id: 22, option_text: 'High Transfer Text Protocol' },
            ],
        },
    ],
};

test('QuizPlayPage bắt đầu bài làm, hiển thị câu hỏi tiếng Việt và chọn được đáp án', async () => {
    seedAuth('student');
    const { fetchMock } = renderWithProviders(<AppRoutes />, {
        route: '/quiz/7/play',
        routes: [
            ...DEFAULT_API_ROUTES,
            {
                url: '/api/student-dashboard/quiz/7/start',
                method: 'POST',
                body: {
                    ...START_QUIZ_RESPONSE,
                    security: { antiCheatEnabled: true, maxTabSwitches: 5, fullscreenMode: false },
                },
            },
            { url: '/api/student-dashboard/quiz/save-answer', method: 'POST', body: { success: true } },
            { url: '/api/student-dashboard/quiz/heartbeat', method: 'POST', body: { success: true } },
            { url: '/api/student-dashboard/quiz/security-event', method: 'POST', body: { success: true } },
        ],
    });

    // Câu hỏi đầu tiên hiển thị đúng chuỗi tiếng Việt có dấu.
    expect(await screen.findByText('Thủ đô của Việt Nam là thành phố nào?')).toBeInTheDocument();
    expect(screen.getByText('Hà Nội')).toBeInTheDocument();
    expect(screen.queryByText(/% hoàn thành/)).not.toBeInTheDocument();
    expect(document.querySelector('.quiz-progress-strip')).not.toBeInTheDocument();

    const warningToastSpy = vi.spyOn(toast, 'warning');
    // Thao tác cơ bản (window blur trong cùng tab) không còn bắn cảnh báo nhiễu
    window.dispatchEvent(new Event('blur'));
    expect(warningToastSpy).not.toHaveBeenCalled();

    // Chỉ khi thực sự rời tab (visibilitychange + document.hidden = true) mới ghi nhận & cảnh báo
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
        await waitFor(() => {
            if (!warningToastSpy.mock.calls.length) {
                document.dispatchEvent(new Event('visibilitychange'));
            }
            expect(warningToastSpy).toHaveBeenCalledWith(
                'Hệ thống ghi nhận bạn vừa rời khỏi tab làm bài.',
                expect.objectContaining({
                    autoClose: 10000,
                    closeOnClick: false,
                    pauseOnHover: true,
                    position: 'top-right',
                })
            );
        });
    } finally {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    }
    expect(screen.queryByText('Hệ thống ghi nhận bạn vừa rời khỏi tab làm bài.')).not.toBeInTheDocument();
    warningToastSpy.mockRestore();

    // Chọn đáp án — nút chuyển trạng thái selected.
    const user = userEvent.setup();
    const option = screen.getByText('Hà Nội').closest('button');
    await user.click(option);
    expect(option).toHaveClass('is-selected');
    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Câu 1, đã trả lời' })).toHaveClass('is-current', 'is-answered');
    await waitFor(() => {
        const saveCalls = fetchMock.mock.calls.filter(([url]) => (
            String(url).includes('/api/student-dashboard/quiz/save-answer')
        ));
        expect(saveCalls).toHaveLength(1);
    });

    // Điều hướng bàn phím sang câu tiếp theo và đưa focus vào nội dung câu mới.
    await user.keyboard('{ArrowRight}');
    const nextQuestion = await screen.findByText('HTTP là viết tắt của giao thức nào?');
    expect(nextQuestion).toBeInTheDocument();
    expect(nextQuestion).toHaveFocus();

    // Câu cuối không lặp nút nộp ở footer; desktop chỉ giữ nút trong sidebar.
    const submitButtons = screen.getAllByRole('button', { name: 'Nộp bài' });
    expect(within(document.querySelector('.quiz-actions')).queryByRole('button', { name: 'Nộp bài' })).not.toBeInTheDocument();
    expect(within(document.querySelector('.quiz-side-card')).getByRole('button', { name: 'Nộp bài' })).toBeInTheDocument();
    submitButtons.forEach((button) => expect(button).toHaveClass('quiz-submit-button'));

    // Tổng quan mobile vẫn truy cập được bằng nút điều hướng nhanh.
    await user.click(screen.getByRole('button', { name: /Mở tổng quan câu hỏi và tiến độ/ }));
    const mobileOverview = screen.getByRole('dialog', { name: /Câu hỏi & tiến độ/ });
    expect(mobileOverview).toBeInTheDocument();
    expect(within(mobileOverview).getByRole('button', { name: /Đánh dấu phân vân câu hiện tại/ })).toBeInTheDocument();
});

test('QuizNavigationPanel giấu chỉ số giám sát và kết hợp đúng trạng thái câu hỏi', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();

    render(
        <QuizNavigationPanel
            current={0}
            questions={[{ id: 1 }, { id: 2 }, { id: 3 }]}
            answers={{ 0: 11, 1: [], 2: '' }}
            flagged={{ 0: true }}
            answered={1}
            flaggedCount={1}
            monitoringEnabled
            submitting={false}
            onSelectQuestion={vi.fn()}
            onToggleFlag={vi.fn()}
            onSubmit={onSubmit}
        />
    );

    expect(screen.getByText('Giám sát phòng thi đang bật')).toBeInTheDocument();
    expect(screen.queryByText(/Rời tab:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Copy\/shortcut:/)).not.toBeInTheDocument();

    const activeQuestion = screen.getByRole('button', {
        name: 'Câu 1, đã trả lời, đã đánh dấu phân vân',
    });
    expect(activeQuestion).toHaveClass('is-current', 'is-answered', 'is-flagged');
    expect(screen.getByRole('button', { name: 'Câu 2, chưa trả lời' })).not.toHaveClass('is-answered');

    await user.click(screen.getByRole('button', { name: 'Nộp bài' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('QuizPlayPage chỉ gửi một request bắt đầu khi React StrictMode chạy lại effect', async () => {
    seedAuth('student');
    const { fetchMock } = renderWithProviders(
        <StrictMode><AppRoutes /></StrictMode>,
        {
            route: '/quiz/7/play',
            routes: [
                ...DEFAULT_API_ROUTES,
                {
                    url: '/api/student-dashboard/quiz/7/start',
                    method: 'POST',
                    body: async () => {
                        await new Promise((resolve) => setTimeout(resolve, 5));
                        return START_QUIZ_RESPONSE;
                    },
                },
            ],
        }
    );

    expect(await screen.findByText('Thủ đô của Việt Nam là thành phố nào?')).toBeInTheDocument();
    const startCalls = fetchMock.mock.calls.filter(([url]) => (
        String(url).includes('/api/student-dashboard/quiz/7/start')
    ));
    expect(startCalls).toHaveLength(1);
});

test('QuizPlayPage lưu được câu nhiều đáp án và câu điền khuyết', async () => {
    seedAuth('student');
    const response = {
        ...START_QUIZ_RESPONSE,
        attemptId: 102,
        questions: [
            {
                id: 3,
                questionType: 'multiple_choice',
                content: 'Chọn hai giao thức web',
                options: [
                    { id: 31, option_text: 'HTTP' },
                    { id: 32, option_text: 'HTTPS' },
                    { id: 33, option_text: 'SMTP' },
                ],
            },
            {
                id: 4,
                questionType: 'fill_blank',
                content: 'Điền giao thức web bảo mật',
                options: [],
            },
        ],
    };
    const { fetchMock } = renderWithProviders(<AppRoutes />, {
        route: '/quiz/8/play',
        routes: [
            ...DEFAULT_API_ROUTES,
            { url: '/api/student-dashboard/quiz/8/start', method: 'POST', body: response },
            { url: '/api/student-dashboard/quiz/save-answer', method: 'POST', body: { success: true } },
        ],
    });
    const user = userEvent.setup();
    await user.click((await screen.findByText('HTTP')).closest('button'));
    await user.click(screen.getByText('HTTPS').closest('button'));
    await waitFor(() => {
        const calls = fetchMock.mock.calls.filter(([url]) => (
            String(url).includes('/api/student-dashboard/quiz/save-answer')
        ));
        expect(JSON.parse(calls.at(-1)[1].body).selectedOptionIds).toEqual([31, 32]);
    });

    await user.keyboard('{ArrowRight}');
    const fillInput = await screen.findByPlaceholderText('Nhập đáp án...');
    await user.type(fillInput, 'HTTPS');
    await waitFor(() => {
        const calls = fetchMock.mock.calls.filter(([url]) => (
            String(url).includes('/api/student-dashboard/quiz/save-answer')
        ));
        expect(JSON.parse(calls.at(-1)[1].body).textAnswer).toBe('HTTPS');
    });
});

test('QuizNavigationPanel thu gọn lưới câu hỏi khi đề nhiều câu và tách riêng footer nút Nộp bài', () => {
    const questions40 = Array.from({ length: 40 }, (_, i) => ({ id: i + 1 }));
    const { rerender, container } = render(
        <QuizNavigationPanel
            current={0}
            questions={questions40}
            answers={{}}
            flagged={{}}
            answered={0}
            flaggedCount={0}
            monitoringEnabled
            submitting={false}
            onSelectQuestion={vi.fn()}
            onToggleFlag={vi.fn()}
            onSubmit={vi.fn()}
        />
    );

    const grid40 = container.querySelector('.quiz-nav-grid');
    expect(grid40).toHaveClass('is-dense');
    expect(container.querySelector('.quiz-nav-grid-scroll .quiz-nav-grid')).toBe(grid40);
    expect(container.querySelector('.quiz-side-footer .quiz-legend')).toBeInTheDocument();
    expect(container.querySelector('.quiz-side-footer .quiz-side-submit')).toBeInTheDocument();

    const questions60 = Array.from({ length: 60 }, (_, i) => ({ id: i + 1 }));
    rerender(
        <QuizNavigationPanel
            current={0}
            questions={questions60}
            answers={{}}
            flagged={{}}
            answered={0}
            flaggedCount={0}
            monitoringEnabled
            submitting={false}
            onSelectQuestion={vi.fn()}
            onToggleFlag={vi.fn()}
            onSubmit={vi.fn()}
        />
    );

    expect(container.querySelector('.quiz-nav-grid')).toHaveClass('is-ultra-dense');
});
