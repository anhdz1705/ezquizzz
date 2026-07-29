import { StrictMode } from 'react';
import { test, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../App';
import { renderWithProviders, seedAuth, DEFAULT_API_ROUTES } from './testUtils';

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
            { url: '/api/student-dashboard/quiz/7/start', method: 'POST', body: START_QUIZ_RESPONSE },
            { url: '/api/student-dashboard/quiz/save-answer', method: 'POST', body: { success: true } },
        ],
    });

    // Câu hỏi đầu tiên hiển thị đúng chuỗi tiếng Việt có dấu.
    expect(await screen.findByText('Thủ đô của Việt Nam là thành phố nào?')).toBeInTheDocument();
    expect(screen.getByText('Hà Nội')).toBeInTheDocument();

    // Chọn đáp án — nút chuyển trạng thái selected.
    const user = userEvent.setup();
    const option = screen.getByText('Hà Nội').closest('button');
    await user.click(option);
    expect(option).toHaveClass('is-selected');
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

    // Câu cuối hiển thị nút nộp bài.
    expect(screen.getByRole('button', { name: /Nộp bài/ })).toBeInTheDocument();

    // Tổng quan mobile vẫn truy cập được bằng nút điều hướng nhanh.
    await user.click(screen.getByRole('button', { name: /Mở tổng quan câu hỏi và giám sát/ }));
    const mobileOverview = screen.getByRole('dialog', { name: /Câu hỏi & giám sát/ });
    expect(mobileOverview).toBeInTheDocument();
    expect(within(mobileOverview).getByRole('button', { name: /Cắm cờ câu hiện tại/ })).toBeInTheDocument();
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
