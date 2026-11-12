import { expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SecurityReportSection from '@/features/teacher/reports/ui/SecurityReportSection';
import ExamRoomMonitor from '@/features/teacher/reports/ui/ExamRoomMonitor';
import ItemAnalysisSection from '@/features/teacher/reports/ui/ItemAnalysisSection';

vi.mock('@/features/teacher/reports/api/reportsApi', () => ({
    getQuizItemAnalysis: vi.fn(() => Promise.resolve({
        attemptsCount: 4,
        cohortSize: 1,
        scoreDistribution: Array.from({ length: 10 }, (_, index) => ({
            label: `${index * 10}-${index * 10 + 9}`,
            count: index + 1,
        })),
        data: [{
            id: 1,
            content: 'Câu hỏi kiểm tra độ phân biệt',
            answered_count: 4,
            difficultyIndex: 0.75,
            discriminationIndex: 0.5,
        }],
    })),
    streamExamRoomMonitor: vi.fn((_quizId, { onEvent }) => {
        onEvent('snapshot', { activeCount: 0, students: [] });
        return new Promise(() => {});
    }),
    getExamRoomMonitor: vi.fn(() => Promise.resolve({ activeCount: 0, students: [] })),
    executeProctorAttemptAction: vi.fn(() => Promise.resolve({ success: true })),
}));

test('Bảng chống gian lận làm mờ số 0 và nhấn mạnh tín hiệu bất thường', () => {
    const { container } = render(
        <SecurityReportSection
            report={{
                summary: {},
                attempts: [{
                    attemptId: 1,
                    studentName: 'Học viên A',
                    studentEmail: 'student@example.com',
                    score: 80,
                    timeSpent: 300,
                    tabSwitchCount: 2,
                    copyCount: 0,
                    rightClickCount: 0,
                    fullscreenExits: 0,
                    presenceGapSeconds: 0,
                    currentPresenceGapSeconds: 0,
                    concurrentSessionCount: 0,
                    violationLevel: 'low',
                }],
            }}
            loading={false}
            filter="all"
            setFilter={() => {}}
            keyword=""
            setKeyword={() => {}}
            onOpenEvents={() => {}}
        />
    );

    expect(container.querySelectorAll('.teacher-security-value.is-zero')).toHaveLength(5);
    expect(screen.getByText('8.00/10')).toBeInTheDocument();
    expect(screen.getByText('2')).toHaveClass('is-alert');
    expect(container.querySelector('.teacher-violation-badge--low')).toHaveTextContent('Thấp');
});

test('Phòng thi realtime có empty state rõ ràng và tín hiệu pulse', async () => {
    const { container } = render(<ExamRoomMonitor quizId="1" />);

    expect(await screen.findByText('Đang chờ sinh viên tham gia...')).toBeInTheDocument();
    expect(screen.getByText('Danh sách và tiến độ làm bài sẽ tự động xuất hiện tại đây.')).toBeInTheDocument();
    expect(container.querySelector('.teacher-live-pulse')).toBeInTheDocument();
    expect(container.querySelector('.teacher-live-empty-state__icon svg')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('Phân tích câu hỏi có histogram liên tục và tooltip giải thích độ phân biệt', async () => {
    const { container } = render(<ItemAnalysisSection quizId="1" />);

    expect(await screen.findByText('Câu hỏi kiểm tra độ phân biệt')).toBeInTheDocument();
    expect(container.querySelectorAll('.teacher-score-distribution__chart i')).toHaveLength(10);
    expect(screen.getByRole('button', { name: 'Giải thích chỉ số độ phân biệt' })).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Từ 0,40 thường được xem là tốt');
});
