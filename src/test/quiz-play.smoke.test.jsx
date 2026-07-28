import { test, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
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

    // Điều hướng sang câu tiếp theo hoạt động.
    await user.click(screen.getByRole('button', { name: /Tiếp theo/ }));
    expect(await screen.findByText('HTTP là viết tắt của giao thức nào?')).toBeInTheDocument();

    // Câu cuối hiển thị nút nộp bài.
    expect(screen.getByRole('button', { name: /Nộp bài/ })).toBeInTheDocument();
});
